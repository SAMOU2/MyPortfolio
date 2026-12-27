import React, { useEffect, useRef, useState } from 'react';
import Icon from '../os/icons.jsx';
import { useOS } from '../os/os.jsx';
import { useLang } from '../os/i18n.js';
import {
  GRID_MAX,
  CPU_GRID,
  DEPTH,
  camera,
  heightField,
  meshFromField,
  objFromMesh,
  renderRelief,
  studioColor,
  syncBuffer,
  surfaceScale,
  isTouch,
  glslSurface,
  MATERIAL
} from '../os/photo3d.js';
import {
  estimateDepth,
  depthErrorMessage,
  browserBudget,
  progressGate,
  MODEL_BYTES,
  MODEL_HUMAN
} from '../os/depth.js';
import { humanMediaSize } from '../os/media.js';

/* Photo 3D : on importe une photo, sa lumière devient un relief. Quand une
   silhouette fiable est détectée — ou quand un masque PNG local est fourni —
   le sujet est découpé avec son dos et sa tranche ; sinon la photo entière
   reste le repli, sans trou ni panneau ajouté. On tourne autour de l'objet
   comme dans un vrai visionneur 3D (fond en dégradé, ombre douce, lumière de
   studio). « Télécharger » donne le vrai modèle OBJ, couleurs comprises.

   Le bouton « Profondeur IA » remplace la clarté par la distance réelle des
   objets, estimée sur l'appareil par un modèle de vision (src/os/depth.js) : le
   modèle est téléchargé une fois depuis ce site, l'image n'est jamais envoyée,
   et si l'estimation échoue on revient à la luminance en disant pourquoi.

   Le rendu passe d'abord par la carte graphique (WebGL) : un seul appel de
   dessin, donc aucune couture entre les facettes. Si le pilote refuse de
   dessiner — on le vérifie en relisant les pixels — la même scène est rendue
   en JavaScript (src/os/photo3d.js) : l'application montre toujours la photo. */
const TEX_MAX = 1024; // taille maximale de la texture
const CPU_MAX = 900; // largeur maximale du rendu logiciel (net, même sans carte graphique)
const START = { yaw: -0.18, pitch: -0.16, depth: DEPTH };
const CLEAR = [7, 11, 15]; // couleur d'effacement (le fond studio est dessiné par-dessus)
/* rotation automatique : un tourne-disque lent — on fait le tour de l'objet,
   dos plat et parois compris (le réglage « Rotation auto » l'arrête) */
const SPIN_GPU = 0.008; // radian par image (~13 s par tour)
const SPIN_CPU = 0.034; // le rendu logiciel tourne ~4 fois moins souvent
/* regroupement de l'avance du téléchargement, en millisecondes */
const AI_THROTTLE = 120;
/* libellés des états en cours (t() les traduit à l'affichage).
   Hors analyse, le bouton affiche explicitement « activée » ou « désactivée ». */
const AI_LABEL = {
  queue: 'Analyse…',
  model: 'Chargement du modèle',
  load: 'Préparation…',
  run: 'Estimation…'
};

/* ------------------------------ shaders -------------------------------- */
/* sources en ASCII pur : certains pilotes refusent les accents dans un shader */
/* uMode : 0 = l'objet, 1 = l'ombre douce, 2 = le fond du studio */
const VERT = [
  /* `highp` n'est pas un réglage de précision « pour le plaisir » : en GLSL ES 1.0,
     si le vertex shader ne déclare aucune précision (ce qui est LÉGAL — la valeur par
     défaut highp n'est garantie que pour le fragment shader), certains pilotes mobiles
     placent les positions en mediump. Or un mediump a 10 bits de mantisse : entre 1 et
     2, le pas vaut 1/64. Les coordonnées clip de l'objet sortent de cette plage dès
     qu'il remplit le cadre, donc les positions sont quantifiées → bandes verticales,
     arêtes en escalier, triangles qui semblent « déchirés » — exactement ce qu'un
     téléphone affiche et qu'un poste de travail ne montre JAMAIS (desktop = highp).
     Les pilotes acceptent highp en vertex partout (sinon la compilation échoue). */
  'precision highp float;',
  'attribute vec3 aPos;',
  'attribute vec2 aUV;',
  'attribute vec3 aNrm;',
  'attribute float aAO;',
  'attribute vec2 aMat;',
  'uniform mat4 uMVP;',
  'uniform mat3 uRot;',
  'uniform float uDepth;',
  'uniform float uMode;',
  'uniform float uYBot;',
  'varying vec2 vUV;',
  'varying float vAO;',
  'varying vec3 vNrm;',
  'varying vec2 vMat;',
  'void main() {',
  '  if (uMode > 1.5) {',
  '    gl_Position = vec4(aPos.xy, 0.0, 1.0);',
  '    vUV = aPos.xy * 0.5 + 0.5;',
  '    vAO = 1.0;',
  '    vNrm = vec3(0.0, 0.0, 1.0);',
  '    vMat = vec2(0.0);',
  '  } else if (uMode > 0.5) {',
  '    gl_Position = uMVP * vec4(aPos.x, uYBot, aPos.z, 1.0);',
  '    vUV = aUV;',
  '    vAO = 1.0;',
  '    vNrm = vec3(0.0, 0.0, 1.0);',
  '    vMat = vec2(0.0);',
  '  } else {',
  '    gl_Position = uMVP * vec4(aPos.x, aPos.y, aPos.z * uDepth, 1.0);',
  '    vUV = aUV;',
  '    vAO = aAO;',
  '    vNrm = uRot * aNrm;',
  '    vMat = aMat;',
  '  }',
  '}'
].join('\n');

const FRAG = [
  'precision mediump float;',
  'uniform sampler2D uTex;',
  'uniform float uMode;',
  'uniform vec3 uCut;',
  'varying vec2 vUV;',
  'varying float vAO;',
  'varying vec3 vNrm;',
  'varying vec2 vMat;',
  'void main() {',
  '  if (uMode > 1.5) {',
  '    float d = length(vUV - vec2(0.5)) / 0.62;',
  '    float t = clamp(d, 0.0, 1.0);',
  '    t = t * t * (3.0 - 2.0 * t);',
  '    gl_FragColor = vec4(mix(vec3(0.07843, 0.10980, 0.14118), vec3(0.02745, 0.03922, 0.05490), t), 1.0);',
  '  } else if (uMode > 0.5) {',
  '    float r = length(vUV - vec2(0.5)) * 2.0;',
  '    float t = clamp((r - 0.15) / 0.85, 0.0, 1.0);',
  '    t = t * t * (3.0 - 2.0 * t);',
  '    gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - t) * 0.45);',
  '  } else {',
  /* surface vue des deux cotes : la normale est retournee quand on regarde le
     verso, donc le dos du relief est eclaire comme la face — pas de panneau plat */
  '    vec3 n = normalize(vNrm);',
  '    if (!gl_FrontFacing) { n = -n; }',
  '    vec3 L1 = normalize(vec3(-0.5, 0.65, 0.8));',
  '    vec3 L2 = normalize(vec3(0.6, -0.25, 0.45));',
  '    vec3 V = vec3(0.0, 0.0, 1.0);',
  /* MATIÈRE : ce bloc est GÉNÉRÉ depuis MATERIAL (src/os/photo3d.js), la même
     table que le rendu logiciel. Deux copies de la formule finiraient par
     montrer deux objets différents selon le pilote graphique. */
  ...glslSurface(MATERIAL).split('\n'),
  '  }',
  '}'
].join('\n');

const buildProgram = (gl) => {
  const make = (type, source) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      return { shader: null, log: String(gl.getShaderInfoLog(sh) || 'shader refuse') };
    }
    return { shader: sh, log: '' };
  };
  const vs = make(gl.VERTEX_SHADER, VERT);
  if (!vs.shader) return { prog: null, log: vs.log };
  const fs = make(gl.FRAGMENT_SHADER, FRAG);
  if (!fs.shader) return { prog: null, log: fs.log };
  const prog = gl.createProgram();
  gl.attachShader(prog, vs.shader);
  gl.attachShader(prog, fs.shader);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    return { prog: null, log: String(gl.getProgramInfoLog(prog) || 'link') };
  }
  return { prog, log: '' };
};

export default function Photo3D({ win }) {
  const os = useOS();
  const { t } = useLang();
  const glCanvasRef = useRef(null);
  const cpuCanvasRef = useRef(null);
  const fileRef = useRef(null);
  const maskFileRef = useRef(null);
  const drag = useRef(null);
  const view = useRef({ yaw: START.yaw, pitch: START.pitch, depth: START.depth, spin: true, zoom: 1 });
  const phase = useRef(0); // rotation automatique (sans re-rendu React)
  const dirty = useRef(true);
  const cutoutRef = useRef(true);

  const [mesh, setMesh] = useState(null); // maillage fin (affichage + OBJ)
  const [cpuMesh, setCpuMesh] = useState(null); // maillage allégé (rendu logiciel)
  const [tex, setTex] = useState(null);
  const [name, setName] = useState('');
  const [src, setSrc] = useState('');
  const [maskName, setMaskName] = useState('');
  const [cutout, setCutout] = useState(true);
  const [yaw, setYaw] = useState(START.yaw);
  const [pitch, setPitch] = useState(START.pitch);
  const [depth, setDepth] = useState(START.depth);
  const [spin, setSpin] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [cpu, setCpu] = useState(false); // repli : rendu en JavaScript
  /* profondeur estimée localement (src/os/depth.js) : l'image est gardée pour
     pouvoir recalculer le maillage avec ou sans le modèle. Le réglage est
     mémorisé sur l'appareil et affiché par le bouton Photo 3D. */
  const ai = Boolean(os.prefs.aiDepth);
  const setAi = (enabled) => os.setPrefs({ aiDepth: Boolean(enabled) });
  const [aiState, setAiState] = useState('idle'); // idle | queue | model | load | run | ok | erreur
  const [aiPct, setAiPct] = useState(0); // téléchargement du modèle, en pourcentage réel
  const [aiBytes, setAiBytes] = useState(0); // ou, à défaut, les octets réellement reçus
  const [aiError, setAiError] = useState('');
  const rawRef = useRef(null); // ImageData de la photo importée
  const maskRef = useRef(null); // ImageData du masque PNG local, jamais envoyé
  /* L'avancement du téléchargement arrive par blocs : pour 27 Mo, le navigateur
     peut liviter plusieurs milliers de morceaux, donc appeler trois setState par
     morceau. Sur un téléphone, la page ne suit plus et l'affichage se déchire.
     Le CHANGEMENT d'état passe immédiatement (file → modèle → préparation →
     estimation) ; les chiffres, eux, sont regroupés au plus toutes les 120 ms. */
  const gpuHalted = useRef(false);
  const aiHold = useRef(null);
  /* vrai dès que le contexte WebGL est perdu : on reste sur le rendu logiciel,
     une carte qui a lâché une fois ne pardonne pas qu'on la relance */
  const cpuOnly = useRef(false);
  const aiDelay = useRef(0);
  const aiGate = useRef(null);
  if (!aiGate.current) aiGate.current = progressGate(AI_THROTTLE); /* une seule horloge pour la vie de la fenêtre */
  const colsRef = useRef(GRID_MAX);
  const depthRef = useRef(null); // carte { data, width, height } du modèle

  useEffect(() => {
    os.setWindowTitle(win.id, t('Photo 3D'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* l'état des réglages alimente la boucle de rendu sans la relancer */
  useEffect(() => {
    view.current = { yaw, pitch, depth, spin, zoom };
    dirty.current = true;
  }, [yaw, pitch, depth, spin, zoom]);

  /* ----------------------------- rendu WebGL ----------------------------- */
  useEffect(() => {
    if (cpu || cpuOnly.current) return undefined;
    const canvas = glCanvasRef.current;
    if (!canvas) return undefined;
    gpuHalted.current = false; /* cet effet démarre une boucle neuve */
    let gl = null;
    try {
      /* preserveDrawingBuffer : la fenêtre 3D ne redessine que quand l'image est
         sale (rotation, zoom, nouvelle photo). Sur GPU mobiles, le compositeur
         rejette le contenu du tampon après l'affichage : sans conservation, le
         canvas présente alors de la mémoire périmée — des traits et des bandes
         « arrachés » à l'écran, disparus dès qu'on tourne l'objet (un redraw
         efface tout). Le compositeur de bureau, lui, ne rejette jamais rien.
         powerPreference: le rendu logiciel reste le repli si la carte refuse. */
      gl = canvas.getContext('webgl', {
        antialias: true,
        alpha: false,
        depth: true,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      });
    } catch {
      gl = null;
    }
    if (!gl) {
      setCpu(true); // pas de carte graphique : on rendra en JavaScript
      return undefined;
    }

    /* Contexte WebGL perdu : c'est ce qui se passe sur un téléphone quand la
       mémoire se tend — le modèle de profondeur pèse 27 Mo et son arena de
       calcul davantage. Android Chrome reprend le contexte des pages sous
       pression ; sans écouteur, l'application continue de commander un contexte
       mort : le canevas rend des lignes arrachées, l'interface « bogue », et la
       console ne dit rien. On bascule alors sur le rendu logiciel, qui ne dépend
       pas du pilote graphique. */
    const onContextLost = (ev) => {
      ev.preventDefault(); /* sans preventDefault, aucun contexte restauré n'arrive */
      /* `raf` est déclaré plus bas dans la même fonction : y toucher ici tomberait
         dans la zone morte du `let` (ReferenceError). La coupure passe donc par un
         drapeau que la boucle lit elle-même — elle s'arrête au tour suivant, et
         `setCpu(true)` déclenche de toute façon le nettoyage de l'effet. */
      gpuHalted.current = true;
      cpuOnly.current = true; /* plus de reprise GPU : une carte lâchée ne pardonne pas */
      setCpu(true);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    const built = buildProgram(gl);
    if (!built.prog) {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      setCpu(true);
      return undefined;
    }
    const prog = built.prog;
    gl.useProgram(prog);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aUV = gl.getAttribLocation(prog, 'aUV');
    const aNrm = gl.getAttribLocation(prog, 'aNrm');
    const aAO = gl.getAttribLocation(prog, 'aAO');
    const aMat = gl.getAttribLocation(prog, 'aMat');
    const uMVP = gl.getUniformLocation(prog, 'uMVP');
    const uRot = gl.getUniformLocation(prog, 'uRot');
    const uDepth = gl.getUniformLocation(prog, 'uDepth');
    const uMode = gl.getUniformLocation(prog, 'uMode');
    const uYBot = gl.getUniformLocation(prog, 'uYBot');
    const uTex = gl.getUniformLocation(prog, 'uTex');
    const uCut = gl.getUniformLocation(prog, 'uCut');
    if (aPos < 0 || aUV < 0) {
      setCpu(true);
      return undefined;
    }

    const make = (data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };

    /* fond du studio : deux triangles en coordonnées écran */
    const bgBuf = make(
      new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0])
    );
    /* ombre douce : losange horizontal sous l'objet (y piloté par uYBot) */
    const shPos = make(
      new Float32Array([
        -0.95, 0, -0.45, 0.95, 0, -0.45, 0.95, 0, 0.45, -0.95, 0, -0.45, 0.95, 0, 0.45, -0.95, 0, 0.45
      ])
    );
    const shUV = make(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]));

    /* maillage : trois tampons de sommets et le tampon d'indices */
    let buffers = null;
    if (mesh) {
      /* dessiner plus de 65 535 sommets demande l'extension 32 bits ;
         sans elle, on passe au repli logiciel plutôt qu'à un écran vide */
      if (mesh.indices instanceof Uint32Array && !gl.getExtension('OES_element_index_uint')) {
        setCpu(true);
        return undefined;
      }
      const posBuf = make(mesh.vertices);
      const uvBuf = make(mesh.uvs);
      const nrmBuf = make(mesh.normals);
      const aoBuf = make(mesh.ao || new Float32Array(mesh.vcount).fill(1));
      const matBuf = make(mesh.mat || new Float32Array(mesh.vcount * 2));
      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      buffers = {
        posBuf,
        uvBuf,
        nrmBuf,
        aoBuf,
        matBuf,
        idxBuf,
        count: mesh.indices.length,
        type: mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT
      };
    }

    /* texture : la photo elle-même (≤ 1024 px) */
    let texture = null;
    if (tex) {
      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(uTex, 0);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(CLEAR[0] / 255, CLEAR[1] / 255, CLEAR[2] / 255, 1);

    const draw = () => {
      /* tampon réel, pas tampon demandé : un GPU mobile rogne la résolution, et
         un viewport trop grand laisse des bandes non peintes à l'écran */
      const { w, h } = syncBuffer(canvas, gl);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.enableVertexAttribArray(aPos);
      gl.enableVertexAttribArray(aUV);

      /* 1) le fond du studio : dégradé radial, sans profondeur */
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.BLEND);
      if (uMode) gl.uniform1f(uMode, 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, bgBuf);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      const v = view.current;
      const aspect = w / h;

      /* 2) l'ombre douce sous l'objet (l'objet sera dessiné par-dessus) */
      if (mesh) {
        const yBot = -(mesh.ratio / 2) * Math.cos(v.pitch) - 0.06;
        const ground = camera(aspect, 0, 0, mesh.ratio, v.zoom, mesh.thickness || 0, mesh.zoff || 0);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (uMode) gl.uniform1f(uMode, 1);
        gl.uniformMatrix4fv(uMVP, false, ground.mvp);
        if (uYBot) gl.uniform1f(uYBot, yBot);
        gl.bindBuffer(gl.ARRAY_BUFFER, shPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, shUV);
        gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }

      /* 3) l'objet : le relief de la photo, éclairé par le studio */
      if (!buffers || !mesh) return;
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      const { mvp, rot } = camera(
        aspect,
        v.yaw + phase.current,
        v.pitch,
        mesh.ratio,
        v.zoom,
        mesh.thickness || 0, /* un objet bombé occupe sa tranche quand on le tourne */
        mesh.zoff || 0 /* le dos descend sous z = 0 : la boîte doit l'inclure, sinon
                          l'objet est recadré plus serré que la référence logicielle */
      );
      if (uMode) gl.uniform1f(uMode, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.posBuf);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uvBuf);
      gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
      if (aNrm >= 0) {
        gl.enableVertexAttribArray(aNrm);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.nrmBuf);
        gl.vertexAttribPointer(aNrm, 3, gl.FLOAT, false, 0, 0);
      }
      if (aAO >= 0) {
        gl.enableVertexAttribArray(aAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.aoBuf);
        gl.vertexAttribPointer(aAO, 1, gl.FLOAT, false, 0, 0);
      }
      /* matière : deux poids par sommet (verso, tranche) + couleur de découpe */
      if (aMat >= 0) {
        gl.enableVertexAttribArray(aMat);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.matBuf);
        gl.vertexAttribPointer(aMat, 2, gl.FLOAT, false, 0, 0);
      }
      if (uCut) {
        const cc = mesh.cutColor || MATERIAL.backTint;
        gl.uniform3f(uCut, cc[0] / 255, cc[1] / 255, cc[2] / 255);
      }

      gl.uniformMatrix4fv(uMVP, false, mvp);
      if (uRot) {
        gl.uniformMatrix3fv(
          uRot,
          false,
          new Float32Array([rot[0], rot[1], rot[2], rot[4], rot[5], rot[6], rot[8], rot[9], rot[10]])
        );
      }
      gl.uniform1f(uDepth, v.depth);
      if (texture) gl.bindTexture(gl.TEXTURE_2D, texture);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.idxBuf);
      gl.drawElements(gl.TRIANGLES, buffers.count, buffers.type, 0);
    };

    /* vérification : si la carte graphique n'a rien écrit, on passe au
       rendu logiciel plutôt que de laisser un rectangle noir */
    let checked = false;
    const verify = () => {
      if (checked || !buffers) return;
      checked = true;
      const { w, h } = syncBuffer(canvas, gl);
      if (w < 16 || h < 16) return;
      try {
        const size = 48;
        const x0 = Math.max(0, Math.floor(w / 2) - size / 2);
        const y0 = Math.max(0, Math.floor(h / 2) - size / 2);
        const px = new Uint8Array(size * size * 4);
        gl.readPixels(x0, y0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let drawn = false;
        for (let i = 0; i < size * size; i += 1) {
          const gx = (i % size) + x0;
          const gy = Math.floor(i / size) + y0;
          /* ce que le fond DU STUDIO devrait produire à ce pixel (lecture
             par le bas, mais le dégradé est symétrique) */
          const bgc = studioColor((gx + 0.5) / w, (gy + 0.5) / h);
          const o = i * 4;
          const isBg =
            Math.abs(px[o] - bgc[0]) <= 6 &&
            Math.abs(px[o + 1] - bgc[1]) <= 6 &&
            Math.abs(px[o + 2] - bgc[2]) <= 6;
          const isClear =
            Math.abs(px[o] - CLEAR[0]) <= 6 &&
            Math.abs(px[o + 1] - CLEAR[1]) <= 6 &&
            Math.abs(px[o + 2] - CLEAR[2]) <= 6;
          if (!isBg && !isClear) {
            drawn = true;
            break;
          }
        }
        if (!drawn) setCpu(true);
      } catch {
        setCpu(true);
      }
    };

    const resize = () => {
      const cw = canvas.clientWidth || 640;
      const ch = canvas.clientHeight || 400;
      /* plafond en pixels de tampon : une tablette ou un téléphone qui demande
         plus que son GPU ne peut allouer rend des bandes arrachées à l'écran */
      const dpr = surfaceScale(cw, ch, window.devicePixelRatio, isTouch(window), 1.5);
      const w = Math.max(1, Math.round(cw * dpr));
      const h = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      dirty.current = true;
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    window.addEventListener('resize', resize);

    let raf = 0;
    let frames = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const v = view.current;
      if (gpuHalted.current) return; /* contexte perdu : rien à commander de plus */
      if (!v.spin && !dirty.current) return; // rien ne bouge : aucun calcul
      /* le contexte peut être repris à tout moment (rotation d'écran, pression
         mémoire, onglet en arrière-plan) : insister coûte cher et ne dessine rien */
      if (gl.isContextLost && gl.isContextLost()) {
        gpuHalted.current = true;
        cpuOnly.current = true;
        setCpu(true);
        return;
      }
      dirty.current = false;
      if (v.spin) phase.current += SPIN_GPU;
      draw();
      frames += 1;
      if (frames === 2) verify();
    };
    dirty.current = true;
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      if (buffers) {
        gl.deleteBuffer(buffers.posBuf);
        gl.deleteBuffer(buffers.uvBuf);
        gl.deleteBuffer(buffers.nrmBuf);
        gl.deleteBuffer(buffers.aoBuf);
        gl.deleteBuffer(buffers.matBuf);
        gl.deleteBuffer(buffers.idxBuf);
      }
      gl.deleteBuffer(bgBuf);
      gl.deleteBuffer(shPos);
      gl.deleteBuffer(shUV);
      if (texture) gl.deleteTexture(texture);
      gl.deleteProgram(prog);
    };
  }, [mesh, tex, cpu]);

  /* ---------------------- rendu logiciel (repli) ------------------------- */
  useEffect(() => {
    if (!cpu) return undefined;
    const canvas = cpuCanvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const photo = tex && tex.getContext ? tex.getContext('2d') : null;
    let pixels = null;
    if (photo && tex.width && tex.height) {
      try {
        pixels = photo.getImageData(0, 0, tex.width, tex.height);
      } catch {
        pixels = null;
      }
    }

    const off = document.createElement('canvas');
    const octx = off.getContext('2d');
    /* les tampons du rendu logiciel vivent autant que cette fenêtre : sans eux,
       chaque image rejetterait ~5 Mo et le téléphone décroche */
    const scratch = {};

    const resize = () => {
      const cw = canvas.clientWidth || 640;
      const ch = canvas.clientHeight || 400;
      const dpr = surfaceScale(cw, ch, window.devicePixelRatio, isTouch(window), 1.25);
      const w = Math.max(1, Math.round(cw * dpr));
      const h = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      dirty.current = true;
    };
    resize();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    window.addEventListener('resize', resize);

    const draw = () => {
      const v = view.current;
      const aspect = (canvas.clientWidth || 640) / (canvas.clientHeight || 400);
      const w = Math.max(80, Math.min(CPU_MAX, Math.round(canvas.clientWidth || CPU_MAX)));
      const h = Math.max(60, Math.round(w / aspect));
      if (off.width !== w || off.height !== h) {
        off.width = w; /* assigner la même taille vide déjà le canevas : on ne le fait que si ça change */
        off.height = h;
      }
      const data = renderRelief(cpuMesh, pixels, w, h, {
        yaw: v.yaw + phase.current,
        pitch: v.pitch,
        depth: v.depth,
        zoom: v.zoom,
        scratch
      });
      if (!octx || !octx.putImageData) return;
      let image = null;
      if (typeof ImageData === 'function') {
        try {
          image = new ImageData(data, w, h);
        } catch {
          image = null;
        }
      }
      if (!image && octx.createImageData) {
        image = octx.createImageData(w, h);
        if (image && image.data) image.data.set(data);
      }
      if (!image || !image.data) return; // navigateur sans manipulation d'images
      octx.putImageData(image, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, 0, 0, w, h, 0, 0, canvas.width, canvas.height);
    };

    let raf = 0;
    let last = 0;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const v = view.current;
      if (!v.spin && !dirty.current) return;
      if (now - last < 50) return; // le rendu logiciel est plus lent : ~20 im/s
      last = now;
      dirty.current = false;
      if (v.spin) phase.current += SPIN_CPU;
      draw();
    };
    dirty.current = true;
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [cpu, cpuMesh, tex]);

  /* --------------------------- maillage et IA ---------------------------- */
  /* le même pipeline, avec ou sans la carte de profondeur : une seule source de
     vérité pour le maillage affiché et téléchargé */
  const rebuild = (map = depthRef.current) => {
    const data = rawRef.current;
    if (!data) return;
    const cols = colsRef.current;
    /* false désactive aussi la détection automatique : le bouton « Photo
       entière » doit réellement redonner la plaque complète, pas seulement
       masquer le résultat de la découpe. */
    const activeMask = cutoutRef.current ? maskRef.current : false;
    const fineField = heightField(data, cols, GRID_MAX * GRID_MAX, map, activeMask);
    const fineMesh = meshFromField(fineField, DEPTH, { cutout: cutoutRef.current });
    setMesh(fineMesh);
    /* maillage allégé pour le rendu logiciel : l'objet est désormais un volume
       fermé (face + dos + tranche), soit deux fois plus de sommets que la surface
       seule. 96² cellules gardent l'image sous la seconde : mesuré 35 ms en
       médiane et 52 ms au pire, contre 54 / 80 ms à 128. La carte graphique,
       elle, garde toute la finesse (GRID_MAX). Le même masque et le même repli
       sont appliqués aux deux maillages, afin que l'OBJ corresponde à l'image. */
    const cpuField = heightField(data, Math.min(CPU_GRID, cols), CPU_GRID * CPU_GRID, map, activeMask);
    setCpuMesh(meshFromField(cpuField, DEPTH, { cutout: cutoutRef.current }));
    return { field: fineField, mesh: fineMesh };
  };

  const toggleCutout = () => {
    const next = !cutoutRef.current;
    cutoutRef.current = next;
    setCutout(next);
    rebuild();
  };

  const aiRunning = aiState === 'queue' || aiState === 'model' || aiState === 'load' || aiState === 'run';
  const aiButtonLabel =
    aiState === 'erreur'
      ? 'Profondeur IA indisponible'
      : aiRunning
        ? AI_LABEL[aiState] || 'Analyse…'
        : ai
          ? 'Profondeur IA activée'
          : 'Profondeur IA désactivée';

  /* avance : le changement d'état passe tout de suite, les chiffres sont limités
     à un par 120 ms (le premier morceau s'affiche immédiatement, le dernier est
     toujours rendu — sinon la barre resterait à 99 %) */
  const onProgress = (p) => {
    const st = p.state === 'done' ? 'ok' : p.state;
    setAiState((prev) => (prev === st ? prev : st)); /* même valeur : aucun re-render */
    const gate = aiGate.current;
    const paint = (q) => {
      gate.mark();
      setAiPct(q.pct || 0);
      setAiBytes(q.bytes || 0);
    };
    if (st !== 'model') {
      if (aiDelay.current) {
        clearTimeout(aiDelay.current);
        aiDelay.current = 0;
      }
      paint(p);
      return;
    }
    if (gate.allow()) {
      paint(p);
      return;
    }
    /* la valeur est mise de côté, jamais jetée : sinon la barre resterait
       bloquée sous 100 % tant qu'aucun morceau n'arrive plus */
    aiHold.current = p;
    if (!aiDelay.current) {
      aiDelay.current = setTimeout(() => {
        aiDelay.current = 0;
        const q = aiHold.current;
        aiHold.current = null;
        if (q) paint(q);
      }, gate.wait());
    }
  };

  useEffect(
    () => () => {
      if (aiDelay.current) clearTimeout(aiDelay.current);
    },
    []
  );

  /* l'image est analysée ici, par le modèle téléchargé depuis notre site :
     aucun envoi, aucune photo sur un serveur */
  const runAi = async () => {
    const data = rawRef.current;
    if (!data) return;
    setAiState('queue');
    setAiError('');
    try {
      const map = await estimateDepth(data, onProgress);
      depthRef.current = map;
      rebuild(map);
      setAiState('ok');
      os.toast(t('Profondeur estimée'), t('Le relief suit la distance réelle des objets.'), 'check');
    } catch (err) {
      setAi(false);
      setAiState('erreur');
      const why = depthErrorMessage(err);
      setAiError(why);
      os.toast(
        t('Profondeur IA indisponible'),
        `${t(why)} ${t('Le relief suit de nouveau la clarté de la photo.')}`,
        'warning'
      );
    }
  };

  const toggleAi = () => {
    if (aiRunning) return;
    const enabled = !ai;
    setAi(enabled);
    setAiState('idle');
    /* Le réglage reste modifiable avant l'import : le bouton Photo 3D montre
       son état et l'analyse démarre à l'import. */
    if (!rawRef.current) {
      os.toast(
        t(enabled ? 'Profondeur IA activée' : 'Profondeur IA désactivée'),
        enabled
          ? t('Importez une photo pour lancer l’analyse.')
          : t('Le réglage est enregistré sur cet appareil.'),
        enabled ? 'check' : 'info'
      );
    }
  };

  /* Une autre fenêtre ou la réinitialisation des réglages peut changer la
     préférence : le relief suit le réglage mémorisé. */
  useEffect(() => {
    if (!rawRef.current) return;
    if (!ai) {
      rebuild(null); /* retour à la luminance : instantané, rien à recalculer */
      return;
    }
    if (depthRef.current) {
      rebuild(depthRef.current);
      setAiState('ok');
    } else {
      runAi();
    }
  }, [ai]);

  /* ------------------------------ import ------------------------------- */
  const importPhoto = (file) => {
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      os.toast(t('Import impossible'), t('Choisissez une image (PNG, JPEG, WebP).'), 'warning');
      return;
    }
    setBusy(true);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      /* image trop petite ou illisible (SVG sans taille…) : pas de 3D bidon */
      if (img.width < 4 || img.height < 4) {
        URL.revokeObjectURL(url);
        setBusy(false);
        os.toast(t('Import impossible'), t('Cette image ne peut pas être lue.'), 'warning');
        return;
      }
      /* la photo est réduite à 1024 px : assez net à l'écran, et légère */
      const k = Math.min(1, TEX_MAX / Math.max(img.width, img.height));
      const cw = Math.max(2, Math.round(img.width * k));
      const ch = Math.max(2, Math.round(img.height * k));
      const texCanvas = document.createElement('canvas');
      texCanvas.width = cw;
      texCanvas.height = ch;
      const tctx = texCanvas.getContext('2d');
      tctx.imageSmoothingQuality = 'high';
      tctx.drawImage(img, 0, 0, cw, ch);

      /* le relief se calcule sur cette même image, aucun envoi au serveur */
      const data = tctx.getImageData(0, 0, cw, ch);
      /* Un masque d'une autre photo ne doit jamais être réutilisé avec cette
         nouvelle image. */
      maskRef.current = null;
      setMaskName('');
      /* grille fine : la silhouette ne marche pas en escalier */
      rawRef.current = data;
      /* grille fine sur carte graphique, allégée sur appareil serré : 256 donne
         ~147 000 triangles, et c'est exactement ce qui fait reprendre le contexte
         WebGL par le navigateur quand la mémoire manque (écran déchiré) */
      const gridCap = Math.min(GRID_MAX, Math.max(96, browserBudget().grid));
      colsRef.current = Math.min(gridCap, Math.max(64, Math.round(cw / 4)));
      depthRef.current = null; /* photo nouvelle = profondeur à recalculer */
      rebuild();
      setTex(texCanvas);
      try {
        setSrc(texCanvas.toDataURL('image/jpeg', 0.82));
      } catch {
        setSrc('');
      }
      setName(file.name);
      URL.revokeObjectURL(url);
      setBusy(false);
      os.toast(t('Photo convertie en 3D'), t('Faites glisser pour tourner le relief.'), 'check');
      /* le réglage « Profondeur IA » est resté activé : on l'applique à cette photo */
      if (ai) runAi();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setBusy(false);
      os.toast(t('Import impossible'), t('Cette image ne peut pas être lue.'), 'warning');
    };
    img.src = url;
  };

  /* ---------------------------- masque PNG ------------------------------ */
  const importMask = (file) => {
    if (!file) return;
    const source = rawRef.current;
    if (!source) {
      os.toast(t('Masque PNG'), t('Importez d’abord une photo.'), 'warning');
      return;
    }
    if (!/^image\/png$/i.test(file.type) && !/\.png$/i.test(file.name || '')) {
      os.toast(t('Import impossible'), t('Choisissez un masque PNG.'), 'warning');
      return;
    }
    setBusy(true);
    const url = URL.createObjectURL(file);
    const img = new Image();
    const finish = (message, kind = 'warning') => {
      URL.revokeObjectURL(url);
      setBusy(false);
      os.toast(t('Masque PNG'), t(message), kind);
    };
    img.onload = () => {
      /* Si une nouvelle photo a été importée pendant la lecture, on ne lui
         applique pas l'ancien masque. */
      if (rawRef.current !== source) {
        finish('La photo a changé ; choisissez à nouveau le masque.');
        return;
      }
      const photoAspect = source.width / Math.max(1, source.height);
      const maskAspect = img.width / Math.max(1, img.height);
      if (img.width < 1 || img.height < 1 || Math.abs(maskAspect / photoAspect - 1) > 0.03) {
        finish('Le masque doit avoir les mêmes proportions que la photo.');
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = source.width;
      canvas.height = source.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        finish('Cette image ne peut pas être lue.');
        return;
      }
      try {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        maskRef.current = { data, width: data.width, height: data.height };
        setMaskName(file.name || 'masque.png');
        cutoutRef.current = true;
        setCutout(true);
        const result = rebuild(depthRef.current);
        const valid = result?.field?.maskSource === 'png' && !result.field.maskRejected;
        finish(
          valid
            ? 'Masque PNG appliqué : blanc ou opaque = sujet.'
            : 'Masque PNG invalide ou vide — photo entière conservée.',
          valid ? 'check' : 'warning'
        );
      } catch {
        maskRef.current = null;
        setMaskName('');
        rebuild(depthRef.current);
        finish('Cette image ne peut pas être lue.');
      }
    };
    img.onerror = () => finish('Cette image ne peut pas être lue.');
    img.src = url;
  };

  /* ---------------------------- téléchargement -------------------------- */
  const download = () => {
    if (!mesh) {
      os.toast(t('Rien à télécharger'), t('Importez d’abord une photo.'), 'warning');
      return;
    }
    /* le fichier reprend le relief réglé à l'écran */
    const obj = objFromMesh(mesh, { depth });
    const blob = new Blob([obj], { type: 'model/obj' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (name.replace(/\.[^.]+$/, '') || 'photo') + '-3d.obj';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    os.toast(
      t('Modèle 3D téléchargé'),
      t('{n} sommets, {f} facettes — fichier OBJ avec les couleurs.', {
        n: mesh.vcount,
        f: mesh.indices.length / 3
      }),
      'download'
    );
  };

  /* -------------------------------- zoom -------------------------------- */
  /* la molette zoome directement sur la photo : aucun bouton à chercher */
  const stageRef = useRef(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const step = Math.exp(-e.deltaY * 0.0016);
      setZoom((z) => Math.max(0.45, Math.min(2.8, z * step)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  /* ------------------------------ rotation ------------------------------ */
  const onDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY, yaw: view.current.yaw, pitch: view.current.pitch };
    if (spin) {
      /* on fige la rotation en cours : la vue ne saute pas */
      setYaw(view.current.yaw + phase.current);
      phase.current = 0;
      setSpin(false);
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current) return;
    setYaw(drag.current.yaw + (e.clientX - drag.current.x) * 0.008);
    setPitch(Math.max(-1.1, Math.min(1.1, drag.current.pitch + (e.clientY - drag.current.y) * 0.006)));
  };
  const onUp = () => {
    drag.current = null;
  };

  return (
    <div className="p3d">
      <div className="p3d-stage" ref={stageRef}>
        <canvas
          ref={glCanvasRef}
          className={'p3d-canvas' + (cpu ? ' off' : '')}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          aria-label={t('Aperçu 3D de la photo')}
          role="img"
        />
        <canvas
          ref={cpuCanvasRef}
          className={'p3d-canvas p3d-cpu' + (cpu ? '' : ' off')}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          aria-label={t('Aperçu 3D de la photo')}
          role="img"
        />
        {!mesh && (
          <div className="p3d-empty">
            <Icon name="box" />
            <p>{t('Importez une photo : sa lumière devient du relief, en 3D.')}</p>
          </div>
        )}
      </div>

      <div className="p3d-bar">
        {src && (
          <span className="p3d-src-wrap" title={t('Photo d’origine')}>
            <img className="p3d-src" src={src} alt={t('Photo d’origine')} />
            <span className="p3d-arrow" aria-hidden="true">
              →
            </span>
          </span>
        )}
        <label className="btn btn-sm btn-primary">
          <Icon name="upload" /> {busy ? t('Conversion…') : t('Importer une photo')}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = (e.target.files || [])[0];
              e.target.value = '';
              importPhoto(file);
            }}
          />
        </label>

        <button
          className={'btn btn-sm btn-ghost p3d-cutout' + (cutout ? ' on' : '')}
          onClick={toggleCutout}
          disabled={!mesh}
          aria-pressed={cutout}
          title={t('Découper le sujet quand un masque fiable existe, ou conserver la photo entière.')}
        >
          <Icon name={cutout ? 'box' : 'image'} /> {cutout ? t('Découper le sujet') : t('Photo entière')}
        </button>

        <label
          className="btn btn-sm btn-ghost p3d-mask"
          title={t('Masque PNG local : blanc ou opaque = sujet, noir ou transparent = fond.')}
        >
          <Icon name="image" /> {t('Masque PNG')}
          <input
            ref={maskFileRef}
            type="file"
            accept="image/png,.png"
            hidden
            onChange={(e) => {
              const file = (e.target.files || [])[0];
              e.target.value = '';
              importMask(file);
            }}
          />
        </label>

        <button
          className={
            'btn btn-sm btn-ghost p3d-ai' +
            (ai ? ' on' : ' off') +
            (aiState === 'erreur' ? ' error' : '')
          }
          onClick={toggleAi}
          disabled={aiRunning}
          aria-pressed={ai}
          title={
            aiError
              ? t(aiError)
              : t('Distance réelle des objets, estimée sur votre ordinateur — rien n’est envoyé')
          }
        >
          <Icon name={aiState === 'erreur' ? 'warning' : ai ? 'check' : 'bot'} /> {t(aiButtonLabel)}
          {aiState === 'model'
            ? aiPct
              ? ` ${aiPct} %`
              : aiBytes
                ? ` ${humanMediaSize(aiBytes)}`
                : '…'
            : ''}
        </button>

        <label className="p3d-depth" title={t('Profondeur du relief')}>
          <span className="p3d-depth-name">{t('Relief')}</span>
          <input
            type="range"
            min="0.02"
            max="0.35"
            step="0.005"
            value={depth}
            style={{ '--val': Math.round(((depth - 0.02) / 0.33) * 100) }}
            onChange={(e) => setDepth(Number(e.target.value))}
            aria-label={t('Profondeur du relief')}
          />
          <span className="p3d-depth-val">{Math.round(((depth - 0.02) / 0.33) * 100)} %</span>
        </label>

        <button
          className={'btn btn-sm btn-ghost' + (spin ? ' on' : '')}
          onClick={() => setSpin((s) => !s)}
          title={t('Rotation automatique')}
        >
          <Icon name="refresh" /> {spin ? t('Rotation auto') : t('Rotation arrêtée')}
        </button>

        <button
          className="btn btn-sm btn-ghost"
          onClick={() => {
            phase.current = 0;
            setYaw(START.yaw);
            setPitch(START.pitch);
            setDepth(START.depth);
            setZoom(1);
          }}
        >
          <Icon name="back" /> {t('Vue de départ')}
        </button>

        <button className="btn btn-sm btn-primary p3d-dl" onClick={download}>
          <Icon name="download" /> {t('Télécharger la 3D')}
        </button>
      </div>

      <p className="p3d-note">
        {mesh
          ? t('{n} sommets · {f} facettes · glissez pour tourner, molette pour zoomer.', {
              n: mesh.vcount,
              f: mesh.indices.length / 3
            })
          : t('La photo reste sur votre appareil : rien n’est envoyé au serveur.')}
        {mesh && (
          <span className="p3d-mode">
            {' '}
            {t(mesh.cutout ? 'Sujet découpé' : 'Photo entière')}
            {maskName ? ` · ${maskName}` : ''}
          </span>
        )}
        {mesh &&
          (ai && depthRef.current
            ? ' ' + t('Le relief suit la distance réelle, estimée par le modèle sur votre appareil.')
            : ' ' +
              t('Le relief suit les lumières : les zones claires ressortent, les sombres s’enfoncent.'))}
      </p>
    </div>
  );
}
