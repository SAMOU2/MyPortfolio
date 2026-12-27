#!/usr/bin/env python3
"""Affinage local de Depth Anything V2 Small avec PyTorch et Transformers.

Ce script est indépendant de Vercel et de l'API Arena. Il lit des images et
leurs cartes de profondeur depuis des manifestes CSV ou JSONL, puis écrit des
checkpoints locaux. Les dépendances lourdes sont importées seulement pendant un
entraînement, pour que ``--help`` et ``--check-data`` restent utilisables avec
la bibliothèque standard Python.

Le prétraitement vient du processeur du checkpoint Hugging Face. Il conserve le
ratio, impose des dimensions multiples de 14 et normalise avec les statistiques
du checkpoint. Il ne faut pas le confondre avec la convention de ``depth.js``,
qui utilise un autre redimensionnement pour son ONNX quantifié existant.
Les batches sont regroupés par dimensions d'image pour éviter le padding mixte.
"""
from __future__ import annotations

import argparse
import contextlib
import copy
import csv
import inspect
import json
import math
import random
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

DEFAULT_MODEL = "depth-anything/Depth-Anything-V2-Small-hf"
PATCH_SIZE = 14
MIN_INPUT = 112
MAX_INPUT = 1022


@dataclass(frozen=True)
class DepthSample:
    """Un couple image/carte de profondeur, avec un masque optionnel."""

    image: Path
    depth: Path
    mask: Path | None = None


def _resolve_file(value: Any, base: Path, manifest: Path, line: int, field: str) -> Path:
    if value is None or not str(value).strip():
        raise ValueError(f"{manifest}:{line}: colonne '{field}' vide")
    path = Path(str(value).strip()).expanduser()
    if not path.is_absolute():
        path = base / path
    path = path.resolve()
    if not path.is_file():
        raise ValueError(f"{manifest}:{line}: fichier '{field}' introuvable: {path}")
    return path


def _csv_rows(path: Path) -> Iterable[tuple[int, dict[str, Any]]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames is None or not {"image", "depth"}.issubset(reader.fieldnames):
            raise ValueError(f"{path}: en-tête CSV requis: image,depth[,mask]")
        for line, row in enumerate(reader, start=2):
            yield line, row


def _jsonl_rows(path: Path) -> Iterable[tuple[int, dict[str, Any]]]:
    with path.open("r", encoding="utf-8") as handle:
        for line, text in enumerate(handle, start=1):
            if not text.strip():
                continue
            try:
                row = json.loads(text)
            except json.JSONDecodeError as exc:
                raise ValueError(f"{path}:{line}: JSON invalide: {exc.msg}") from exc
            if not isinstance(row, dict):
                raise ValueError(f"{path}:{line}: chaque ligne doit être un objet JSON")
            yield line, row


def read_manifest(path: str | Path, data_root: str | Path | None = None) -> list[DepthSample]:
    """Lit un manifeste CSV/JSONL et résout les chemins relatifs.

    Les chemins sont résolus depuis ``data_root`` s'il est fourni, sinon depuis
    le dossier du manifeste. Les colonnes obligatoires sont ``image`` et
    ``depth``; ``mask`` est facultatif.
    """

    manifest = Path(path).expanduser().resolve()
    if not manifest.is_file():
        raise ValueError(f"Manifeste introuvable: {manifest}")
    base = Path(data_root).expanduser().resolve() if data_root else manifest.parent
    if manifest.suffix.lower() == ".jsonl":
        rows = _jsonl_rows(manifest)
    elif manifest.suffix.lower() in {".csv", ".txt"}:
        rows = _csv_rows(manifest)
    else:
        raise ValueError(f"Format de manifeste non pris en charge: {manifest.suffix} (CSV ou JSONL)")

    samples: list[DepthSample] = []
    for line, row in rows:
        image = _resolve_file(row.get("image"), base, manifest, line, "image")
        depth = _resolve_file(row.get("depth"), base, manifest, line, "depth")
        mask_value = row.get("mask")
        mask = (
            _resolve_file(mask_value, base, manifest, line, "mask")
            if mask_value is not None and str(mask_value).strip()
            else None
        )
        samples.append(DepthSample(image=image, depth=depth, mask=mask))
    if not samples:
        raise ValueError(f"Manifeste vide: {manifest}")
    return samples


def validate_samples(samples: Iterable[DepthSample]) -> int:
    """Valide le décodage et l'alignement des couples image/profondeur.

    Cette fonction utilise Pillow et NumPy, mais pas PyTorch. Elle permet de
    détecter tôt une carte de dimensions incorrectes ou sans pixel exploitable.
    """

    import numpy as np
    from PIL import Image

    count = 0
    for sample in samples:
        with Image.open(sample.image) as image:
            image.load()
            width, height = image.size
            image.convert("RGB").load()
        depth_array = _load_single_channel(sample.depth)
        if depth_array.shape != (height, width):
            raise ValueError(
                f"{sample.image} et {sample.depth}: dimensions différentes "
                f"({(height, width)} != {depth_array.shape})"
            )
        valid = np.isfinite(depth_array) & (depth_array > 0)
        if sample.mask is not None:
            mask_array = _load_single_channel(sample.mask)
            if mask_array.shape != depth_array.shape:
                raise ValueError(f"{sample.mask}: dimensions différentes de la carte de profondeur")
            valid &= np.isfinite(mask_array) & (mask_array > 0)
        if not valid.any():
            raise ValueError(f"{sample.depth}: aucun pixel de profondeur positif et valide")
        count += 1
    return count


def _image_dimensions(path: Path) -> tuple[int, int]:
    from PIL import Image

    with Image.open(path) as image:
        return image.width, image.height


class DepthBatchSampler:
    """Regroupe les indices par dimensions pour ne pas mélanger les ratios.

    Le processeur HF produit la même taille pour deux images de mêmes dimensions
    d'origine. Chaque batch du CLI contient donc des tenseurs de même forme et
    aucun padding n'est nécessaire. Le collate reste utilisable séparément pour
    des cas où un padding explicite est souhaité.
    """

    def __init__(
        self,
        samples: list[DepthSample],
        batch_size: int,
        seed: int = 42,
        shuffle: bool = True,
    ) -> None:
        if batch_size <= 0:
            raise ValueError("batch_size doit être strictement positive")
        if not samples:
            raise ValueError("Impossible de créer un sampler sans exemple")
        self.batch_size = batch_size
        self.seed = seed
        self.shuffle = shuffle
        self.epoch = 0
        self.groups: dict[tuple[int, int], list[int]] = {}
        for index, sample in enumerate(samples):
            shape = _image_dimensions(sample.image)
            self.groups.setdefault(shape, []).append(index)

    def set_epoch(self, epoch: int) -> None:
        self.epoch = epoch

    def __len__(self) -> int:
        return sum(
            (len(indices) + self.batch_size - 1) // self.batch_size
            for indices in self.groups.values()
        )

    def __iter__(self) -> Iterable[list[int]]:
        rng = random.Random(self.seed + self.epoch)
        batches: list[list[int]] = []
        for indices in self.groups.values():
            indices = list(indices)
            if self.shuffle:
                rng.shuffle(indices)
            for start in range(0, len(indices), self.batch_size):
                batches.append(indices[start : start + self.batch_size])
        if self.shuffle:
            rng.shuffle(batches)
        return iter(batches)


def configure_processor(processor: Any, image_size: int) -> Any:
    """Configure une copie du processeur HF pour l'affinage.

    Le checkpoint Depth Anything V2 utilise un carré de référence avec
    ``keep_aspect_ratio=True`` et ``ensure_multiple_of=14``. Les dimensions
    résultantes ne sont donc pas nécessairement celles de ``depth.js``. On
    conserve le filtre de rééchantillonnage et la normalisation du checkpoint,
    tout en imposant la taille demandée et l'absence de letterbox.
    """

    if image_size < MIN_INPUT or image_size > MAX_INPUT or image_size % PATCH_SIZE:
        raise ValueError(
            f"image_size doit être entre {MIN_INPUT} et {MAX_INPUT}, multiple de {PATCH_SIZE}"
        )
    required = (
        "do_resize",
        "keep_aspect_ratio",
        "ensure_multiple_of",
        "do_pad",
        "do_rescale",
        "do_normalize",
    )
    missing = [name for name in required if not hasattr(processor, name)]
    if missing:
        raise ValueError(f"Processeur HF incompatible, attributs absents: {', '.join(missing)}")
    if not processor.do_rescale or not processor.do_normalize:
        raise ValueError("Le processeur doit rescaler et normaliser les images RGB")
    configured = copy.deepcopy(processor)
    configured.do_resize = True
    configured.size = {"height": image_size, "width": image_size}
    configured.keep_aspect_ratio = True
    configured.ensure_multiple_of = PATCH_SIZE
    configured.do_pad = False
    return configured


def _load_single_channel(path: Path) -> Any:
    """Charge une carte en niveaux de gris sans la convertir en couleur."""

    import numpy as np
    from PIL import Image

    if path.suffix.lower() == ".npy":
        array = np.load(path, allow_pickle=False)
    else:
        with Image.open(path) as image:
            array = np.array(image)
    if array.ndim == 3 and array.shape[-1] == 1:
        array = array[..., 0]
    if array.ndim != 2:
        raise ValueError(
            f"{path}: carte attendue en un seul canal (H, W), forme reçue {array.shape}"
        )
    return np.asarray(array, dtype=np.float32)


class DepthDataset:
    """Dataset PyTorch avec prétraitement HF et transformations synchrones.

    Les cartes doivent être alignées avec leur image et avoir les mêmes
    dimensions. Seules les valeurs finies et strictement positives sont
    conservées; les autres pixels sont ignorés. La convention ``inverse``
    correspond au modèle ONNX actuel (plus grand = plus proche). Avec
    ``distance``, la conversion par ``1 / distance`` a lieu après redimensionnement.
    """

    def __init__(
        self,
        samples: list[DepthSample],
        image_size: int,
        processor: Any,
        *,
        training: bool = False,
        augment: bool = False,
        depth_convention: str = "inverse",
    ) -> None:
        if depth_convention not in {"inverse", "distance"}:
            raise ValueError("depth_convention doit être 'inverse' ou 'distance'")
        self.samples = samples
        self.image_size = image_size
        self.processor = configure_processor(processor, image_size)
        self.training = training
        self.augment = augment
        self.depth_convention = depth_convention

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, index: int) -> dict[str, Any]:
        import numpy as np
        import torch
        import torch.nn.functional as F
        from PIL import Image

        sample = self.samples[index]
        with Image.open(sample.image) as source:
            image = source.convert("RGB")
        depth_array = _load_single_channel(sample.depth)
        if depth_array.shape != (image.height, image.width):
            raise ValueError(
                f"{sample.image} et {sample.depth}: dimensions différentes "
                f"({(image.height, image.width)} != {depth_array.shape}); alignez les cartes avant l'entraînement"
            )

        valid = np.isfinite(depth_array) & (depth_array > 0)
        if sample.mask is not None:
            mask_array = _load_single_channel(sample.mask)
            if mask_array.shape != depth_array.shape:
                raise ValueError(f"{sample.mask}: dimensions différentes de la carte de profondeur")
            valid &= np.isfinite(mask_array) & (mask_array > 0)
        if not valid.any():
            raise ValueError(f"{sample.depth}: aucun pixel de profondeur positif et valide")
        depth_array = np.where(valid, depth_array, 0.0).astype(np.float32)

        if self.training and self.augment and random.random() < 0.5:
            image = image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            depth_array = np.ascontiguousarray(depth_array[:, ::-1])
            valid = np.ascontiguousarray(valid[:, ::-1])

        # Le processeur du checkpoint fait le resize, le rescale 1/255 et la
        # normalisation ImageNet. Ne pas normaliser une seconde fois ici.
        processed = self.processor(images=image, return_tensors="pt")
        pixel_values = processed["pixel_values"]
        if not torch.is_tensor(pixel_values):
            pixel_values = torch.as_tensor(pixel_values)
        pixel_values = pixel_values.float()
        if pixel_values.ndim == 3:
            pixel_values = pixel_values.unsqueeze(0)
        if pixel_values.ndim != 4 or pixel_values.shape[0] != 1 or pixel_values.shape[1] != 3:
            raise ValueError(f"Sortie du processeur inattendue: {tuple(pixel_values.shape)}")
        resized_height, resized_width = pixel_values.shape[-2:]
        if resized_height % PATCH_SIZE or resized_width % PATCH_SIZE:
            raise ValueError(
                f"Le processeur a produit des dimensions non multiples de {PATCH_SIZE}: "
                f"{resized_height}x{resized_width}"
            )

        depth_tensor = torch.from_numpy(depth_array).unsqueeze(0).unsqueeze(0)
        mask_tensor = torch.from_numpy(valid.astype(np.float32)).unsqueeze(0).unsqueeze(0)
        size = (resized_height, resized_width)
        # Une convolution normalisée évite de propager les pixels invalides lors
        # du redimensionnement de la carte de profondeur.
        depth_numerator = F.interpolate(
            depth_tensor * mask_tensor, size=size, mode="bilinear", align_corners=False
        )
        mask_interpolated = F.interpolate(
            mask_tensor, size=size, mode="bilinear", align_corners=False
        )
        depth_tensor = depth_numerator / mask_interpolated.clamp_min(1e-6)
        valid_resized = (
            (mask_interpolated > 0.5)
            & torch.isfinite(depth_tensor)
            & (depth_tensor > 0)
        )
        if self.depth_convention == "distance":
            # La conversion est faite après redimensionnement, sur des distances
            # positives, pour obtenir la profondeur inverse attendue par le modèle.
            depth_tensor = torch.where(
                valid_resized,
                1.0 / depth_tensor.clamp_min(1e-6),
                torch.zeros_like(depth_tensor),
            )
        else:
            depth_tensor = torch.where(
                valid_resized, depth_tensor, torch.zeros_like(depth_tensor)
            )
        mask_tensor = valid_resized.float()
        if not torch.any(mask_tensor > 0):
            raise ValueError(f"{sample.depth}: aucun pixel valide après redimensionnement")

        return {
            "pixel_values": pixel_values[0],
            "labels": depth_tensor[0, 0].float(),
            "mask": mask_tensor[0, 0].float(),
        }


def collate_depth_batch(batch: list[dict[str, Any]]) -> dict[str, Any]:
    """Empile des tenseurs de tailles variables avec un padding masqué.

    Le padding RGB vaut zéro après normalisation (la moyenne ImageNet). Les
    pixels de padding ont un masque de profondeur à zéro. Avec une taille de
    batch de 1, aucune dimension supplémentaire n'est ajoutée.
    """

    import torch

    if not batch:
        raise ValueError("Batch vide")
    max_height = max(item["pixel_values"].shape[-2] for item in batch)
    max_width = max(item["pixel_values"].shape[-1] for item in batch)
    max_height = math.ceil(max_height / PATCH_SIZE) * PATCH_SIZE
    max_width = math.ceil(max_width / PATCH_SIZE) * PATCH_SIZE
    pixels = torch.zeros(
        len(batch), 3, max_height, max_width, dtype=batch[0]["pixel_values"].dtype
    )
    labels = torch.zeros(len(batch), max_height, max_width, dtype=torch.float32)
    masks = torch.zeros(len(batch), max_height, max_width, dtype=torch.float32)
    for index, item in enumerate(batch):
        height, width = item["pixel_values"].shape[-2:]
        pixels[index, :, :height, :width] = item["pixel_values"]
        labels[index, :height, :width] = item["labels"]
        masks[index, :height, :width] = item["mask"]
    return {"pixel_values": pixels, "labels": labels, "mask": masks}


def _prepare_prediction(prediction: Any, target: Any) -> Any:
    import torch.nn.functional as F

    if prediction.ndim == 4:
        if prediction.shape[1] != 1:
            raise ValueError(f"Sortie du modèle inattendue: {tuple(prediction.shape)}")
        prediction = prediction[:, 0]
    if prediction.ndim != 3 or target.ndim != 3:
        raise ValueError(
            f"Profondeur attendue en [batch, H, W], reçu {tuple(prediction.shape)} et {tuple(target.shape)}"
        )
    if prediction.shape != target.shape:
        prediction = F.interpolate(
            prediction.unsqueeze(1),
            size=target.shape[-2:],
            mode="bilinear",
            align_corners=False,
        ).squeeze(1)
    return prediction


def _normalize_pair(prediction: Any, target: Any, valid: Any) -> tuple[Any, Any]:
    """Normalise les deux cartes avec la plage de la cible de référence."""

    import torch

    counts = valid.sum(dim=(1, 2))
    if not torch.all(counts > 0):
        raise ValueError("Une carte ne contient aucun pixel valide")
    safe_prediction = torch.where(valid, prediction, torch.zeros_like(prediction))
    safe_target = torch.where(valid, target, torch.zeros_like(target))
    min_values = safe_target.masked_fill(~valid, float("inf")).amin(dim=(1, 2))
    max_values = safe_target.masked_fill(~valid, float("-inf")).amax(dim=(1, 2))
    value_range = (max_values - min_values).clamp_min(1e-6)
    predicted_normalized = (safe_prediction - min_values[:, None, None]) / value_range[:, None, None]
    target_normalized = (safe_target - min_values[:, None, None]) / value_range[:, None, None]
    return predicted_normalized, target_normalized


def depth_loss(prediction: Any, target: Any, mask: Any, loss_type: str = "scale_invariant") -> Any:
    """Calcule une loss masquée sans utiliser le champ ``labels`` du modèle HF.

    ``scale_invariant`` est la loss SiLog de référence avec ``lambd=0.5`` :
    ``sqrt(mean(diff_log²) - 0.5 * mean(diff_log)²)``. ``l1`` compare des cartes
    normalisées avec la plage de la cible de référence. Les pixels non finis ou masqués sont
    remplacés avant les calculs pour éviter de propager des NaN dans les moyennes
    ou le backward.
    """

    import torch

    if loss_type not in {"scale_invariant", "l1"}:
        raise ValueError(f"Loss inconnue: {loss_type}")
    target = target.float()
    # Les losses restent en FP32 même si le forward utilise l'autocast FP16.
    prediction = _prepare_prediction(prediction.float(), target)
    if mask.shape != target.shape:
        raise ValueError(
            f"Le masque et la cible ont des formes différentes: {tuple(mask.shape)} != {tuple(target.shape)}"
        )
    valid = mask.bool() & torch.isfinite(prediction) & torch.isfinite(target)
    safe_prediction = torch.nan_to_num(prediction, nan=0.0, posinf=0.0, neginf=0.0)
    safe_target = torch.nan_to_num(target, nan=0.0, posinf=0.0, neginf=0.0)

    if loss_type == "scale_invariant":
        # Le logarithme exige des cibles strictement positives. Une prédiction
        # nulle est bornée à epsilon plutôt que de produire un NaN.
        valid &= safe_target > 0
        counts = valid.sum(dim=(1, 2))
        if not torch.all(counts > 0):
            raise ValueError("La loss scale_invariant nécessite des cibles positives")
        log_difference = torch.log(safe_target.clamp_min(1e-6)) - torch.log(
            safe_prediction.clamp_min(1e-6)
        )
        log_difference = torch.where(valid, log_difference, torch.zeros_like(log_difference))
        valid_float = valid.to(log_difference.dtype)
        counts_float = counts.clamp_min(1).to(log_difference.dtype)
        mean_difference = (log_difference * valid_float).sum(dim=(1, 2)) / counts_float
        mean_square = (log_difference.square() * valid_float).sum(dim=(1, 2)) / counts_float
        per_sample = torch.sqrt(
            torch.clamp(mean_square - 0.5 * mean_difference.square(), min=0.0)
        )
        return per_sample.mean()

    counts = valid.sum(dim=(1, 2))
    if not torch.all(counts > 0):
        raise ValueError("La loss L1 nécessite des pixels valides")
    predicted_normalized, target_normalized = _normalize_pair(safe_prediction, safe_target, valid)
    difference = (predicted_normalized - target_normalized).abs()
    difference = torch.where(valid, difference, torch.zeros_like(difference))
    valid_float = valid.to(difference.dtype)
    counts_float = counts.clamp_min(1).to(difference.dtype)
    per_sample = (difference * valid_float).sum(dim=(1, 2)) / counts_float
    return per_sample.mean()


def _seed_worker(_worker_id: int) -> None:
    import numpy as np
    import torch

    worker_seed = torch.initial_seed() % (2**32)
    np.random.seed(worker_seed)
    random.seed(worker_seed)


def _make_grad_scaler(enabled: bool) -> Any:
    import torch

    # torch.amp est préférable sur les versions récentes; le repli conserve la
    # compatibilité avec les versions antérieures de PyTorch.
    if hasattr(torch, "amp") and hasattr(torch.amp, "GradScaler"):
        try:
            return torch.amp.GradScaler("cuda", enabled=enabled)
        except TypeError:
            pass
    return torch.cuda.amp.GradScaler(enabled=enabled)


def _run_epoch(
    model: Any,
    loader: Any,
    device: Any,
    loss_type: str,
    *,
    optimizer: Any | None = None,
    scaler: Any | None = None,
    amp_enabled: bool = False,
    grad_clip: float = 1.0,
    log_every: int = 10,
    epoch: int = 0,
) -> float:
    import torch

    training = optimizer is not None
    if training and scaler is None:
        raise ValueError("Un GradScaler est requis pendant l'entraînement")
    model.train(training)
    total_loss = 0.0
    total_examples = 0
    for step, batch in enumerate(loader, start=1):
        pixel_values = batch["pixel_values"].to(device, non_blocking=True)
        labels = batch["labels"].to(device, non_blocking=True)
        mask = batch["mask"].to(device, non_blocking=True)
        amp_context = (
            torch.autocast(device_type="cuda", dtype=torch.float16)
            if amp_enabled
            else contextlib.nullcontext()
        )
        grad_context = torch.enable_grad() if training else torch.no_grad()
        with grad_context:
            with amp_context:
                # Ne pas passer labels au modèle HF: son forward lève NotImplementedError.
                outputs = model(pixel_values=pixel_values, return_dict=True)
            # La loss est hors autocast et reste en FP32; le grad context reste actif.
            loss = depth_loss(outputs.predicted_depth, labels, mask, loss_type)
        if not torch.isfinite(loss):
            raise RuntimeError(f"Loss non finie à l'étape {step} de l'époque {epoch + 1}")
        if training:
            scaler.scale(loss).backward()
            if grad_clip > 0:
                if amp_enabled:
                    scaler.unscale_(optimizer)
                torch.nn.utils.clip_grad_norm_(model.parameters(), grad_clip)
            scaler.step(optimizer)
            scaler.update()
            optimizer.zero_grad(set_to_none=True)
        batch_size = pixel_values.shape[0]
        total_loss += float(loss.detach().cpu()) * batch_size
        total_examples += batch_size
        if training and log_every > 0 and step % log_every == 0:
            print(
                f"  époque {epoch + 1}, étape {step}/{len(loader)} — loss {float(loss.detach().cpu()):.6f}",
                flush=True,
            )
    if total_examples == 0:
        raise ValueError("Le DataLoader ne contient aucun exemple")
    return total_loss / total_examples


def _json_safe(value: Any) -> Any:
    if isinstance(value, Path):
        return str(value)
    if isinstance(value, dict):
        return {str(key): _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    return value


def _save_checkpoint(
    path: Path,
    model: Any,
    optimizer: Any,
    scaler: Any,
    epoch: int,
    best_val: float,
    args: argparse.Namespace,
) -> None:
    import torch

    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "epoch": epoch,
        "best_val": best_val,
        "model": model.state_dict(),
        "optimizer": optimizer.state_dict(),
        "scaler": scaler.state_dict(),
        "args": _json_safe(vars(args)),
    }
    temporary = path.with_name(path.name + ".tmp")
    torch.save(payload, temporary)
    temporary.replace(path)


def _save_hf_model(model: Any, processor: Any, directory: Path) -> None:
    directory.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(directory), safe_serialization=True)
    processor.save_pretrained(str(directory))


def _export_onnx(model: Any, path: Path, image_size: int) -> None:
    """Exporte un ONNX FP32 à taille fixe et le valide avec ONNX Runtime.

    L'exportateur legacy fige les dimensions spatiales de ce modèle HF lors du
    tracing. On ne déclare donc pas d'axes dynamiques qui serait faux. Ce fichier
    est un artefact de validation à ``image_size x image_size``, pas un remplacement
    drop-in de l'ONNX quantifié actuel de Photo 3D, qui accepte d'autres ratios.
    """

    import numpy as np
    import onnxruntime as ort
    import torch

    class OnnxWrapper(torch.nn.Module):
        def __init__(self, wrapped: Any) -> None:
            super().__init__()
            self.wrapped = wrapped

        def forward(self, pixel_values: Any) -> Any:
            return self.wrapped(pixel_values=pixel_values, return_dict=True).predicted_depth

    # L'export sur CPU évite les problèmes de tenseurs CUDA/MPS avec certains
    # exportateurs ONNX. Les checkpoints restent disponibles sur le device initial.
    wrapper = OnnxWrapper(model).to("cpu").eval()
    generator = torch.Generator().manual_seed(0)
    dummy = torch.randn(1, 3, image_size, image_size, generator=generator, dtype=torch.float32)
    path.parent.mkdir(parents=True, exist_ok=True)
    export_kwargs = {
        "input_names": ["pixel_values"],
        "output_names": ["predicted_depth"],
        "opset_version": 17,
    }
    # Forcer l'exportateur classique évite la dépendance optionnelle onnxscript
    # de l'exportateur dynamo et donne une forme d'entrée/output fixe explicite.
    if "dynamo" in inspect.signature(torch.onnx.export).parameters:
        export_kwargs["dynamo"] = False
    with torch.no_grad():
        expected = wrapper(dummy).detach().cpu().numpy()
        torch.onnx.export(wrapper, (dummy,), str(path), **export_kwargs)

    session = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
    actual = session.run(None, {"pixel_values": dummy.numpy()})[0]
    if actual.shape != expected.shape or not np.allclose(actual, expected, rtol=2e-3, atol=2e-5):
        raise RuntimeError(
            f"Validation ONNX échouée: formes PyTorch/ONNX {expected.shape}/{actual.shape} "
            "ou prédictions différentes"
        )
    print(f"Validation ONNX Runtime OK: entrée fixe 1x3x{image_size}x{image_size}")


def _positive_int(value: str) -> int:
    parsed = int(value)
    if parsed <= 0:
        raise argparse.ArgumentTypeError("la valeur doit être strictement positive")
    return parsed


def _nonnegative_int(value: str) -> int:
    parsed = int(value)
    if parsed < 0:
        raise argparse.ArgumentTypeError("la valeur doit être positive ou nulle")
    return parsed


def _positive_float(value: str) -> float:
    parsed = float(value)
    if parsed <= 0:
        raise argparse.ArgumentTypeError("la valeur doit être strictement positive")
    return parsed


def _nonnegative_float(value: str) -> float:
    parsed = float(value)
    if parsed < 0:
        raise argparse.ArgumentTypeError("la valeur doit être positive ou nulle")
    return parsed


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Affinage local Depth Anything V2 Small avec PyTorch (hors Vercel)",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument("--train-manifest", type=Path, required=True, help="CSV/JSONL des exemples d'entraînement")
    parser.add_argument("--val-manifest", type=Path, required=True, help="CSV/JSONL des exemples de validation")
    parser.add_argument("--data-root", type=Path, help="Dossier de résolution des chemins relatifs des manifestes")
    parser.add_argument("--output-dir", type=Path, default=Path("runs/depth-anything-v2-small"))
    parser.add_argument("--model", default=DEFAULT_MODEL, help="Checkpoint Hugging Face ou dossier local")
    parser.add_argument("--epochs", type=_positive_int, default=3)
    parser.add_argument(
        "--batch-size",
        type=_positive_int,
        default=1,
        help="Exemples par batch, regroupés par dimensions d'image",
    )
    parser.add_argument("--learning-rate", type=_positive_float, default=1e-5)
    parser.add_argument("--weight-decay", type=_nonnegative_float, default=0.01)
    parser.add_argument("--image-size", type=_positive_int, default=518, help="Taille de référence du processeur HF, multiple de 14")
    parser.add_argument("--num-workers", type=_nonnegative_int, default=0)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--device", choices=("auto", "cpu", "cuda", "mps"), default="auto")
    parser.add_argument("--fp16", action="store_true", help="Mixed precision CUDA (à omettre sur CPU/MPS)")
    parser.add_argument("--gradient-checkpointing", action="store_true", help="Réduire la mémoire GPU")
    parser.add_argument("--loss", choices=("scale_invariant", "l1"), default="scale_invariant")
    parser.add_argument(
        "--depth-convention",
        choices=("inverse", "distance"),
        default="inverse",
        help="inverse: plus grand = plus proche; distance: conversion par 1/depth après resize",
    )
    parser.add_argument("--augment", action="store_true", help="Retournement horizontal synchronisé")
    parser.add_argument("--grad-clip", type=_nonnegative_float, default=1.0)
    parser.add_argument("--resume", type=Path, help="Checkpoint last.pt d'un entraînement précédent")
    parser.add_argument("--export-onnx", action="store_true", help="Exporter et valider un ONNX FP32 à taille fixe")
    parser.add_argument("--max-samples", type=_positive_int, help="Limite les deux manifestes pour un test rapide")
    parser.add_argument("--log-every", type=_nonnegative_int, default=10)
    parser.add_argument("--check-data", action="store_true", help="Valider les manifestes sans importer PyTorch")
    parser.add_argument(
        "--validate-data",
        action="store_true",
        help="Valider aussi le décodage et l'alignement image/profondeur/masque",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if not MIN_INPUT <= args.image_size <= MAX_INPUT or args.image_size % PATCH_SIZE:
        parser.error(f"--image-size doit être entre {MIN_INPUT} et {MAX_INPUT}, multiple de {PATCH_SIZE}")
    try:
        train_samples = read_manifest(args.train_manifest, args.data_root)
        val_samples = read_manifest(args.val_manifest, args.data_root)
        if args.max_samples is not None:
            train_samples = train_samples[: args.max_samples]
            val_samples = val_samples[: args.max_samples]
    except (OSError, ValueError) as exc:
        parser.error(str(exc))

    if args.check_data:
        print(f"Manifestes valides: {len(train_samples)} exemples d'entraînement, {len(val_samples)} de validation")
        if not args.validate_data:
            return 0

    if args.validate_data:
        try:
            validated = validate_samples(train_samples) + validate_samples(val_samples)
        except ImportError as exc:
            parser.error(f"Dépendance Python manquante pour --validate-data: {exc}")
        except (OSError, ValueError) as exc:
            parser.error(f"Données invalides: {exc}")
        print(f"Données valides: {validated} couples image/profondeur vérifiés")
        return 0

    try:
        import numpy as np
        import torch
        from torch.utils.data import DataLoader
        from transformers import AutoImageProcessor, AutoModelForDepthEstimation
    except ImportError as exc:
        parser.error(f"Dépendance Python manquante: {exc}. Installez requirements-depth.txt dans un environnement local.")

    if args.device == "auto":
        if torch.cuda.is_available():
            device = torch.device("cuda")
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            device = torch.device("mps")
        else:
            device = torch.device("cpu")
    else:
        device = torch.device(args.device)
    if device.type == "cuda" and not torch.cuda.is_available():
        parser.error("CUDA est demandé mais indisponible")
    if args.fp16 and device.type != "cuda":
        parser.error("--fp16 nécessite CUDA; omettez ce drapeau sur CPU/MPS")

    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(args.seed)

    try:
        model = AutoModelForDepthEstimation.from_pretrained(args.model)
        try:
            # Conserver le processeur slow du checkpoint pour un prétraitement
            # reproductible; certaines versions récentes proposent un fast processor.
            processor = AutoImageProcessor.from_pretrained(args.model, use_fast=False)
        except TypeError:  # Transformers plus ancien sans ce paramètre
            processor = AutoImageProcessor.from_pretrained(args.model)
        processor = configure_processor(processor, args.image_size)
    except Exception as exc:
        parser.error(f"Impossible de charger/configurer le modèle ou son processeur '{args.model}': {exc}")
    if getattr(model.config, "depth_estimation_type", "relative") != "relative":
        parser.error("Ce script affine le checkpoint relative Depth Anything V2 Small, pas un checkpoint metric")
    if getattr(model.config, "patch_size", PATCH_SIZE) != PATCH_SIZE:
        parser.error(f"Ce script attend un patch_size de {PATCH_SIZE}")
    model.to(device)
    if args.gradient_checkpointing:
        model.gradient_checkpointing_enable()

    train_dataset = DepthDataset(
        train_samples,
        args.image_size,
        processor,
        training=True,
        augment=args.augment,
        depth_convention=args.depth_convention,
    )
    val_dataset = DepthDataset(
        val_samples,
        args.image_size,
        processor,
        training=False,
        depth_convention=args.depth_convention,
    )
    generator = torch.Generator()
    generator.manual_seed(args.seed)
    train_batch_sampler = DepthBatchSampler(
        train_samples, args.batch_size, seed=args.seed, shuffle=True
    )
    val_batch_sampler = DepthBatchSampler(
        val_samples, args.batch_size, seed=args.seed, shuffle=False
    )
    loader_options = {
        "num_workers": args.num_workers,
        "pin_memory": device.type == "cuda",
        "worker_init_fn": _seed_worker if args.num_workers else None,
        "collate_fn": collate_depth_batch,
    }
    train_loader = DataLoader(
        train_dataset,
        batch_sampler=train_batch_sampler,
        generator=generator,
        **loader_options,
    )
    val_loader = DataLoader(
        val_dataset, batch_sampler=val_batch_sampler, **loader_options
    )

    optimizer = torch.optim.AdamW(
        model.parameters(), lr=args.learning_rate, weight_decay=args.weight_decay
    )
    amp_enabled = args.fp16 and device.type == "cuda"
    scaler = _make_grad_scaler(amp_enabled)

    start_epoch = 0
    best_val = float("inf")
    if args.resume:
        try:
            checkpoint = torch.load(args.resume, map_location="cpu", weights_only=True)
        except TypeError:  # PyTorch plus ancien sans weights_only
            checkpoint = torch.load(args.resume, map_location="cpu")
        except (OSError, ValueError, KeyError) as exc:
            parser.error(f"Checkpoint de reprise illisible '{args.resume}': {exc}")
        try:
            model.load_state_dict(checkpoint["model"])
            optimizer.load_state_dict(checkpoint["optimizer"])
            if checkpoint.get("scaler"):
                scaler.load_state_dict(checkpoint["scaler"])
            start_epoch = int(checkpoint["epoch"]) + 1
            best_val = float(checkpoint.get("best_val", best_val))
        except (KeyError, TypeError, ValueError, RuntimeError) as exc:
            parser.error(f"Checkpoint de reprise incompatible '{args.resume}': {exc}")
        print(f"Reprise depuis {args.resume} à l'époque {start_epoch + 1}")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    config = _json_safe(vars(args))
    config.update(
        {
            "created_at": datetime.now(timezone.utc).isoformat(),
            "train_samples": len(train_samples),
            "val_samples": len(val_samples),
            "device": str(device),
            "patch_size": PATCH_SIZE,
            "preprocessor": _json_safe(processor.to_dict()),
        }
    )
    (args.output_dir / "training_config.json").write_text(
        json.dumps(config, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    print(
        f"Entraînement sur {device}: {len(train_dataset)} exemples, validation {len(val_dataset)}, "
        f"modèle {args.model}"
    )
    for epoch in range(start_epoch, args.epochs):
        train_batch_sampler.set_epoch(epoch)
        val_batch_sampler.set_epoch(epoch)
        started = time.time()
        train_loss = _run_epoch(
            model,
            train_loader,
            device,
            args.loss,
            optimizer=optimizer,
            scaler=scaler,
            amp_enabled=amp_enabled,
            grad_clip=args.grad_clip,
            log_every=args.log_every,
            epoch=epoch,
        )
        val_loss = _run_epoch(
            model, val_loader, device, args.loss, amp_enabled=amp_enabled
        )
        is_best = val_loss < best_val
        if is_best:
            best_val = val_loss
        record = {
            "epoch": epoch + 1,
            "train_loss": train_loss,
            "val_loss": val_loss,
            "learning_rate": optimizer.param_groups[0]["lr"],
            "seconds": round(time.time() - started, 3),
            "best": is_best,
        }
        with (args.output_dir / "history.jsonl").open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, ensure_ascii=False) + "\n")
        _save_checkpoint(
            args.output_dir / "last.pt", model, optimizer, scaler, epoch, best_val, args
        )
        if is_best:
            _save_checkpoint(
                args.output_dir / "best.pt", model, optimizer, scaler, epoch, best_val, args
            )
            _save_hf_model(model, processor, args.output_dir / "best")
        print(
            f"Époque {epoch + 1}/{args.epochs}: train={train_loss:.6f}, "
            f"validation={val_loss:.6f}, meilleur={best_val:.6f}"
        )

    _save_hf_model(model, processor, args.output_dir / "final")
    if args.export_onnx:
        export_path = args.output_dir / "final.onnx"
        _export_onnx(model, export_path, args.image_size)
        print(f"ONNX FP32 écrit: {export_path}")
    print(f"Checkpoints et configuration écrits dans {args.output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
