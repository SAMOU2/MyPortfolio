# Affinage local de Depth Anything V2 Small

`scripts/train_depth.py` est un outil **Python/PyTorch local**, indépendant de Vercel.
Il ne modifie pas Photo 3D et ne remplace pas le modèle ONNX existant. Il n'envoie
aucune photo à Arena ou à un autre service de génération 3D.

Le checkpoint par défaut est `depth-anything/Depth-Anything-V2-Small-hf`. Le modèle
doit être de type **relative** ; ce script ne prétend pas transformer une carte
relative en distance métrique. Le champ `labels` du modèle Hugging Face n'est pas
utilisé, car son `forward(labels=...)` n'implémente pas l'entraînement : la loss est
calculée externement dans le script.

## 1. Préparer l'environnement

Depuis la racine du dépôt, avec Python 3.10 ou 3.11 :

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements-depth.txt
```

Sous Windows, activer l'environnement avec `.venv\\Scripts\\activate` puis utiliser
`python` au lieu de `python3`. PyTorch CUDA est installé selon la plateforme et le
index de paquets choisi ; sur une machine sans GPU, les options `--device cpu` et
l'absence de `--fp16` suffisent. MPS est détecté sur Apple Silicon lorsque PyTorch
le prend en charge.

Le premier chargement du checkpoint peut télécharger des fichiers depuis Hugging
Face. Cette étape concerne le **modèle et ses poids**, pas l'envoi de vos photos.
Pour un travail entièrement hors ligne, télécharger le checkpoint et le processeur
au préalable, puis passer `--model /chemin/vers/le/dossier`.

## Pré-contrôle RGB-D et provenance

Avant un affinage, le [pré-contrôle RGB-D](rgbd-preflight.md) vérifie les couples
image/profondeur et distingue les vraies cartes `ground_truth` des pseudo-labels.
Il ne lance ni téléchargement ni entraînement. Les pseudo-labels ne sont acceptés
que pour un test `pipeline-smoke` avec `--allow-pseudo` explicite.

## 2. Préparer des cibles alignées

Il faut des images RGB et des cartes de profondeur **au même pixel et aux mêmes
dimensions**. Le script ne fabrique pas de ground truth à partir de la luminance :
une photo seule ne suffit pas pour affiner le modèle.

Formats de manifestes acceptés : CSV (avec en-tête) ou JSONL. Les colonnes
obligatoires sont `image` et `depth`; `mask` est facultatif.

```csv
image,depth,mask
images/photo_001.jpg,depth/photo_001.npy,masks/photo_001.png
images/photo_002.jpg,depth/photo_002.png,
```

```jsonl
{"image":"images/photo_001.jpg","depth":"depth/photo_001.npy","mask":"masks/photo_001.png"}
{"image":"images/photo_002.jpg","depth":"depth/photo_002.png"}
```

Les chemins relatifs sont résolus depuis `--data-root`, ou depuis le dossier du
manifeste s'il n'est pas fourni. Les cartes peuvent être des images mono-canal
(PNG 16 bits, TIFF, etc.) ou des tableaux `.npy` de forme `(H, W)`. Les valeurs
doivent être finies et strictement positives aux pixels valides ; les zéros, NaN et
infinis sont ignorés. Un masque binaire facultatif permet d'exclure des zones.

`--depth-convention inverse` (défaut) correspond à la convention du modèle ONNX
actuel : une valeur plus grande signifie un pixel plus proche. Avec
`--depth-convention distance`, les cibles sont des distances positives et le script
calcule `1 / distance` **après** le redimensionnement. Ne pas mélanger les deux
conventions dans un même manifeste.

Séparer les exemples de validation des exemples d'entraînement. Pour un premier
essai, `--max-samples 2` limite les deux manifestes, mais ce n'est pas une validation
scientifique du modèle.

## 3. Vérifier les manifestes

```bash
python scripts/train_depth.py \
  --train-manifest data/train.csv \
  --val-manifest data/val.csv \
  --data-root data \
  --check-data
```

Cette vérification rapide utilise seulement la bibliothèque standard : elle contrôle
les fichiers et le format des manifestes.

Pour vérifier aussi le décodage et l'alignement avant de lancer un calcul plus long,
ajoutez `--validate-data` (Pillow et NumPy sont nécessaires, PyTorch ne l'est pas) :

```bash
python scripts/train_depth.py \
  --train-manifest data/train.csv --val-manifest data/val.csv \
  --data-root data --validate-data
```

Cette passe contrôle les dimensions de chaque carte et masque, les canaux uniques,
et la présence d'au moins un pixel de profondeur fini et strictement positif après
application du masque. Les erreurs sont affichées avant l'entraînement.

## 4. Lancer un affinage

Exemple prudent sur CPU ou GPU local :

```bash
python scripts/train_depth.py \
  --train-manifest data/train.csv \
  --val-manifest data/val.csv \
  --data-root data \
  --output-dir runs/depth-small \
  --epochs 3 \
  --batch-size 1 \
  --image-size 518 \
  --device auto \
  --loss scale_invariant \
  --depth-convention inverse
```

Sur CUDA, ajouter `--fp16` pour le mixed precision. `--gradient-checkpointing`
réduit la mémoire GPU au prix d'un calcul plus lent. `--resume runs/depth-small/last.pt`
reprend un checkpoint. `--augment` ajoute un retournement horizontal synchronisé de
l'image, de la profondeur et du masque.

### Prétraitement et loss

Le script utilise **le processeur du checkpoint Hugging Face**, sans double
normalisation. Il conserve son filtre de rééchantillonnage et ses statistiques de
normalisation, impose `keep_aspect_ratio=True`, `ensure_multiple_of=14` et
désactive le letterbox. `--image-size` est la taille de référence du carré HF
(518 par défaut), pas le côté long de la photo. Par exemple, avec 518, une image
640×480 produit une entrée 686×518 ; ce n'est pas la convention du côté long de
`src/os/depth.js`.

Le CLI utilise `DepthBatchSampler` pour regrouper les exemples par dimensions
d'origine : chaque batch contient donc des tenseurs de même forme et aucun padding
n'est nécessaire, ce qui évite que le padding influence les opérations du modèle.
Le collate conserve un padding masqué pour un usage externe explicite ; avec un
batch de 1, aucune dimension n'est ajoutée.

Le modèle HF est appelé sans `labels`. La loss par défaut `scale_invariant` est la
loss SiLog masquée de référence avec `lambd=0.5` :

```text
diff_log = log(target) - log(prediction)
sqrt(mean(diff_log²) - 0.5 * mean(diff_log)²)
```

`--loss l1` propose une alternative sur des cartes normalisées avec la plage de la
cible de référence. Les pixels masqués ou non finis sont exclus des calculs.

Sorties dans `--output-dir` :

- `training_config.json` : paramètres, date et configuration du processeur ;
- `history.jsonl` : losses d'entraînement et de validation par époque ;
- `last.pt` et `best.pt` : checkpoints PyTorch complets pour reprise ;
- `best/` et `final/` : modèle et processeur au format Hugging Face.

## 5. Export ONNX et intégration éventuelle

L'export est opt-in et reste une **sortie FP32 non quantifiée, à taille fixe** :

```bash
python scripts/train_depth.py \
  --train-manifest data/train.csv --val-manifest data/val.csv \
  --output-dir runs/depth-small --export-onnx
```

Le fichier `runs/depth-small/final.onnx` attend `pixel_values` normalisé en
`float32`, avec une entrée fixe `1 × 3 × image_size × image_size`. L'exportateur
legacy du modèle HF fige les dimensions spatiales lors du tracing : le script ne
déclare donc pas d'axes dynamiques non validés. Il compare aussi la sortie PyTorch
à celle d'ONNX Runtime et signale toute divergence.

Cet artefact est utile pour vérifier l'export, mais **ce n'est pas un remplacement
drop-in** de `public/models/depth-vits-q8.onnx`, dont le graphe accepte des ratios
variables. Avant toute intégration, il faudra adapter et valider le prétraitement
et le graphe pour les photos réelles. Le bouton Photo 3D, `src/os/depth.js` et le
modèle quantifié actuel restent inchangés par ce script. Ne pas remplacer le modèle
sans validation de la qualité, du temps, de la mémoire mobile, de la provenance et
de la licence, puis mettre à jour `public/models/NOTICE.md`.

## Tests sans checkpoint

```bash
python -m unittest discover -s scripts -p 'test_train_depth.py' -v
```

Les tests utilisent de petites images et cartes synthétiques ainsi qu'un mini-modèle
Hugging Face construit localement. Ils ne téléchargent aucun poids et ne lancent pas
d'entraînement réel sur vos photos.
