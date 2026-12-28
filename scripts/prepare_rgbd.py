#!/usr/bin/env python3
"""Pré-contrôle local de datasets RGB-D avant un affinage Depth Anything.

Le script réutilise la lecture et la validation de ``train_depth.py``. Il ajoute
une distinction explicite entre les vraies cartes ground truth et les
pseudo-labels. Les pseudo-labels ne sont jamais acceptés pour ``ground_truth`` ;
ils nécessitent ``--purpose pipeline-smoke --allow-pseudo``.

Aucun modèle n'est téléchargé ou entraîné par ce script.
"""
from __future__ import annotations

import argparse
import csv
import json
import os
from pathlib import Path
from typing import Any

from train_depth import DepthSample, read_manifest, validate_samples

PURPOSES = ("ground_truth", "pipeline-smoke")


def _is_pseudo_name(path: Path) -> bool:
    """Détecte prudemment un nom explicitement marqué comme pseudo-label."""
    name = path.name.lower()
    stem = path.stem.lower()
    return "pseudo" in stem or ".pseudo." in name or "pseudo-label" in name or "pseudo_label" in name


def _load_entries(
    manifest: Path,
    data_root: Path | None,
    purpose: str,
    allow_pseudo: bool,
) -> list[tuple[DepthSample, bool]]:
    samples = read_manifest(manifest, data_root)
    manifest_is_pseudo = _is_pseudo_name(manifest)
    entries = [(sample, manifest_is_pseudo or _is_pseudo_name(sample.depth)) for sample in samples]
    pseudo_count = sum(flag for _, flag in entries)
    if pseudo_count and purpose != "pipeline-smoke":
        raise ValueError(
            f"{manifest}: {pseudo_count} pseudo-label(s) détecté(s). "
            "Ils sont interdits pour --purpose ground_truth."
        )
    if pseudo_count and not allow_pseudo:
        raise ValueError(
            f"{manifest}: les pseudo-labels exigent --allow-pseudo pour un test "
            "--purpose pipeline-smoke explicite."
        )
    # Cette passe décode les images/cartes et contrôle leur alignement avant
    # toute écriture de manifeste de sortie.
    validate_samples(sample for sample, _ in entries)
    return entries


def _portable_path(path: Path, data_root: Path | None, output_manifest: Path) -> str:
    if data_root is not None:
        try:
            return str(path.relative_to(data_root))
        except ValueError:
            pass
    return os.path.relpath(path, output_manifest.parent)


def _write_manifest(
    output: Path,
    entries: list[tuple[DepthSample, bool]],
    data_root: Path | None,
) -> None:
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_name(output.name + ".tmp")
    with temporary.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=["image", "depth", "mask", "provenance"])
        writer.writeheader()
        for sample, is_pseudo in entries:
            writer.writerow(
                {
                    "image": _portable_path(sample.image, data_root, output),
                    "depth": _portable_path(sample.depth, data_root, output),
                    "mask": "" if sample.mask is None else _portable_path(sample.mask, data_root, output),
                    "provenance": "pseudo" if is_pseudo else "ground_truth",
                }
            )
    temporary.replace(output)


def prepare_dataset(
    train_manifest: str | Path,
    val_manifest: str | Path,
    data_root: str | Path | None,
    output_dir: str | Path,
    *,
    purpose: str = "ground_truth",
    allow_pseudo: bool = False,
) -> dict[str, Any]:
    """Valide deux manifestes et écrit des manifestes normalisés avec provenance."""
    if purpose not in PURPOSES:
        raise ValueError(f"Purpose invalide: {purpose}; attendu {', '.join(PURPOSES)}")
    train_path = Path(train_manifest).expanduser().resolve()
    val_path = Path(val_manifest).expanduser().resolve()
    root = Path(data_root).expanduser().resolve() if data_root is not None else None
    output = Path(output_dir).expanduser().resolve()

    # Toute la validation a lieu avant la première écriture.
    train_entries = _load_entries(train_path, root, purpose, allow_pseudo)
    val_entries = _load_entries(val_path, root, purpose, allow_pseudo)
    for input_path, output_name in ((train_path, "train.csv"), (val_path, "val.csv")):
        if (output / output_name).resolve() == input_path:
            raise ValueError(f"Le manifeste de sortie {output / output_name} écraserait son entrée {input_path}")

    _write_manifest(output / "train.csv", train_entries, root)
    _write_manifest(output / "val.csv", val_entries, root)
    result = {
        "purpose": purpose,
        "train_count": len(train_entries),
        "val_count": len(val_entries),
        "pseudo_count": sum(flag for _, flag in train_entries + val_entries),
        "train_manifest": str(output / "train.csv"),
        "val_manifest": str(output / "val.csv"),
    }
    (output / "validation.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return result


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--train-manifest", type=Path, required=True)
    parser.add_argument("--val-manifest", type=Path, required=True)
    parser.add_argument("--data-root", type=Path)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--purpose", choices=PURPOSES, default="ground_truth")
    parser.add_argument(
        "--allow-pseudo",
        action="store_true",
        help="Autorise explicitement les pseudo-labels uniquement avec --purpose pipeline-smoke",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        result = prepare_dataset(
            args.train_manifest,
            args.val_manifest,
            args.data_root,
            args.output_dir,
            purpose=args.purpose,
            allow_pseudo=args.allow_pseudo,
        )
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
