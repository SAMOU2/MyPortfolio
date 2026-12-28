# Modèle de profondeur — attribution

## `depth-vits-q8.onnx`

- **Architecture** : Depth Anything V2, Small (encodeur ViT-S / DINOv2, décodeur DPT),
  de Yang et al., « Depth Anything V2 », NeurIPS 2024.
- **Implémentation de référence** : https://github.com/DepthAnything/Depth-Anything-V2
- **Licence** : Apache License 2.0 (le point de contrôle **Small** est distribué sous
  Apache-2.0 ; Base/Large/Giant ne sont pas utilisés ici).
- **Checkpoint converti** : `depth_anything_v2_vits.pth`, 99 218 434 octets,
  SHA-256 `715fade13be8f229f8a70cc02066f656f2423a59effd0579197bbf57860e1378`.
  Checkpoint fourni via https://github.com/SAMOU2/Depth-Anything-V2-Small,
  release `v1.0.0`.
- **Conversion locale** : export ONNX opset 18 depuis l’implémentation officielle,
  puis quantification dynamique int8 des opérations `MatMul` et `Conv` avec poids
  par canal. Les dimensions spatiales sont dynamiques, par multiples de 14 pixels ;
  le batch est fixé à 1, comme dans l’application.
- **Fichier** : 27 764 667 octets (26,5 Mio).
  **SHA-256** : `76807aaccb6400c201be7d28cc96aedd6824f8b51bf21bafe8f77559d9c569ff`.
- **Interface** : entrée `pixel_values` `[1, 3, H, W]` (H et W multiples de 14,
  normalisation ImageNet moyenne/écart-type) ; sortie `predicted_depth` `[1, H, W]`,
  profondeur relative inverse (plus grand = plus proche).

La conversion FP32 a été comparée au checkpoint PyTorch sur des formats carrés et
rectangulaires. Le fichier quantifié a ensuite été exécuté avec ONNX Runtime et
`onnxruntime-web/wasm` sur plusieurs formats, photos comprises ; la quantification
int8 introduit naturellement une erreur d’arrondi.

Le modèle est exécuté **localement dans le navigateur** (onnxruntime-web, wasm) :
l'image ne quitte jamais l'appareil.
