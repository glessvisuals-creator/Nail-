import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Columns2, MoveHorizontal, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import {
  AmbianceMode,
  FingerId,
  NailDesignConfig,
  NailFinish,
  NailShape,
  PerNailConfigs,
  SkinToneId,
} from '../types/naile';
import {
  AMBIANCE_OPTIONS,
  FINGER_META,
  SKIN_TONE_OPTIONS,
  resolveColorHex,
} from '../data/naileData';
import {
  FingerNailAnchor,
  LENGTH_FREE_EDGE,
  LoftSlice,
  ShapeWeights,
  createCapsuleFingerGeometry,
  createLoftedLimbGeometry,
  createParametricNailGeometry,
  evaluateNailSurfaceOnFinger,
  updateParametricNailGeometry,
} from './three/nailGeometry';
import {
  NailTextureBundle,
  createNailTextureBundle,
  createTravertineTexture,
} from './three/nailTextures';
import { playCrystalClick } from '../utils/crystalSound';

interface HandStage3DProps {
  perNailConfigs: PerNailConfigs;
  selectedFinger: FingerId | 'all';
  onSelectFinger?: (finger: FingerId | 'all') => void;
  ambiance?: AmbianceMode;
  onChangeAmbiance?: (mode: AmbianceMode) => void;
  skinTone?: SkinToneId;
  onChangeSkinTone?: (tone: SkinToneId) => void;
  showCompareToggle?: boolean;
  cinematicCloseup?: boolean;
  scrollProgress?: number;
  compact?: boolean;
  className?: string;
}

interface NailShaderUniforms {
  uEffectTime: { value: number };
  uEffectMode: { value: number };
  uCrossfade: { value: number };
  uPrevMap: { value: THREE.Texture };
  uAmbReflectColor: { value: THREE.Color };
}

interface FingerRig {
  id: FingerId;
  group: THREE.Group;
  fingerMesh: THREE.Mesh;
  nailMesh: THREE.Mesh;
  bareNailMesh: THREE.Mesh;
  nailMaterial: THREE.MeshPhysicalMaterial;
  shaderUniforms: NailShaderUniforms;
  crystalGroup: THREE.Group;
  reliefGroup: THREE.Group;
  anchor: FingerNailAnchor;
  currentWeights: ShapeWeights;
  targetWeights: ShapeWeights;
  currentFreeEdge: number;
  targetFreeEdge: number;
  lastTextureKey: string;
  textureBundle: NailTextureBundle | null;
  prevColorMap: THREE.Texture | null;
}

const FINGER_IDS: FingerId[] = ['thumb', 'index', 'middle', 'ring', 'little'];
const ALL_SHAPES: NailShape[] = ['almond', 'oval', 'square', 'coffin', 'stiletto'];

function makeWeights(shape: NailShape): ShapeWeights {
  return {
    almond: shape === 'almond' ? 1 : 0,
    oval: shape === 'oval' ? 1 : 0,
    square: shape === 'square' ? 1 : 0,
    coffin: shape === 'coffin' ? 1 : 0,
    stiletto: shape === 'stiletto' ? 1 : 0,
  };
}

function getEffectModeValue(finish: NailFinish): number {
  if (finish === 'glitter') return 1.0;
  if (finish === 'liquid') return 2.0;
  if (finish === 'holographic-chrome') return 3.0;
  return 0.0;
}

function createSculptedPalmGeometry(): THREE.BufferGeometry {
  const slices: LoftSlice[] = [
    { x: 0.02, y: -1.52, z: -0.02, rx: 0.36, rz: 0.25 },
    { x: 0.02, y: -1.26, z: -0.01, rx: 0.38, rz: 0.27 },
    { x: 0.01, y: -0.98, z: 0.0, rx: 0.44, rz: 0.28 },
    { x: -0.01, y: -0.70, z: 0.02, rx: 0.56, rz: 0.30 },
    { x: -0.02, y: -0.44, z: 0.03, rx: 0.67, rz: 0.31 },
    { x: -0.01, y: -0.18, z: 0.03, rx: 0.72, rz: 0.30, knuckleWave: 0.012 },
    { x: 0.0, y: 0.04, z: 0.02, rx: 0.71, rz: 0.27, knuckleWave: 0.028 },
    { x: 0.0, y: 0.16, z: 0.0, rx: 0.65, rz: 0.22, knuckleWave: 0.022 },
    { x: 0.0, y: 0.28, z: -0.02, rx: 0.42, rz: 0.11 },
  ];
  return createLoftedLimbGeometry(slices, 44);
}

function getConfigTextureKey(cfg: NailDesignConfig, skinTone: SkinToneId): string {
  const toneKey = cfg.colorId === 'nude' ? skinTone : 'fixed';
  return `${cfg.colorId}|${toneKey}|${cfg.customColor}|${cfg.finish}|${cfg.details.slice().sort().join(',')}`;
}

function applyMaterialFinish(
  mat: THREE.MeshPhysicalMaterial,
  uniforms: NailShaderUniforms,
  cfg: NailDesignConfig,
  isSoftwareGl: boolean,
  isSelected: boolean
) {
  mat.color.setHex(0xffffff);
  mat.emissive.set(isSelected ? '#3D2E27' : '#000000');
  mat.emissiveIntensity = isSelected ? 0.2 : 0;
  uniforms.uEffectMode.value = getEffectModeValue(cfg.finish);

  // roughnessMap & metalnessMap encode calibrated per-pixel physical values
  mat.roughness = 1.0;
  mat.metalness = 1.0;

  switch (cfg.finish) {
    case 'glossy':
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.022;
      mat.sheen = 0;
      mat.iridescence = 0;
      mat.envMapIntensity = 0.85;
      break;
    case 'matte':
      mat.clearcoat = 0.0;
      mat.sheen = 0.18;
      mat.sheenRoughness = 0.78;
      mat.sheenColor.set('#EAE0D5');
      mat.iridescence = 0;
      mat.envMapIntensity = 0.22;
      break;
    case 'chrome':
      mat.clearcoat = 0.9;
      mat.clearcoatRoughness = 0.04;
      mat.sheen = 0;
      mat.iridescence = 0.1;
      mat.envMapIntensity = 1.45;
      break;
    case 'pearl':
      mat.clearcoat = 0.95;
      mat.clearcoatRoughness = 0.05;
      mat.sheen = 0.16;
      mat.sheenRoughness = 0.35;
      mat.sheenColor.set('#FFF7F2');
      mat.iridescence = isSoftwareGl ? 0.35 : 0.85;
      mat.iridescenceIOR = 1.35;
      mat.envMapIntensity = 1.05;
      break;
    case 'glazed':
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.02;
      mat.sheen = 0.1;
      mat.sheenRoughness = 0.3;
      mat.sheenColor.set('#FFF8F2');
      mat.iridescence = isSoftwareGl ? 0.2 : 0.55;
      mat.iridescenceIOR = 1.28;
      mat.envMapIntensity = 1.05;
      break;
    case 'cat-eye':
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.04;
      mat.sheen = 0.18;
      mat.sheenRoughness = 0.32;
      mat.sheenColor.set('#F5EAE0');
      mat.iridescence = 0.2;
      mat.envMapIntensity = 1.15;
      break;
    case 'glitter':
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.03;
      mat.sheen = 0.08;
      mat.sheenRoughness = 0.3;
      mat.sheenColor.set('#FFF6EC');
      mat.iridescence = 0.12;
      mat.envMapIntensity = 1.25;
      break;
    case 'liquid':
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.015;
      mat.sheen = 0.1;
      mat.sheenRoughness = 0.25;
      mat.sheenColor.set('#FFF8F2');
      mat.iridescence = isSoftwareGl ? 0.15 : 0.35;
      mat.envMapIntensity = 1.4;
      break;
    case 'holographic-chrome':
      mat.clearcoat = 1.0;
      mat.clearcoatRoughness = 0.02;
      mat.sheen = 0;
      mat.iridescence = isSoftwareGl ? 0.45 : 1.0;
      mat.iridescenceIOR = 1.45;
      mat.envMapIntensity = 1.55;
      break;
  }

  mat.needsUpdate = true;
}

export function HandStage3D({
  perNailConfigs,
  selectedFinger,
  onSelectFinger,
  ambiance = 'wedding',
  onChangeAmbiance,
  skinTone,
  onChangeSkinTone,
  showCompareToggle = false,
  cinematicCloseup = false,
  scrollProgress = 0,
  compact = false,
  className = '',
}: HandStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const [internalSkinTone, setInternalSkinTone] = useState<SkinToneId>(skinTone ?? 'light');
  const activeSkinTone = skinTone ?? internalSkinTone;
  const handleSelectSkinTone = (tone: SkinToneId) => {
    setInternalSkinTone(tone);
    onChangeSkinTone?.(tone);
  };

  const perNailRef = useRef<PerNailConfigs>(perNailConfigs);
  const selectedFingerRef = useRef<FingerId | 'all'>(selectedFinger);
  const ambianceRef = useRef<AmbianceMode>(ambiance);
  const skinToneRef = useRef<SkinToneId>(activeSkinTone);
  const scrollProgressRef = useRef<number>(scrollProgress);
  const onSelectFingerRef = useRef(onSelectFinger);
  const resetViewFnRef = useRef<(() => void) | null>(null);

  const [macroZoom, setMacroZoom] = useState(false);
  const macroZoomRef = useRef<boolean>(false);
  const [compareActive, setCompareActive] = useState(false);
  const [compareSplit, setCompareSplit] = useState(0.5);
  const compareStateRef = useRef<{ active: boolean; split: number }>({
    active: false,
    split: 0.5,
  });

  perNailRef.current = perNailConfigs;
  selectedFingerRef.current = selectedFinger;
  ambianceRef.current = ambiance;
  skinToneRef.current = activeSkinTone;
  scrollProgressRef.current = scrollProgress;
  onSelectFingerRef.current = onSelectFinger;
  macroZoomRef.current = macroZoom;
  compareStateRef.current = { active: compareActive, split: compareSplit };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL Guard
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const initPreset =
      AMBIANCE_OPTIONS.find((a) => a.id === ambianceRef.current) || AMBIANCE_OPTIONS[0];

    // 2. Scene & Smooth Ambiance Backdrop Dome
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initPreset.bgEdge);
    scene.fog = new THREE.Fog(initPreset.bgEdge, 10, 22);

    const backdropGeo = new THREE.SphereGeometry(20, 28, 20);
    const backdropUniforms = {
      uBgCenter: { value: new THREE.Color(initPreset.bgCenter) },
      uBgEdge: { value: new THREE.Color(initPreset.bgEdge) },
    };
    const backdropMat = new THREE.ShaderMaterial({
      uniforms: backdropUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uBgCenter;
        uniform vec3 uBgEdge;
        varying vec3 vWorldDir;
        void main() {
          float focus = clamp(1.0 - length(vec2(vWorldDir.x * 1.15, (vWorldDir.y - 0.08) * 1.25)), 0.0, 1.0);
          focus = smoothstep(0.0, 1.0, focus);
          vec3 col = mix(uBgEdge, uBgCenter, focus);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const backdropDome = new THREE.Mesh(backdropGeo, backdropMat);
    backdropDome.renderOrder = -100;
    scene.add(backdropDome);

    let canvasWidth = container.clientWidth || 600;
    let canvasHeight = container.clientHeight || 500;

    // Default Camera View: Back of hand (+Z), fingers pointing upward (+Y),
    // angled ~20 degrees horizontally so sculptural depth and all 5 nails are clearly visible.
    const camera = new THREE.PerspectiveCamera(
      cinematicCloseup ? 32 : 38,
      canvasWidth / canvasHeight,
      0.1,
      38
    );
    const defaultCameraPos = cinematicCloseup
      ? new THREE.Vector3(0.62, 1.02, 2.38)
      : new THREE.Vector3(1.68, 0.36, 4.85);
    const defaultTarget = cinematicCloseup
      ? new THREE.Vector3(-0.08, 0.92, 0.06)
      : new THREE.Vector3(-0.04, 0.16, 0.0);

    const macroCameraPos = new THREE.Vector3(0.54, 1.12, 2.24);
    const macroTarget = new THREE.Vector3(-0.08, 0.96, 0.06);

    camera.position.copy(defaultCameraPos);
    camera.lookAt(defaultTarget);

    const defaultOffset = defaultCameraPos.clone().sub(defaultTarget);
    const defaultSpherical = new THREE.Spherical().setFromVector3(defaultOffset);
    const macroOffset = macroCameraPos.clone().sub(macroTarget);
    const macroSpherical = new THREE.Spherical().setFromVector3(macroOffset);

    const _camOffset = new THREE.Vector3();
    const _camSpherical = new THREE.Spherical();
    const _targetColorA = new THREE.Color();
    const _targetColorB = new THREE.Color();
    const _targetPos = new THREE.Vector3();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(canvasWidth, canvasHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // 3. Soft Studio Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.055).texture;
    scene.environment = envTex;
    scene.environmentIntensity = initPreset.envIntensity;
    pmremGenerator.dispose();

    // 4. Skin-Neutral Studio Key & Fill + Ambiance-Driven Rim, Reflections & Backdrop
    const hemiLight = new THREE.HemisphereLight('#F4EEE8', '#4A3E38', initPreset.hemiIntensity);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFBF7', initPreset.keyIntensity);
    keyLight.position.set(...initPreset.keyPos);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      const d = 2.8;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.radius = 3;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(initPreset.rimColor, initPreset.rimIntensity);
    rimLight.position.set(3.2, 2.6, -2.4);
    scene.add(rimLight);

    const interactiveSpot = new THREE.PointLight(
      initPreset.spotColor,
      initPreset.spotIntensity,
      9.5,
      1.4
    );
    interactiveSpot.position.set(0.4, 1.4, 2.8);
    scene.add(interactiveSpot);

    // 5. OrbitControls Constrained Around Back-of-Hand Default View + Macro Zoom Support
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enableRotate = !cinematicCloseup;
    controls.enableZoom = !cinematicCloseup;
    controls.minDistance = 4.55;
    controls.maxDistance = 6.45;
    const maxAzimuthDelta = THREE.MathUtils.degToRad(35);
    const maxPolarDelta = THREE.MathUtils.degToRad(20);
    controls.minAzimuthAngle = defaultSpherical.theta - maxAzimuthDelta;
    controls.maxAzimuthAngle = defaultSpherical.theta + maxAzimuthDelta;
    controls.minPolarAngle = Math.max(0.2, defaultSpherical.phi - maxPolarDelta);
    controls.maxPolarAngle = Math.min(Math.PI * 0.64, defaultSpherical.phi + maxPolarDelta);
    controls.update();
    controls.saveState();

    let userInteracted = false;
    let isPointerDragging = false;
    let lastMacroState = macroZoomRef.current;
    let macroTransitionActive = false;

    const markInteracted = () => {
      userInteracted = true;
    };
    const onControlStart = () => {
      userInteracted = true;
      macroTransitionActive = false;
    };
    const onControlEnd = () => {
      isPointerDragging = false;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    resetViewFnRef.current = () => {
      isPointerDragging = false;
      userInteracted = false;
      macroTransitionActive = false;
      macroZoomRef.current = false;
      lastMacroState = false;
      setMacroZoom(false);
      controls.minDistance = 4.55;
      controls.maxDistance = 6.45;
      controls.minAzimuthAngle = defaultSpherical.theta - maxAzimuthDelta;
      controls.maxAzimuthAngle = defaultSpherical.theta + maxAzimuthDelta;
      controls.minPolarAngle = Math.max(0.2, defaultSpherical.phi - maxPolarDelta);
      controls.maxPolarAngle = Math.min(Math.PI * 0.64, defaultSpherical.phi + maxPolarDelta);
      controls.target.copy(defaultTarget);
      camera.position.copy(defaultCameraPos);
      controls.update();
    };

    // 6. Dark Honed Stone Plinth + Soft Ground Contact Shadow
    const studioGroup = new THREE.Group();
    scene.add(studioGroup);

    const travertineTex = createTravertineTexture(maxAnisotropy);
    const plinthGeo = new THREE.CylinderGeometry(1.38, 1.48, 0.22, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      map: travertineTex,
      roughness: 0.75,
      metalness: 0.03,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.set(0, -1.56, 0.0);
    plinthMesh.receiveShadow = true;
    studioGroup.add(plinthMesh);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const sGrad = sCtx.createRadialGradient(128, 128, 14, 128, 128, 124);
    sGrad.addColorStop(0, 'rgba(10, 7, 6, 0.72)');
    sGrad.addColorStop(0.5, 'rgba(10, 7, 6, 0.30)');
    sGrad.addColorStop(1, 'rgba(10, 7, 6, 0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 256, 256);
    const contactTex = new THREE.CanvasTexture(shadowCanvas);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
    });
    const contactDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), contactMat);
    contactDisc.rotation.x = -Math.PI / 2;
    contactDisc.position.set(0.04, -1.445, 0.0);
    studioGroup.add(contactDisc);

    const castShadowMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const castShadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.35), castShadowMat);
    castShadowDisc.rotation.x = -Math.PI / 2;
    castShadowDisc.position.set(0.22, -1.448, -0.10);
    studioGroup.add(castShadowDisc);

    // 7. Sculpted Upright Back-of-Hand Pivot (+Y up, +Z dorsal back facing camera)
    const handPivot = new THREE.Group();
    handPivot.position.set(0, 0.04, 0);
    handPivot.rotation.set(-0.08, 0, 0);
    studioGroup.add(handPivot);

    const initSkinPreset =
      SKIN_TONE_OPTIONS.find((s) => s.id === skinToneRef.current) || SKIN_TONE_OPTIONS[1];

    // Calibrated skin shading with undertone sheen & soft subsurface-like translucency
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initSkinPreset.skinHex),
      roughness: 0.54,
      metalness: 0.0,
      sheen: 0.5,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(initSkinPreset.sheenHex),
      clearcoat: 0.05,
      clearcoatRoughness: 0.58,
      envMapIntensity: 0.08,
    });

    // Natural unpainted nail material for Before / After comparison
    const bareNailMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E6C5BC').lerp(new THREE.Color(initSkinPreset.skinHex), 0.32),
      roughness: 0.34,
      metalness: 0.0,
      clearcoat: 0.28,
      clearcoatRoughness: 0.25,
      sheen: 0.2,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#F7E2DB'),
      envMapIntensity: 0.5,
    });

    const palmGeo = createSculptedPalmGeometry();
    const palmMesh = new THREE.Mesh(palmGeo, skinMat);
    palmMesh.castShadow = true;
    palmMesh.receiveShadow = true;
    handPivot.add(palmMesh);

    const thenarGeo = new THREE.SphereGeometry(0.28, 24, 18);
    thenarGeo.scale(0.85, 1.35, 0.72);
    const thenarMesh = new THREE.Mesh(thenarGeo, skinMat);
    thenarMesh.position.set(-0.42, -0.58, 0.06);
    thenarMesh.rotation.z = 0.42;
    thenarMesh.castShadow = true;
    thenarMesh.receiveShadow = true;
    handPivot.add(thenarMesh);

    const cuffGeo = new THREE.CylinderGeometry(0.39, 0.42, 0.22, 40);
    const cuffMat = new THREE.MeshStandardMaterial({
      color: '#463A36',
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.25,
    });
    const cuffMesh = new THREE.Mesh(cuffGeo, cuffMat);
    cuffMesh.position.set(0.02, -1.42, -0.02);
    cuffMesh.castShadow = true;
    handPivot.add(cuffMesh);

    // Fallback dummy 1x1 texture for uPrevMap before first texture swap
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.colorSpace = THREE.SRGBColorSpace;
    dummyTex.needsUpdate = true;

    // Shared 3D attachment geometries & materials
    const crystalGeo = new THREE.OctahedronGeometry(0.022, 0);
    const crystalBeadGeo = new THREE.SphereGeometry(0.0068, 12, 10);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      roughness: 0.03,
      metalness: 0.05,
      ior: 2.35,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.88 : 1,
      clearcoat: 1.0,
      envMapIntensity: 2.1,
    });
    const crystalSettingMat = new THREE.MeshStandardMaterial({
      color: '#DCC298',
      roughness: 0.14,
      metalness: 0.95,
      envMapIntensity: 1.5,
    });

    const reliefDropGeo = new THREE.SphereGeometry(0.031, 22, 18);
    reliefDropGeo.scale(0.85, 1.48, 0.45);
    const reliefWaveGeo = new THREE.TorusGeometry(0.048, 0.01, 14, 32, Math.PI * 0.95);
    const reliefMat = new THREE.MeshPhysicalMaterial({
      color: '#FAF6F0',
      roughness: 0.06,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      iridescence: isSoftwareGl ? 0.25 : 0.78,
      transparent: true,
      opacity: 0.92,
      envMapIntensity: 1.35,
    });

    // 8. Five Anatomically Proportioned Fingers with Larger Sculpted Nails
    const fingerSpecs: Record<
      FingerId,
      {
        pos: [number, number, number];
        rot: [number, number, number];
        len: number;
        rx: number;
        rz: number;
        nailW: number;
      }
    > = {
      thumb: {
        pos: [-0.55, -0.48, 0.07],
        rot: [0.06, 0.22, 0.56],
        len: 0.88,
        rx: 0.195,
        rz: 0.175,
        nailW: 0.258,
      },
      index: {
        pos: [-0.41, 0.14, 0.02],
        rot: [0.06, -0.05, 0.12],
        len: 1.22,
        rx: 0.162,
        rz: 0.15,
        nailW: 0.228,
      },
      middle: {
        pos: [-0.11, 0.18, 0.03],
        rot: [0.04, 0.0, 0.02],
        len: 1.35,
        rx: 0.168,
        rz: 0.155,
        nailW: 0.238,
      },
      ring: {
        pos: [0.19, 0.14, 0.02],
        rot: [0.06, 0.04, -0.07],
        len: 1.24,
        rx: 0.158,
        rz: 0.146,
        nailW: 0.222,
      },
      little: {
        pos: [0.46, 0.03, -0.01],
        rot: [0.09, 0.08, -0.17],
        len: 0.96,
        rx: 0.135,
        rz: 0.126,
        nailW: 0.186,
      },
    };

    const rigs: Record<FingerId, FingerRig> = {} as Record<FingerId, FingerRig>;
    const pickableMeshes: THREE.Object3D[] = [];
    const bareOvalWeights = makeWeights('oval');

    for (const id of FINGER_IDS) {
      const spec = fingerSpecs[id];
      const initCfg = perNailRef.current[id];

      const group = new THREE.Group();
      group.position.set(...spec.pos);
      group.rotation.set(...spec.rot);
      handPivot.add(group);

      const fingerGeo = createCapsuleFingerGeometry(spec.len, spec.rx, spec.rz, 44);
      const fingerMesh = new THREE.Mesh(fingerGeo, skinMat);
      fingerMesh.castShadow = true;
      fingerMesh.receiveShadow = true;
      fingerMesh.userData.fingerId = id;
      group.add(fingerMesh);
      pickableMeshes.push(fingerMesh);

      const anchor: FingerNailAnchor = {
        fingerLen: spec.len,
        rxBase: spec.rx,
        rzBase: spec.rz,
        nailWidth: spec.nailW,
        startYNorm: 0.70,
        endBedYNorm: 0.935,
      };

      const initWeights = makeWeights(initCfg.shape);
      const initFreeEdge = LENGTH_FREE_EDGE[initCfg.length];
      const nailGeo = createParametricNailGeometry(initWeights, initFreeEdge, anchor);

      const bareNailGeo = createParametricNailGeometry(bareOvalWeights, 0.095, anchor);
      const bareNailMesh = new THREE.Mesh(bareNailGeo, bareNailMat);
      bareNailMesh.castShadow = true;
      bareNailMesh.receiveShadow = true;
      bareNailMesh.visible = false;
      group.add(bareNailMesh);

      const shaderUniforms: NailShaderUniforms = {
        uEffectTime: { value: 0 },
        uEffectMode: { value: getEffectModeValue(initCfg.finish) },
        uCrossfade: { value: 1.0 },
        uPrevMap: { value: dummyTex },
        uAmbReflectColor: { value: new THREE.Color(initPreset.reflectColor) },
      };

      const nailMat = new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 1.0,
        metalness: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.022,
      });

      nailMat.customProgramCacheKey = () => 'naile-nail-pbr-v2';
      nailMat.onBeforeCompile = (shader) => {
        shader.uniforms.uEffectTime = shaderUniforms.uEffectTime;
        shader.uniforms.uEffectMode = shaderUniforms.uEffectMode;
        shader.uniforms.uCrossfade = shaderUniforms.uCrossfade;
        shader.uniforms.uPrevMap = shaderUniforms.uPrevMap;
        shader.uniforms.uAmbReflectColor = shaderUniforms.uAmbReflectColor;

        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uEffectTime;
            uniform float uEffectMode;
            varying vec2 vEffectUv;
            varying vec3 vEffectViewNormal;
            varying vec3 vEffectViewDir;`
          )
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
            if (uEffectMode > 1.5 && uEffectMode < 2.5) {
              float bedMask = smoothstep(0.06, 0.28, uv.y);
              float tLiq = uEffectTime * 1.15;
              float ph1 = uv.y * 15.0 - tLiq * 1.4 + uv.x * 5.0;
              float ph2 = uv.x * 11.0 + tLiq * 0.9 - uv.y * 7.0;
              float dwdx = (5.0 * cos(ph1) * 0.6 - 11.0 * sin(ph2) * 0.4) * 0.018 * bedMask;
              float dwdy = (15.0 * cos(ph1) * 0.6 + 7.0 * sin(ph2) * 0.4) * 0.018 * bedMask;
              objectNormal = normalize(objectNormal + vec3(-dwdx, -dwdy, 0.0));
            }`
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vEffectUv = uv;
            if (uEffectMode > 1.5 && uEffectMode < 2.5) {
              float bedMask = smoothstep(0.06, 0.28, uv.y);
              float tLiq = uEffectTime * 1.15;
              float ph1 = uv.y * 15.0 - tLiq * 1.4 + uv.x * 5.0;
              float ph2 = uv.x * 11.0 + tLiq * 0.9 - uv.y * 7.0;
              transformed.z += (sin(ph1) * 0.6 + cos(ph2) * 0.4) * 0.0042 * bedMask;
            }`
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
            vEffectViewDir = normalize(-mvPosition.xyz);
            vEffectViewNormal = normalize(normalMatrix * objectNormal);`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uEffectTime;
            uniform float uEffectMode;
            uniform float uCrossfade;
            uniform sampler2D uPrevMap;
            uniform vec3 uAmbReflectColor;
            varying vec2 vEffectUv;
            varying vec3 vEffectViewNormal;
            varying vec3 vEffectViewDir;`
          )
          .replace(
            '#include <map_fragment>',
            `#ifdef USE_MAP
              vec4 sampledDiffuseColor = texture2D( map, vMapUv );
              vec4 prevSampledColor = texture2D( uPrevMap, vMapUv );
              sampledDiffuseColor = mix( prevSampledColor, sampledDiffuseColor, uCrossfade );
              diffuseColor *= sampledDiffuseColor;
            #endif`
          )
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            if (uEffectMode > 2.5) {
              vec3 hN = normalize(vEffectViewNormal);
              vec3 hV = normalize(vEffectViewDir);
              float hFresnel = clamp(1.0 - max(dot(hN, hV), 0.0), 0.0, 1.0);
              float hAngle = hFresnel * 2.4 + (hN.x * 0.55 + hN.y * 0.45) * 0.95 + vEffectUv.y * 0.4 + uEffectTime * 0.14;
              vec3 holoShift = 0.72 + 0.28 * cos(6.28318 * (hAngle + vec3(0.0, 0.33, 0.67)));
              diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * holoShift * 1.12 + holoShift * 0.14, 0.76);
            }`
          )
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            if (uEffectMode > 0.5 && uEffectMode < 1.5) {
              vec3 gN = normalize(vEffectViewNormal);
              vec3 gV = normalize(vEffectViewDir);
              vec2 gGrid = vEffectUv * vec2(38.0, 64.0);
              vec2 gCell = floor(gGrid);
              vec2 gLocal = fract(gGrid) - 0.5;
              float gh1 = fract(sin(dot(gCell, vec2(127.1, 311.7))) * 43758.5453);
              float gh2 = fract(sin(dot(gCell, vec2(269.5, 183.3))) * 43758.5453);
              float gDist = length(gLocal - (vec2(gh1, gh2) - 0.5) * 0.45);
              float gFlake = smoothstep(0.28, 0.04, gDist);
              vec3 gTilt = normalize(gN + vec3((gh1 - 0.5) * 0.9, (gh2 - 0.5) * 0.9, 0.35));
              vec3 gLight = normalize(vec3(sin(uEffectTime * 1.1 + gh1 * 6.28) * 0.38, cos(uEffectTime * 0.8 + gh2 * 6.28) * 0.38, 1.0));
              float gShimmer = pow(max(dot(reflect(-gV, gTilt), gLight), 0.0), 18.0);
              float gSparkle = gFlake * gShimmer * step(0.42, gh1);
              totalEmissiveRadiance += vec3(1.0, 0.96, 0.90) * gSparkle * 1.65;
            }`
          )
          .replace(
            '#include <lights_fragment_end>',
            `#include <lights_fragment_end>
            float sideEdge = smoothstep(0.11, 0.0, vEffectUv.x) + smoothstep(0.89, 1.0, vEffectUv.x);
            float tipEdge = smoothstep(0.92, 0.995, vEffectUv.y);
            float edgeBand = clamp(max(sideEdge * 0.85, tipEdge), 0.0, 1.0);
            float edgeFres = pow(clamp(1.0 - max(dot(normalize(vEffectViewNormal), normalize(vEffectViewDir)), 0.0), 0.0, 1.0), 1.65);
            reflectedLight.directSpecular *= uAmbReflectColor;
            reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * uAmbReflectColor + uAmbReflectColor * edgeBand * (0.04 + 0.14 * edgeFres);
            #ifdef USE_CLEARCOAT
              clearcoatSpecularDirect *= uAmbReflectColor;
              clearcoatSpecularIndirect *= uAmbReflectColor;
            #endif`
          );
      };

      const nailMesh = new THREE.Mesh(nailGeo, nailMat);
      nailMesh.castShadow = true;
      nailMesh.receiveShadow = true;
      nailMesh.userData.fingerId = id;
      group.add(nailMesh);
      pickableMeshes.push(nailMesh);

      const crystalGroup = new THREE.Group();
      const c1 = new THREE.Mesh(crystalGeo, crystalMat);
      const c2 = new THREE.Mesh(crystalGeo, crystalMat);
      c2.scale.setScalar(0.68);
      const c3 = new THREE.Mesh(crystalGeo, crystalMat);
      c3.scale.setScalar(0.68);
      const b1 = new THREE.Mesh(crystalBeadGeo, crystalSettingMat);
      const b2 = new THREE.Mesh(crystalBeadGeo, crystalSettingMat);
      crystalGroup.add(c1, c2, c3, b1, b2);
      nailMesh.add(crystalGroup);

      const reliefGroup = new THREE.Group();
      const dropMesh = new THREE.Mesh(reliefDropGeo, reliefMat);
      const waveMesh = new THREE.Mesh(reliefWaveGeo, reliefMat);
      waveMesh.rotation.x = Math.PI * 0.12;
      waveMesh.rotation.z = -Math.PI * 0.45;
      reliefGroup.add(dropMesh, waveMesh);
      nailMesh.add(reliefGroup);

      rigs[id] = {
        id,
        group,
        fingerMesh,
        nailMesh,
        bareNailMesh,
        nailMaterial: nailMat,
        shaderUniforms,
        crystalGroup,
        reliefGroup,
        anchor,
        currentWeights: { ...initWeights },
        targetWeights: { ...initWeights },
        currentFreeEdge: initFreeEdge,
        targetFreeEdge: initFreeEdge,
        lastTextureKey: '',
        textureBundle: null,
        prevColorMap: null,
      };
    }

    // 9. Pointer Interaction
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(0, 0);
    const targetLightPos = new THREE.Vector3(0.4, 1.4, 2.8);
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNdc(e.clientX, e.clientY);
      targetLightPos.set(pointerNdc.x * 2.4, 1.4 + pointerNdc.y * 0.9, 2.8);

      if (cinematicCloseup) return;
      const now = performance.now();
      if (now - lastHoverCheck > 45) {
        lastHoverCheck = now;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(pickableMeshes, false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (cinematicCloseup) return;
      isPointerDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onWindowPointerUp = () => {
      isPointerDragging = false;
    };

    const onPointerUp = (e: PointerEvent) => {
      isPointerDragging = false;
      if (cinematicCloseup) return;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pickableMeshes, false);
      if (hits.length > 0) {
        const fingerId = hits[0].object.userData.fingerId as FingerId | undefined;
        if (fingerId && onSelectFingerRef.current) {
          markInteracted();
          playCrystalClick();
          onSelectFingerRef.current(
            selectedFingerRef.current === fingerId ? 'all' : fingerId
          );
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);

    // 10. Resize Observer
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          canvasWidth = w;
          canvasHeight = h;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // 11. Render & Smooth Morph + Ambiance + Crossfade Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const syncTexturesAndDetails = (
      rig: FingerRig,
      cfg: NailDesignConfig,
      isSelected: boolean,
      currentSkinTone: SkinToneId
    ) => {
      const texKey = `${getConfigTextureKey(cfg, currentSkinTone)}|sel:${isSelected ? 1 : 0}`;
      if (texKey !== rig.lastTextureKey) {
        rig.lastTextureKey = texKey;
        const oldBundle = rig.textureBundle;
        const newBundle = createNailTextureBundle(
          resolveColorHex(cfg, currentSkinTone),
          cfg.colorId,
          cfg.finish,
          cfg.details,
          maxAnisotropy
        );

        if (oldBundle) {
          if (rig.prevColorMap && rig.prevColorMap !== oldBundle.colorMap) {
            rig.prevColorMap.dispose();
          }
          rig.prevColorMap = oldBundle.colorMap;
          rig.shaderUniforms.uPrevMap.value = oldBundle.colorMap;
          rig.shaderUniforms.uCrossfade.value = 0.0;
          oldBundle.roughnessMap.dispose();
          oldBundle.metalnessMap.dispose();
        } else {
          rig.shaderUniforms.uPrevMap.value = newBundle.colorMap;
          rig.shaderUniforms.uCrossfade.value = 1.0;
        }

        rig.textureBundle = newBundle;
        rig.nailMaterial.map = newBundle.colorMap;
        rig.nailMaterial.roughnessMap = newBundle.roughnessMap;
        rig.nailMaterial.metalnessMap = newBundle.metalnessMap;
        applyMaterialFinish(rig.nailMaterial, rig.shaderUniforms, cfg, isSoftwareGl, isSelected);
      }

      rig.crystalGroup.visible = cfg.details.includes('small-crystals');
      rig.reliefGroup.visible = cfg.details.includes('3d-details');
    };

    // Pre-populate textures before optional compile
    for (const id of FINGER_IDS) {
      syncTexturesAndDetails(
        rigs[id],
        perNailRef.current[id],
        selectedFingerRef.current === id,
        skinToneRef.current
      );
    }
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Smooth Skin Tone Transition (completely independent of Ambiance)
      const activeSkin =
        SKIN_TONE_OPTIONS.find((s) => s.id === skinToneRef.current) || SKIN_TONE_OPTIONS[1];
      const skinFactor = 1 - Math.exp(-12.0 * delta);
      _targetColorA.set(activeSkin.skinHex);
      skinMat.color.lerp(_targetColorA, skinFactor);
      _targetColorB.set(activeSkin.sheenHex);
      skinMat.sheenColor.lerp(_targetColorB, skinFactor);
      _targetColorB.set('#E6C5BC').lerp(_targetColorA, 0.32);
      bareNailMat.color.lerp(_targetColorB, skinFactor);

      // Smooth Ambiance Transitions (lighting direction, backdrop & nail reflections only)
      const activePreset =
        AMBIANCE_OPTIONS.find((a) => a.id === ambianceRef.current) || AMBIANCE_OPTIONS[0];
      const ambFactor = 1 - Math.exp(-3.8 * delta);

      _targetColorA.set(activePreset.bgCenter);
      backdropUniforms.uBgCenter.value.lerp(_targetColorA, ambFactor);
      _targetColorB.set(activePreset.bgEdge);
      backdropUniforms.uBgEdge.value.lerp(_targetColorB, ambFactor);
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_targetColorB, ambFactor);
      }
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.lerp(_targetColorB, ambFactor);
      }

      keyLight.intensity = THREE.MathUtils.damp(
        keyLight.intensity,
        activePreset.keyIntensity,
        3.8,
        delta
      );
      _targetPos.set(...activePreset.keyPos);
      keyLight.position.lerp(_targetPos, ambFactor);

      _targetColorA.set(activePreset.rimColor);
      rimLight.color.lerp(_targetColorA, ambFactor);
      rimLight.intensity = THREE.MathUtils.damp(
        rimLight.intensity,
        activePreset.rimIntensity,
        3.8,
        delta
      );

      hemiLight.intensity = THREE.MathUtils.damp(
        hemiLight.intensity,
        activePreset.hemiIntensity,
        3.8,
        delta
      );

      _targetColorA.set(activePreset.spotColor);
      interactiveSpot.color.lerp(_targetColorA, ambFactor);
      interactiveSpot.intensity = THREE.MathUtils.damp(
        interactiveSpot.intensity,
        activePreset.spotIntensity,
        3.8,
        delta
      );

      scene.environmentIntensity = THREE.MathUtils.damp(
        scene.environmentIntensity,
        activePreset.envIntensity,
        3.8,
        delta
      );

      _targetColorA.set(activePreset.reflectColor);

      if (cinematicCloseup) {
        // Gentle macro drift coupled to scrollProgress
        const sp = scrollProgressRef.current;
        const targetRotY = -0.22 + sp * 0.44 + Math.sin(elapsed * 0.35) * 0.04;
        const targetPosY = 0.04 + Math.sin(elapsed * 0.4) * 0.025;
        studioGroup.rotation.y = THREE.MathUtils.damp(studioGroup.rotation.y, targetRotY, 4.0, delta);
        handPivot.position.y = THREE.MathUtils.damp(handPivot.position.y, targetPosY, 4.0, delta);
      } else if (!userInteracted) {
        studioGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.14;
      } else {
        studioGroup.rotation.y = THREE.MathUtils.damp(studioGroup.rotation.y, 0, 4.5, delta);
      }

      interactiveSpot.position.x = THREE.MathUtils.damp(
        interactiveSpot.position.x,
        targetLightPos.x,
        6,
        delta
      );
      interactiveSpot.position.y = THREE.MathUtils.damp(
        interactiveSpot.position.y,
        targetLightPos.y,
        6,
        delta
      );

      const currentPerNail = perNailRef.current;
      const activeFinger = selectedFingerRef.current;
      const currentTone = skinToneRef.current;

      for (const id of FINGER_IDS) {
        const rig = rigs[id];
        const cfg = currentPerNail[id];
        const isSelected = activeFinger === id;

        syncTexturesAndDetails(rig, cfg, isSelected, currentTone);

        rig.shaderUniforms.uEffectTime.value = elapsed;
        rig.shaderUniforms.uAmbReflectColor.value.lerp(_targetColorA, ambFactor);
        if (rig.shaderUniforms.uCrossfade.value < 1.0) {
          rig.shaderUniforms.uCrossfade.value = Math.min(
            1.0,
            rig.shaderUniforms.uCrossfade.value + delta * 2.1
          );
        }

        for (const s of ALL_SHAPES) {
          rig.targetWeights[s] = cfg.shape === s ? 1 : 0;
        }
        rig.targetFreeEdge = LENGTH_FREE_EDGE[cfg.length];

        let dirtyGeom = false;
        for (const s of ALL_SHAPES) {
          const diff = Math.abs(rig.currentWeights[s] - rig.targetWeights[s]);
          if (diff > 0.0008) {
            rig.currentWeights[s] = THREE.MathUtils.damp(
              rig.currentWeights[s],
              rig.targetWeights[s],
              8.5,
              delta
            );
            dirtyGeom = true;
          } else {
            rig.currentWeights[s] = rig.targetWeights[s];
          }
        }

        if (Math.abs(rig.currentFreeEdge - rig.targetFreeEdge) > 0.0008) {
          rig.currentFreeEdge = THREE.MathUtils.damp(
            rig.currentFreeEdge,
            rig.targetFreeEdge,
            8.5,
            delta
          );
          dirtyGeom = true;
        } else {
          rig.currentFreeEdge = rig.targetFreeEdge;
        }

        if (dirtyGeom) {
          updateParametricNailGeometry(
            rig.nailMesh.geometry,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
        }

        if (rig.crystalGroup.visible) {
          const pCenter = evaluateNailSurfaceOnFinger(
            0,
            0.16,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
          const pLeft = evaluateNailSurfaceOnFinger(
            -0.27,
            0.13,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
          const pRight = evaluateNailSurfaceOnFinger(
            0.27,
            0.13,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
          const pBeadL = evaluateNailSurfaceOnFinger(
            -0.46,
            0.1,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
          const pBeadR = evaluateNailSurfaceOnFinger(
            0.46,
            0.1,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
          rig.crystalGroup.children[0].position.set(pCenter.x, pCenter.y, pCenter.z + 0.009);
          rig.crystalGroup.children[1].position.set(pLeft.x, pLeft.y, pLeft.z + 0.006);
          rig.crystalGroup.children[2].position.set(pRight.x, pRight.y, pRight.z + 0.006);
          rig.crystalGroup.children[3].position.set(pBeadL.x, pBeadL.y, pBeadL.z + 0.004);
          rig.crystalGroup.children[4].position.set(pBeadR.x, pBeadR.y, pBeadR.z + 0.004);
        }

        if (rig.reliefGroup.visible) {
          const pDrop = evaluateNailSurfaceOnFinger(
            0.14,
            0.52,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
          const pWave = evaluateNailSurfaceOnFinger(
            -0.12,
            0.34,
            rig.currentWeights,
            rig.currentFreeEdge,
            rig.anchor
          );
          rig.reliefGroup.children[0].position.set(pDrop.x, pDrop.y, pDrop.z + 0.004);
          rig.reliefGroup.children[1].position.set(pWave.x, pWave.y, pWave.z + 0.003);
        }
      }

      if (!cinematicCloseup) {
        const activeMacro = macroZoomRef.current;
        if (activeMacro !== lastMacroState) {
          lastMacroState = activeMacro;
          macroTransitionActive = true;
          userInteracted = true;
        }

        const goalTarget = activeMacro ? macroTarget : defaultTarget;
        const goalSpherical = activeMacro ? macroSpherical : defaultSpherical;

        controls.minDistance = activeMacro ? 1.85 : 4.55;
        controls.maxDistance = activeMacro ? 3.4 : 6.45;
        controls.minAzimuthAngle = goalSpherical.theta - maxAzimuthDelta;
        controls.maxAzimuthAngle = goalSpherical.theta + maxAzimuthDelta;
        controls.minPolarAngle = Math.max(0.2, goalSpherical.phi - maxPolarDelta);
        controls.maxPolarAngle = Math.min(Math.PI * 0.64, goalSpherical.phi + maxPolarDelta);

        controls.target.lerp(goalTarget, 1 - Math.exp(-5.8 * delta));
        controls.update();

        // Smooth macro zoom radius transition + gentle ease-back to front/dorsal angle
        if (macroTransitionActive || !isPointerDragging) {
          _camOffset.copy(camera.position).sub(controls.target);
          _camSpherical.setFromVector3(_camOffset);

          let changed = false;
          if (macroTransitionActive) {
            const dRad = Math.abs(_camSpherical.radius - goalSpherical.radius);
            if (dRad > 0.015) {
              _camSpherical.radius = THREE.MathUtils.damp(
                _camSpherical.radius,
                goalSpherical.radius,
                5.8,
                delta
              );
              changed = true;
            } else {
              _camSpherical.radius = goalSpherical.radius;
              macroTransitionActive = false;
              changed = true;
            }
          }

          if (!isPointerDragging) {
            const dTheta = Math.abs(_camSpherical.theta - goalSpherical.theta);
            const dPhi = Math.abs(_camSpherical.phi - goalSpherical.phi);
            const easeSpeed = macroTransitionActive ? 5.2 : 1.35;
            if (dTheta > 0.0005 || dPhi > 0.0005) {
              _camSpherical.theta = THREE.MathUtils.damp(
                _camSpherical.theta,
                goalSpherical.theta,
                easeSpeed,
                delta
              );
              _camSpherical.phi = THREE.MathUtils.damp(
                _camSpherical.phi,
                goalSpherical.phi,
                easeSpeed,
                delta
              );
              changed = true;
            }
          }

          if (changed) {
            _camOffset.setFromSpherical(_camSpherical);
            camera.position.copy(controls.target).add(_camOffset);
            camera.lookAt(controls.target);
          }
        }
      }

      // Dual-pass scissor render for live Before / After comparison
      const cmp = compareStateRef.current;
      if (cmp.active && !cinematicCloseup && canvasWidth > 4 && canvasHeight > 4) {
        const splitX = Math.max(1, Math.min(canvasWidth - 1, Math.round(canvasWidth * cmp.split)));
        renderer.setScissorTest(true);
        renderer.setViewport(0, 0, canvasWidth, canvasHeight);

        // Left: Bare Natural Hand
        for (const id of FINGER_IDS) {
          rigs[id].nailMesh.visible = false;
          rigs[id].bareNailMesh.visible = true;
        }
        renderer.setScissor(0, 0, splitX, canvasHeight);
        renderer.render(scene, camera);

        // Right: Styled Chosen Look
        for (const id of FINGER_IDS) {
          rigs[id].nailMesh.visible = true;
          rigs[id].bareNailMesh.visible = false;
        }
        renderer.setScissor(splitX, 0, canvasWidth - splitX, canvasHeight);
        renderer.render(scene, camera);

        renderer.setScissorTest(false);
      } else {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();

      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);

      for (const id of FINGER_IDS) {
        const rig = rigs[id];
        rig.fingerMesh.geometry.dispose();
        rig.nailMesh.geometry.dispose();
        rig.bareNailMesh.geometry.dispose();
        rig.nailMaterial.dispose();
        if (rig.prevColorMap && rig.prevColorMap !== rig.textureBundle?.colorMap) {
          rig.prevColorMap.dispose();
        }
        if (rig.textureBundle) {
          rig.textureBundle.colorMap.dispose();
          rig.textureBundle.roughnessMap.dispose();
          rig.textureBundle.metalnessMap.dispose();
        }
      }

      palmGeo.dispose();
      thenarGeo.dispose();
      cuffGeo.dispose();
      cuffMat.dispose();
      skinMat.dispose();
      bareNailMat.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      travertineTex.dispose();
      backdropGeo.dispose();
      backdropMat.dispose();
      dummyTex.dispose();
      contactDisc.geometry.dispose();
      contactMat.dispose();
      castShadowDisc.geometry.dispose();
      castShadowMat.dispose();
      contactTex.dispose();
      crystalGeo.dispose();
      crystalBeadGeo.dispose();
      crystalMat.dispose();
      crystalSettingMat.dispose();
      reliefDropGeo.dispose();
      reliefWaveGeo.dispose();
      reliefMat.dispose();
      envTex.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [cinematicCloseup]);

  const handleSliderDrag = (clientX: number) => {
    const el = stageWrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = Math.max(0.06, Math.min(0.94, (clientX - rect.left) / rect.width));
    setCompareSplit(next);
  };

  return (
    <div
      ref={stageWrapperRef}
      className={`relative flex flex-col overflow-hidden ${
        cinematicCloseup ? 'bg-[#2E2623]' : 'border border-[#332522]/20 bg-[#2E2623]'
      } ${className}`}
    >
      <div className={cinematicCloseup ? 'relative h-full w-full' : 'relative w-full'}>
        {/* Isolated 3D WebGL Canvas Mount */}
        <div
          ref={mountRef}
          className={`relative w-full ${cinematicCloseup ? 'h-full' : 'touch-none'} ${
            cinematicCloseup
              ? ''
              : compact
                ? 'h-[360px] sm:h-[420px]'
                : 'h-[40vh] min-h-[300px] lg:h-[580px]'
          }`}
          aria-label={
            cinematicCloseup
              ? '3D Close-Up Nail Showcase'
              : 'Interactive 3D Back-of-Hand and Nail Preview. Drag to rotate, scroll or pinch to zoom, tap any nail to select.'
          }
        />

        {/* Before / After Draggable Split Overlay */}
        {!cinematicCloseup && compareActive && (
          <div className="pointer-events-none absolute inset-0">
            {/* Labels */}
            <div className="absolute bottom-3 left-3 bg-[#231D1B]/88 border border-[#F5F0E9]/20 px-2.5 py-1 text-[10px] tracking-[0.14em] uppercase text-[#F5F0E9]">
              Before · Bare
            </div>
            <div className="absolute bottom-3 right-3 bg-[#231D1B]/88 border border-[#F5F0E9]/20 px-2.5 py-1 text-[10px] tracking-[0.14em] uppercase text-[#F5F0E9]">
              After · Styled
            </div>

            {/* Vertical Divider + Draggable Handle */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="Before and after comparison slider"
              aria-valuemin={6}
              aria-valuemax={94}
              aria-valuenow={Math.round(compareSplit * 100)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') setCompareSplit((s) => Math.max(0.06, s - 0.04));
                if (e.key === 'ArrowRight') setCompareSplit((s) => Math.min(0.94, s + 0.04));
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                const target = e.currentTarget;
                target.setPointerCapture(e.pointerId);
                handleSliderDrag(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                e.stopPropagation();
                handleSliderDrag(e.clientX);
              }}
              style={{ left: `${compareSplit * 100}%` }}
              className="pointer-events-auto absolute top-0 bottom-0 -ml-4 flex w-8 -translate-x-0 cursor-ew-resize items-center justify-center touch-none focus-visible:outline-none"
            >
              <div className="h-full w-px bg-[#F5F0E9]/85 shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
              <div className="absolute flex h-8 w-8 items-center justify-center border border-[#F5F0E9]/60 bg-[#231D1B]/95 text-[#F5F0E9]">
                <MoveHorizontal className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        )}

        {/* Top Minimal Overlay Controls */}
        {!cinematicCloseup && (
          <div className="pointer-events-none absolute top-3.5 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto bg-[#231D1B]/88 border border-[#F5F0E9]/18 px-3 py-1.5 text-[11px] tracking-[0.12em] uppercase text-[#F5F0E9]">
              {selectedFinger === 'all'
                ? '3D Atelier · All 5 Nails'
                : `Selected · ${FINGER_META.find((f) => f.id === selectedFinger)?.label} Nail`}
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center gap-2">
              {showCompareToggle && (
                <button
                  type="button"
                  aria-pressed={compareActive}
                  onClick={() => {
                    playCrystalClick();
                    setCompareActive((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] tracking-[0.1em] uppercase transition-colors cursor-pointer ${
                    compareActive
                      ? 'border-[#F5F0E9] bg-[#F5F0E9] text-[#332522]'
                      : 'border-[#F5F0E9]/25 bg-[#231D1B]/88 text-[#F5F0E9] hover:bg-[#F5F0E9] hover:text-[#332522]'
                  }`}
                >
                  <Columns2 className="h-3 w-3" />
                  <span>Before / After</span>
                </button>
              )}

              <button
                type="button"
                aria-pressed={macroZoom}
                onClick={() => {
                  playCrystalClick();
                  setMacroZoom((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] tracking-[0.1em] uppercase transition-colors cursor-pointer ${
                  macroZoom
                    ? 'border-[#F5F0E9] bg-[#F5F0E9] text-[#332522]'
                    : 'border-[#F5F0E9]/25 bg-[#231D1B]/88 text-[#F5F0E9] hover:bg-[#F5F0E9] hover:text-[#332522]'
                }`}
              >
                {macroZoom ? (
                  <ZoomOut className="h-3 w-3" />
                ) : (
                  <ZoomIn className="h-3 w-3" />
                )}
                <span>{macroZoom ? 'Full hand' : 'Zoom on nails'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playCrystalClick();
                  resetViewFnRef.current?.();
                }}
                className="inline-flex items-center gap-1.5 border border-[#F5F0E9]/25 bg-[#231D1B]/88 px-3 py-1.5 text-[11px] tracking-[0.1em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#F5F0E9] hover:text-[#332522] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset view</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Always-Visible Skin Tone Swatch Bar Directly Under 3D Preview */}
      {!cinematicCloseup && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#332522]/15 bg-[#FAF7F2] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] tracking-[0.16em] uppercase text-[#332522]/65">
              Skin tone
            </span>
            <span className="text-[11px] font-medium text-[#332522]">
              {SKIN_TONE_OPTIONS.find((s) => s.id === activeSkinTone)?.label}
            </span>
          </div>

          <div
            className="flex items-center gap-2 py-0.5"
            role="radiogroup"
            aria-label="Select hand skin tone"
          >
            {SKIN_TONE_OPTIONS.map((tone) => {
              const active = activeSkinTone === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`${tone.label} skin tone (${tone.undertone})`}
                  title={`${tone.label} · ${tone.undertone}`}
                  onClick={() => {
                    playCrystalClick();
                    handleSelectSkinTone(tone.id);
                  }}
                  className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                    active
                      ? 'scale-110 border-[#332522] ring-2 ring-[#332522] ring-offset-2 ring-offset-[#FAF7F2]'
                      : 'border-[#332522]/25 hover:scale-110 hover:border-[#332522]/60'
                  }`}
                  style={{ backgroundColor: tone.swatchHex }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Ambiance Mode Selector Bar */}
      {!cinematicCloseup && onChangeAmbiance && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#332522]/15 bg-[#EFE7DC] px-4 py-2">
          <span className="text-[10px] tracking-[0.16em] uppercase text-[#332522]/65">
            Ambiance
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {AMBIANCE_OPTIONS.map((amb) => {
              const active = ambiance === amb.id;
              return (
                <button
                  key={amb.id}
                  type="button"
                  onClick={() => {
                    playCrystalClick();
                    onChangeAmbiance(amb.id);
                  }}
                  title={amb.note}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#332522] text-[#F5F0E9]'
                      : 'border border-[#332522]/15 bg-[#FAF7F2] text-[#332522]/80 hover:border-[#332522]/45'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: amb.swatchHex }}
                    aria-hidden="true"
                  />
                  <span>{amb.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom Interactive Finger Selector Strip */}
      {!cinematicCloseup && onSelectFinger && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#332522]/12 bg-[#FAF7F2] px-4 py-2.5">
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            <button
              type="button"
              onClick={() => {
                playCrystalClick();
                onSelectFinger('all');
              }}
              className={`px-2.5 py-1 text-[11px] tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedFinger === 'all'
                  ? 'bg-[#332522] text-[#F5F0E9]'
                  : 'text-[#332522]/75 hover:text-[#332522]'
              }`}
            >
              All Nails
            </button>
            {FINGER_META.map((f) => {
              const active = selectedFinger === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    playCrystalClick();
                    onSelectFinger(active ? 'all' : f.id);
                  }}
                  className={`px-2.5 py-1 text-[11px] tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#332522] text-[#F5F0E9]'
                      : 'text-[#332522]/75 hover:bg-[#EFE7DC] hover:text-[#332522]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <span className="hidden sm:inline text-[11px] text-[#332522]/55">
            Drag to rotate · Scroll to zoom · Tap nail
          </span>
        </div>
      )}
    </div>
  );
}
