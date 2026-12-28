# Pré-contrôle des données RGB-D fournies par les visiteurs

`scripts/prepare_rgbd.py` vérifie localement les couples image/profondeur avant
un éventuel affinage. Il ne télécharge aucun modèle et ne lance aucun
entraînement.

## Règle de provenance

- `ground_truth` : carte de profondeur mesurée ou annotée, alignée avec la photo.
- `pipeline-smoke` : test de pipeline ou auto-distillation avec pseudo-labels,
  explicitement autorisé par `--allow-pseudo`.

Les photos importées de la galerie ne fournissent généralement pas de carte de
profondeur. Les fichiers `*.pseudo.npy` ne doivent donc pas être utilisés pour
un affinage supervisé présenté comme ground truth.

## Vraies cartes RGB-D

```bash
.venv/bin/python scripts/prepare_rgbd.py \
  --train-manifest data/train.csv \
  --val-manifest data/val.csv \
  --data-root data \
  --output-dir runs/rgbd-preflight/ground-truth \
  --purpose ground_truth
```

Les manifestes CSV/JSONL utilisent les colonnes `image,depth,mask` (`mask`
facultatif). Les images et cartes doivent avoir les mêmes dimensions. Les
valeurs de profondeur doivent être finies et strictement positives aux pixels
valides.

## Test de pipeline avec pseudo-labels

```bash
.venv/bin/python scripts/prepare_rgbd.py \
  --train-manifest data/train-pseudo.csv \
  --val-manifest data/val-pseudo.csv \
  --data-root data \
  --output-dir runs/rgbd-preflight/smoke \
  --purpose pipeline-smoke \
  --allow-pseudo
```

Sans `--allow-pseudo`, ce second cas est refusé. Sans `--purpose
pipeline-smoke`, les pseudo-labels sont toujours refusés.

## Sorties

Le dossier de sortie contient `train.csv`, `val.csv` et `validation.json`.
Les manifestes normalisés ajoutent une colonne `provenance` avec les valeurs
`ground_truth` ou `pseudo`. La validation complète des dimensions et des
pixels a lieu avant la première écriture.

## Tests

```bash
.venv/bin/python -m unittest discover -s scripts -p 'test_prepare_rgbd.py' -v
```
