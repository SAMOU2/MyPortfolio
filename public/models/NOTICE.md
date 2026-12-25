# Modèle de profondeur — attribution

## `depth-vits-q8.onnx`

- **Architecture** : Depth Anything V2, Small (encodeur ViT-S / DINOv2, décodeur DPT),
  de Yang et al., « Depth Anything V2 », NeurIPS 2024.
- **Dépôt** : https://github.com/DepthAnything/Depth-Anything-V2
- **Licence** : Apache License 2.0 (seul le point de contrôle **Small** est en Apache-2.0 ;
  Base/Large/Giant sont en CC-BY-NC et ne sont pas utilisés ici).
- **Fichier** : export ONNX publié sur https://huggingface.co/onnx-community/depth-anything-v2-small
  (fichier `onnx/model_quantized.onnx`, version int8 quantifiée, 27 258 801 octets),
  redistribué sans modification.
  **SHA-256** : `fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d`
- **Interface** : entrée `pixel_values` `[1, 3, H, W]` (H et W multiples de 14,
  normalisation ImageNet moyenne/écart-type) ; sortie `predicted_depth` `[1, H, W]`,
  profondeur relative inverse (plus grand = plus proche).

Le modèle est exécuté **localement dans le navigateur** (onnxruntime-web, wasm) :
l'image ne quitte jamais l'appareil.
