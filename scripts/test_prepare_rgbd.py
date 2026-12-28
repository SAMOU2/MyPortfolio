"""Tests synthétiques du pré-contrôle RGB-D, sans modèle ni donnée externe."""
from __future__ import annotations

import csv
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import prepare_rgbd


class PrepareRGBDTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        (self.root / "images").mkdir()
        (self.root / "depth").mkdir()

    def tearDown(self) -> None:
        self.temporary.cleanup()

    def _pair(self, split: str, *, pseudo: bool = False, bad_shape: bool = False) -> None:
        image = self.root / "images" / f"{split}.jpg"
        depth_name = f"{split}.pseudo.npy" if pseudo else f"{split}.npy"
        depth = self.root / "depth" / depth_name
        pixels = np.full((8, 12, 3), 127, dtype=np.uint8)
        Image.fromarray(pixels).save(image)
        values = np.linspace(1, 5, 8 * 12, dtype=np.float32).reshape(8, 12)
        if bad_shape:
            values = np.ones((2, 2), dtype=np.float32)
        np.save(depth, values)
        manifest = self.root / f"{split}.csv"
        with manifest.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=["image", "depth"])
            writer.writeheader()
            writer.writerow({"image": f"images/{split}.jpg", "depth": f"depth/{depth_name}"})

    def _manifests(self, *, pseudo: bool = False, bad_shape: bool = False) -> tuple[Path, Path]:
        self._pair("train", pseudo=pseudo, bad_shape=bad_shape)
        self._pair("val", pseudo=pseudo, bad_shape=bad_shape)
        return self.root / "train.csv", self.root / "val.csv"

    def test_ground_truth_is_validated_and_written_with_provenance(self) -> None:
        train, val = self._manifests()
        output = self.root / "prepared"
        result = prepare_rgbd.prepare_dataset(train, val, self.root, output)
        self.assertEqual(result["train_count"], 1)
        self.assertEqual(result["val_count"], 1)
        self.assertEqual(result["pseudo_count"], 0)
        with (output / "train.csv").open(newline="", encoding="utf-8") as handle:
            row = next(csv.DictReader(handle))
        self.assertEqual(row["provenance"], "ground_truth")
        self.assertTrue((output / "validation.json").is_file())

    def test_pseudo_labels_are_rejected_for_ground_truth(self) -> None:
        train, val = self._manifests(pseudo=True)
        with self.assertRaisesRegex(ValueError, "interdits.*ground_truth"):
            prepare_rgbd.prepare_dataset(train, val, self.root, self.root / "out")

    def test_pseudo_labels_require_explicit_smoke_opt_in(self) -> None:
        train, val = self._manifests(pseudo=True)
        with self.assertRaisesRegex(ValueError, "allow-pseudo"):
            prepare_rgbd.prepare_dataset(
                train, val, self.root, self.root / "out", purpose="pipeline-smoke"
            )
        result = prepare_rgbd.prepare_dataset(
            train,
            val,
            self.root,
            self.root / "smoke",
            purpose="pipeline-smoke",
            allow_pseudo=True,
        )
        self.assertEqual(result["pseudo_count"], 2)
        with (self.root / "smoke" / "train.csv").open(newline="", encoding="utf-8") as handle:
            row = next(csv.DictReader(handle))
        self.assertEqual(row["provenance"], "pseudo")

    def test_misaligned_depth_is_rejected_before_output(self) -> None:
        train, val = self._manifests(bad_shape=True)
        with self.assertRaisesRegex(ValueError, "dimensions différentes"):
            prepare_rgbd.prepare_dataset(train, val, self.root, self.root / "out")
        self.assertFalse((self.root / "out" / "train.csv").exists())


if __name__ == "__main__":
    unittest.main()
