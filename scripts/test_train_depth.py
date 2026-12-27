"""Tests synthétiques du script d'affinage local, sans checkpoint distant."""
from __future__ import annotations

import csv
import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch


SPEC = importlib.util.spec_from_file_location(
    "train_depth", Path(__file__).with_name("train_depth.py")
)
train_depth = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = train_depth
assert SPEC.loader is not None
SPEC.loader.exec_module(train_depth)

try:
    import numpy as np
    from PIL import Image
except ImportError:
    np = None
    Image = None

try:
    import torch
except ImportError:
    torch = None

try:
    from transformers import (
        DepthAnythingConfig,
        DepthAnythingForDepthEstimation,
        Dinov2Config,
        DPTImageProcessor,
    )
except ImportError:
    DepthAnythingConfig = None
    DepthAnythingForDepthEstimation = None
    Dinov2Config = None
    DPTImageProcessor = None

try:
    import onnxruntime as ort
except ImportError:
    ort = None


def make_processor(image_size: int = 112):
    """Processeur HF equivalent au convertisseur Depth Anything V2."""

    processor = DPTImageProcessor(
        do_resize=True,
        size={"height": 518, "width": 518},
        ensure_multiple_of=14,
        keep_aspect_ratio=True,
        do_rescale=True,
        do_normalize=True,
        image_mean=[0.485, 0.456, 0.406],
        image_std=[0.229, 0.224, 0.225],
    )
    return train_depth.configure_processor(processor, image_size)


def tiny_depth_model():
    """Mini-architecture HF locale, sans téléchargement de poids."""

    backbone = Dinov2Config(
        hidden_size=32,
        num_hidden_layers=4,
        num_attention_heads=4,
        image_size=112,
        patch_size=14,
        out_indices=[1, 2, 3, 4],
        reshape_hidden_states=False,
    )
    config = DepthAnythingConfig(
        backbone_config=backbone.to_dict(),
        reassemble_hidden_size=32,
        reassemble_factors=[4, 2, 1, 0.5],
        neck_hidden_sizes=[8, 16, 32, 32],
        fusion_hidden_size=16,
        head_hidden_size=8,
    )
    return DepthAnythingForDepthEstimation(config)


class ManifestTests(unittest.TestCase):
    def test_csv_and_jsonl_resolve_relative_paths(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "images").mkdir()
            (root / "images" / "a.jpg").write_bytes(b"image")
            (root / "depth.npy").write_bytes(b"depth")
            csv_path = root / "train.csv"
            with csv_path.open("w", newline="", encoding="utf-8") as handle:
                writer = csv.DictWriter(handle, fieldnames=["image", "depth"])
                writer.writeheader()
                writer.writerow({"image": "images/a.jpg", "depth": "depth.npy"})
            samples = train_depth.read_manifest(csv_path)
            self.assertEqual(samples[0].image, (root / "images" / "a.jpg").resolve())
            self.assertEqual(samples[0].depth, (root / "depth.npy").resolve())

            jsonl_path = root / "val.jsonl"
            jsonl_path.write_text(
                json.dumps({"image": "images/a.jpg", "depth": "depth.npy"}) + "\n",
                encoding="utf-8",
            )
            self.assertEqual(len(train_depth.read_manifest(jsonl_path)), 1)

    def test_missing_file_has_a_line_number(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "train.csv"
            path.write_text("image,depth\nmissing.jpg,missing.npy\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, r"train\.csv:2"):
                train_depth.read_manifest(path)


class BatchSamplerTests(unittest.TestCase):
    def test_batches_ne_melange_pas_les_dimensions(self) -> None:
        shapes = [(28, 42), (28, 42), (42, 28), (56, 56), (28, 42)]
        samples = [SimpleNamespace(image=shape) for shape in shapes]
        with patch.object(train_depth, "_image_dimensions", side_effect=lambda shape: shape):
            sampler = train_depth.DepthBatchSampler(samples, batch_size=2, shuffle=True)
            batches = list(sampler)
        self.assertEqual(len(sampler), 4)
        self.assertEqual(sorted(index for batch in batches for index in batch), list(range(len(samples))))
        for batch in batches:
            self.assertLessEqual(len(batch), 2)
            self.assertEqual(len({shapes[index] for index in batch}), 1)

    def test_sampler_est_reproductible_par_epoch(self) -> None:
        samples = [SimpleNamespace(image=(28, 42)) for _ in range(4)]
        with patch.object(train_depth, "_image_dimensions", side_effect=lambda shape: shape):
            sampler = train_depth.DepthBatchSampler(samples, batch_size=2, seed=7)
            sampler.set_epoch(3)
            first = list(sampler)
            sampler.set_epoch(3)
            second = list(sampler)
        self.assertEqual(first, second)


@unittest.skipIf(np is None or Image is None or DPTImageProcessor is None, "numpy/Pillow/Transformers requis")
class ProcessorTests(unittest.TestCase):
    def test_hf_processor_preserves_ratio_with_patch_dimensions(self) -> None:
        processor = make_processor(518)
        expected = {(640, 480): (686, 518), (480, 640): (518, 686)}
        for (width, height), (expected_width, expected_height) in expected.items():
            image = Image.new("RGB", (width, height), color=(128, 128, 128))
            output = processor(images=image, return_tensors="pt")["pixel_values"]
            self.assertEqual(tuple(output.shape[-2:]), (expected_height, expected_width))
            self.assertEqual(output.shape[-2] % 14, 0)
            self.assertEqual(output.shape[-1] % 14, 0)

    def test_invalid_processor_size_is_rejected(self) -> None:
        with self.assertRaises(ValueError):
            make_processor(0)
        with self.assertRaises(ValueError):
            make_processor(115)


@unittest.skipIf(np is None or Image is None or torch is None or DPTImageProcessor is None, "numpy/Pillow/PyTorch/Transformers requis")
class TensorTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        self.image_path = self.root / "image.png"
        self.depth_path = self.root / "depth.npy"
        # Une image et une carte de 28 x 42 pixels, avec deux pixels invalides.
        pixels = np.zeros((28, 42, 3), dtype=np.uint8)
        pixels[..., 0] = 255
        pixels[..., 1] = 128
        Image.fromarray(pixels).save(self.image_path)
        depth = np.linspace(1, 10, 28 * 42, dtype=np.float32).reshape(28, 42)
        depth[0, 0] = 0
        depth[0, 1] = np.nan
        np.save(self.depth_path, depth)
        self.sample = train_depth.DepthSample(self.image_path, self.depth_path)
        self.processor = make_processor(112)

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def test_dataset_masks_invalid_pixels_and_uses_processor_once(self) -> None:
        dataset = train_depth.DepthDataset([self.sample], 112, self.processor, training=False)
        item = dataset[0]
        with Image.open(self.image_path) as image:
            expected = self.processor(images=image.convert("RGB"), return_tensors="pt")["pixel_values"][0]
        self.assertTrue(torch.equal(item["pixel_values"], expected))
        self.assertEqual(item["pixel_values"].shape[0], 3)
        self.assertEqual(item["labels"].shape, item["mask"].shape)
        self.assertEqual(item["labels"].shape[-2] % 14, 0)
        self.assertEqual(item["labels"].shape[-1] % 14, 0)
        self.assertTrue(torch.all(item["labels"][item["mask"] == 0] == 0))
        self.assertTrue(torch.isfinite(item["pixel_values"]).all())

    def test_validate_samples_checks_alignment(self) -> None:
        self.assertEqual(train_depth.validate_samples([self.sample]), 1)
        bad_depth = self.root / "bad-depth.npy"
        np.save(bad_depth, np.ones((2, 2), dtype=np.float32))
        bad_sample = train_depth.DepthSample(self.image_path, bad_depth)
        with self.assertRaisesRegex(ValueError, "dimensions différentes"):
            train_depth.validate_samples([bad_sample])

    def test_validate_samples_rejects_an_empty_mask(self) -> None:
        mask_path = self.root / "empty-mask.npy"
        np.save(mask_path, np.zeros((28, 42), dtype=np.float32))
        masked_sample = train_depth.DepthSample(self.image_path, self.depth_path, mask_path)
        with self.assertRaisesRegex(ValueError, "aucun pixel"):
            train_depth.validate_samples([masked_sample])

    def test_distance_is_inverted_after_resize(self) -> None:
        inverse = train_depth.DepthDataset(
            [self.sample], 112, self.processor, depth_convention="inverse"
        )[0]
        distance = train_depth.DepthDataset(
            [self.sample], 112, self.processor, depth_convention="distance"
        )[0]
        valid = inverse["mask"] > 0
        self.assertTrue(torch.allclose(distance["labels"][valid], 1 / inverse["labels"][valid], atol=1e-5))

    def test_batch_padding_is_masked(self) -> None:
        first = train_depth.DepthDataset([self.sample], 112, make_processor(112))[0]
        second = train_depth.DepthDataset([self.sample], 140, make_processor(140))[0]
        batch = train_depth.collate_depth_batch([first, second])
        self.assertEqual(batch["pixel_values"].shape[0], 2)
        self.assertEqual(batch["labels"].shape, batch["mask"].shape)
        self.assertTrue(torch.all(batch["labels"][batch["mask"] == 0] == 0))
        self.assertTrue(torch.isfinite(batch["pixel_values"]).all())

    def test_loss_ignores_masked_non_finite_values(self) -> None:
        target = torch.tensor([[[1.0, 2.0], [3.0, 4.0]]])
        prediction = torch.tensor([[[1.0, 2.0], [3.0, 8.0]]])
        mask = torch.tensor([[[1.0, 1.0], [1.0, 0.0]]])
        baseline = train_depth.depth_loss(prediction, target, mask)
        changed = prediction.clone()
        changed[0, 1, 1] = float("nan")
        self.assertTrue(torch.isfinite(baseline))
        self.assertTrue(torch.allclose(baseline, train_depth.depth_loss(changed, target, mask)))

    def test_silog_penalizes_a_constant_offset(self) -> None:
        target = torch.tensor([[[1.0, 2.0], [4.0, 8.0]]])
        mask = torch.ones_like(target)
        perfect = train_depth.depth_loss(target, target, mask)
        constant = train_depth.depth_loss(torch.zeros_like(target), target, mask)
        self.assertAlmostEqual(float(perfect), 0.0, places=6)
        self.assertGreater(float(constant), 0.0)

    def test_l1_also_penalizes_constant_maps(self) -> None:
        target = torch.ones(1, 2, 2)
        mask = torch.ones_like(target)
        loss = train_depth.depth_loss(torch.zeros_like(target), target, mask, "l1")
        self.assertGreater(float(loss), 0.0)

    def test_loss_is_computed_in_float32_for_fp16_prediction(self) -> None:
        target = torch.ones(1, 2, 2, dtype=torch.float16)
        prediction = torch.full_like(target, 2, dtype=torch.float16)
        mask = torch.ones_like(target)
        loss = train_depth.depth_loss(prediction, target, mask)
        self.assertEqual(loss.dtype, torch.float32)
        self.assertTrue(torch.isfinite(loss))


@unittest.skipIf(torch is None or DepthAnythingConfig is None or ort is None, "PyTorch/Transformers/ONNX Runtime requis")
class HuggingFaceIntegrationTests(unittest.TestCase):
    def test_training_step_and_onnx_export_without_checkpoint_download(self) -> None:
        model = tiny_depth_model()
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            image_path = root / "image.png"
            depth_path = root / "depth.npy"
            Image.fromarray(np.full((112, 112, 3), 128, dtype=np.uint8)).save(image_path)
            np.save(depth_path, np.ones((112, 112), dtype=np.float32))
            sample = train_depth.DepthSample(image_path, depth_path)
            dataset = train_depth.DepthDataset([sample], 112, make_processor(112))
            from torch.utils.data import DataLoader

            loader = DataLoader(dataset, batch_size=1, collate_fn=train_depth.collate_depth_batch)
            optimizer = torch.optim.AdamW(model.parameters(), lr=1e-5)
            scaler = train_depth._make_grad_scaler(False)
            train_loss = train_depth._run_epoch(
                model,
                loader,
                torch.device("cpu"),
                "scale_invariant",
                optimizer=optimizer,
                scaler=scaler,
                log_every=0,
            )
            val_loss = train_depth._run_epoch(
                model, loader, torch.device("cpu"), "scale_invariant"
            )
            self.assertTrue(np.isfinite([train_loss, val_loss]).all())

            export_path = root / "tiny.onnx"
            train_depth._export_onnx(model, export_path, 112)
            session = ort.InferenceSession(str(export_path), providers=["CPUExecutionProvider"])
            self.assertEqual(session.get_inputs()[0].shape, [1, 3, 112, 112])
            self.assertEqual(session.get_outputs()[0].shape, [1, 112, 112])
            result = session.run(None, {"pixel_values": np.zeros((1, 3, 112, 112), dtype=np.float32)})[0]
            self.assertEqual(result.shape, (1, 112, 112))
            self.assertTrue(np.isfinite(result).all())


if __name__ == "__main__":
    unittest.main()
