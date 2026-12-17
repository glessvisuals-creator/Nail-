import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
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
  ShapeWeights,
  createParametricNailGeometry,
  evaluateNailSurfaceOnFinger,
  updateParametricNailGeometry,
} from './three/nailGeometry';
import {
  NailTextureBundle,
  createBareNailBundle,
  createNailTextureBundle,
  createTriplanarDermalTextures,
} from './three/nailTextures';
import { buildAnatomicalSDFHand } from './three/sdfHandMesh';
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

function applyPhotorealSkinShader(
  mat: THREE.MeshPhysicalMaterial,
  uniforms: {
    uDermalAlbedo: { value: THREE.Texture };
    uDermalNormal: { value: THREE.Texture };
    uDermalRough: { value: THREE.Texture };
    uSkinSubsurface: { value: THREE.Color };
  }
) {
  mat.customProgramCacheKey = () => 'naile-sdf-photoreal-skin-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDermalAlbedo = uniforms.uDermalAlbedo;
    shader.uniforms.uDermalNormal = uniforms.uDermalNormal;
    shader.uniforms.uDermalRough = uniforms.uDermalRough;
    shader.uniforms.uSkinSubsurface = uniforms.uSkinSubsurface;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aSkinData;
        attribute vec4 aVeinProx;
        varying vec4 vSkinData;
        varying vec4 vVeinProx;
        varying vec3 vHandLocalPos;
        varying vec3 vHandLocalNorm;
        varying vec3 vViewAxisX;
        varying vec3 vViewAxisY;
        varying vec3 vViewAxisZ;
        varying vec3 vSkinViewNormal;
        varying vec3 vSkinViewDir;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSkinData = aSkinData;
        vVeinProx = aVeinProx;
        vHandLocalPos = position;
        vHandLocalNorm = normalize(normal);`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vViewAxisX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
        vViewAxisY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
        vViewAxisZ = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
        vSkinViewDir = normalize(-mvPosition.xyz);
        vSkinViewNormal = normalize(normalMatrix * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uDermalAlbedo;
        uniform sampler2D uDermalNormal;
        uniform sampler2D uDermalRough;
        uniform vec3 uSkinSubsurface;
        varying vec4 vSkinData;
        varying vec4 vVeinProx;
        varying vec3 vHandLocalPos;
        varying vec3 vHandLocalNorm;
        varying vec3 vViewAxisX;
        varying vec3 vViewAxisY;
        varying vec3 vViewAxisZ;
        varying vec3 vSkinViewNormal;
        varying vec3 vSkinViewDir;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 triW = pow(abs(normalize(vHandLocalNorm)), vec3(4.0));
        triW /= max(dot(triW, vec3(1.0)), 0.0001);
        vec3 triPos = vHandLocalPos * 2.65;
        vec3 dermAlbedo =
          texture2D(uDermalAlbedo, triPos.zy).rgb * triW.x +
          texture2D(uDermalAlbedo, triPos.xz).rgb * triW.y +
          texture2D(uDermalAlbedo, triPos.xy).rgb * triW.z;

        float skinLum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        dermAlbedo = mix(vec3(1.0), dermAlbedo, 0.88 + 0.12 * smoothstep(0.04, 0.65, skinLum));
        diffuseColor.rgb *= dermAlbedo;

        // Subtle subcutaneous dorsal branching veins (soft diffused venous tint)
        float veinStrength = vVeinProx.x * (0.11 + 0.22 * smoothstep(0.04, 0.65, skinLum));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.79, 0.88, 0.92), veinStrength);

        // Soft warm hemoglobin blush over knuckles, cuticles & fingertips
        vec3 blushTint = diffuseColor.rgb * vec3(1.07, 0.88, 0.85) + vec3(0.025, 0.006, 0.003) * skinLum;
        diffuseColor.rgb = mix(diffuseColor.rgb, blushTint, clamp(vSkinData.z * 0.55, 0.0, 0.55));

        // Delicate palmar skin tone softening on palm/finger underside
        float palmUnder = smoothstep(-0.1, -0.75, vSkinData.y);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.08, 1.03, 1.01), palmUnder);

        // Organic curved dorsal & palmar joint folds + authentic palmar/wrist creases
        float fT = vSkinData.x;
        float creaseAO = 0.0;
        float creaseJitter = (dermAlbedo.r - 0.98) * 0.08;
        float latSq = vVeinProx.w * vVeinProx.w;
        float dorsalMask = smoothstep(-0.08, 0.32, vSkinData.y);
        float palmarFingerMask = smoothstep(-0.10, -0.45, vSkinData.y);

        if (fT > 0.0 && vVeinProx.y > 0.02) {
          float archT = fT - 0.011 * (1.0 - latSq) + creaseJitter * 0.06;
          float pipEnv = exp(-pow((archT - 0.39) / 0.032, 2.0)) * (1.0 - 0.45 * latSq);
          float dipEnv = exp(-pow((archT - 0.68) / 0.024, 2.0)) * (1.0 - 0.45 * latSq);
          float pipLines = (exp(-pow((archT - 0.376) / 0.0045, 2.0)) * 0.75 +
                            exp(-pow((archT - 0.392) / 0.0050, 2.0)) +
                            exp(-pow((archT - 0.408) / 0.0045, 2.0)) * 0.70) * dorsalMask;
          float dipLines = (exp(-pow((archT - 0.672) / 0.0042, 2.0)) * 0.85 +
                            exp(-pow((archT - 0.688) / 0.0045, 2.0)) * 0.90) * dorsalMask;
          float palmarJointLines = (exp(-pow((fT - 0.055) / 0.007, 2.0)) * 0.85 +
                                    exp(-pow((fT - 0.39) / 0.006, 2.0)) +
                                    exp(-pow((fT - 0.68) / 0.0055, 2.0)) * 0.85) * palmarFingerMask;
          creaseAO = (pipLines * 0.075 + dipLines * 0.062 + palmarJointLines * 0.095 + (pipEnv + dipEnv) * 0.018 * dorsalMask) * vVeinProx.y;
        }

        // Authentic palmar life line, head line, heart line & wrist flexion creases when rotated to palm
        float palmLineMask = 0.0;
        if (fT < 0.16) {
          float pSide = smoothstep(-0.14, -0.56, vSkinData.y) * (1.0 - smoothstep(0.04, 0.16, fT));
          if (pSide > 0.01) {
            float px = vHandLocalPos.x;
            float py = vHandLocalPos.y;
            float palmSpan = smoothstep(-0.92, -0.70, py) * (1.0 - smoothstep(-0.02, 0.10, py));
            // Life line curving around thumb thenar pad (+X)
            float lifeTargetX = 0.26 - 0.22 * smoothstep(-0.14, -0.74, py) + creaseJitter * 0.12;
            float lifeLine = exp(-pow((px - lifeTargetX) / 0.014, 2.0)) * smoothstep(-0.78, -0.60, py) * (1.0 - smoothstep(-0.20, -0.06, py));
            // Head line crossing mid-palm
            float headTargetY = -0.17 - 0.09 * smoothstep(-0.28, 0.22, px) + creaseJitter * 0.08;
            float headLine = exp(-pow((py - headTargetY) / 0.013, 2.0)) * smoothstep(-0.34, -0.16, px) * (1.0 - smoothstep(0.14, 0.28, px));
            // Heart line across upper palm
            float heartTargetY = -0.04 - 0.08 * smoothstep(0.18, -0.34, px) + creaseJitter * 0.08;
            float heartLine = exp(-pow((py - heartTargetY) / 0.012, 2.0)) * smoothstep(-0.38, -0.22, px) * (1.0 - smoothstep(0.06, 0.22, px));
            // Wrist flexion creases
            float wristCrease = exp(-pow((py + 0.89) / 0.012, 2.0)) + exp(-pow((py + 0.94) / 0.012, 2.0)) * 0.85;
            palmLineMask = (clamp(lifeLine + headLine + heartLine, 0.0, 1.1) * palmSpan + wristCrease * 0.8) * pSide;
            creaseAO += palmLineMask * 0.095;
          }
        }
        diffuseColor.rgb *= (1.0 - clamp(creaseAO, 0.0, 0.18));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        vec3 rTriW = pow(abs(normalize(vHandLocalNorm)), vec3(4.0));
        rTriW /= max(dot(rTriW, vec3(1.0)), 0.0001);
        vec3 rPos = vHandLocalPos * 2.65;
        float dermRough =
          texture2D(uDermalRough, rPos.zy).r * rTriW.x +
          texture2D(uDermalRough, rPos.xz).r * rTriW.y +
          texture2D(uDermalRough, rPos.xy).r * rTriW.z;
        float zoneGloss = vSkinData.z * 0.025 + vVeinProx.z * 0.035 + vSkinData.w * 0.015;
        roughnessFactor = clamp(dermRough - zoneGloss, 0.70, 0.93);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 nTriW = pow(abs(normalize(vHandLocalNorm)), vec3(4.0));
        nTriW /= max(dot(nTriW, vec3(1.0)), 0.0001);
        vec3 nPos = vHandLocalPos * 2.65;
        vec3 tX = texture2D(uDermalNormal, nPos.zy).xyz * 2.0 - 1.0;
        vec3 tY = texture2D(uDermalNormal, nPos.xz).xyz * 2.0 - 1.0;
        vec3 tZ = texture2D(uDermalNormal, nPos.xy).xyz * 2.0 - 1.0;

        vec3 microBumpLocal =
          vec3(0.0, tX.y, tX.x) * nTriW.x +
          vec3(tY.x, 0.0, tY.y) * nTriW.y +
          vec3(tZ.x, tZ.y, 0.0) * nTriW.z;

        float creaseDx = 0.0;
        float creaseDy = 0.0;
        if (vSkinData.x > 0.0 && vVeinProx.y > 0.02) {
          float latSq2 = vVeinProx.w * vVeinProx.w;
          float archT2 = vSkinData.x - 0.011 * (1.0 - latSq2);
          float dMask2 = smoothstep(0.05, 0.40, vSkinData.y);
          float pipSlope = ((archT2 - 0.376) / 0.0045) * exp(-pow((archT2 - 0.376) / 0.0045, 2.0)) * 0.20 +
                           ((archT2 - 0.392) / 0.0050) * exp(-pow((archT2 - 0.392) / 0.0050, 2.0)) * 0.28 +
                           ((archT2 - 0.408) / 0.0045) * exp(-pow((archT2 - 0.408) / 0.0045, 2.0)) * 0.18;
          float dipSlope = ((archT2 - 0.672) / 0.0042) * exp(-pow((archT2 - 0.672) / 0.0042, 2.0)) * 0.20 +
                           ((archT2 - 0.688) / 0.0045) * exp(-pow((archT2 - 0.688) / 0.0045, 2.0)) * 0.22;
          creaseDy = (pipSlope + dipSlope) * (1.0 - 0.45 * latSq2) * dMask2;
        }
        if (vSkinData.x < 0.16) {
          float pSide2 = smoothstep(-0.14, -0.56, vSkinData.y) * (1.0 - smoothstep(0.04, 0.16, vSkinData.x));
          if (pSide2 > 0.01) {
            float px2 = vHandLocalPos.x;
            float py2 = vHandLocalPos.y;
            float pSpan2 = smoothstep(-0.92, -0.70, py2) * (1.0 - smoothstep(-0.02, 0.10, py2));
            float lifeX2 = 0.26 - 0.22 * smoothstep(-0.14, -0.74, py2);
            float headY2 = -0.17 - 0.09 * smoothstep(-0.28, 0.22, px2);
            float heartY2 = -0.04 - 0.08 * smoothstep(0.18, -0.34, px2);
            creaseDx += ((px2 - lifeX2) / 0.014) * exp(-pow((px2 - lifeX2) / 0.014, 2.0)) * smoothstep(-0.78, -0.60, py2) * (1.0 - smoothstep(-0.20, -0.06, py2)) * pSpan2 * 0.28 * pSide2;
            creaseDy += (((py2 - headY2) / 0.013) * exp(-pow((py2 - headY2) / 0.013, 2.0)) * smoothstep(-0.34, -0.16, px2) * (1.0 - smoothstep(0.14, 0.28, px2)) * pSpan2 +
                         ((py2 - heartY2) / 0.012) * exp(-pow((py2 - heartY2) / 0.012, 2.0)) * smoothstep(-0.38, -0.22, px2) * (1.0 - smoothstep(0.06, 0.22, px2)) * pSpan2 +
                         (((py2 + 0.89) / 0.012) * exp(-pow((py2 + 0.89) / 0.012, 2.0)) + ((py2 + 0.94) / 0.012) * exp(-pow((py2 + 0.94) / 0.012, 2.0)) * 0.85) * 0.8) * 0.26 * pSide2;
          }
        }

        vec3 totalBumpLocal = microBumpLocal * 0.95 + vec3(creaseDx, creaseDy, 0.0);
        normal = normalize(normal + vViewAxisX * totalBumpLocal.x + vViewAxisY * totalBumpLocal.y + vViewAxisZ * totalBumpLocal.z);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 sN = normalize(vSkinViewNormal);
        vec3 sV = normalize(vSkinViewDir);
        float sNdotV = max(dot(sN, sV), 0.0);
        float sRim = pow(1.0 - sNdotV, 2.2);
        float directLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
        float terminator = smoothstep(0.0, 0.28, directLum) * (1.0 - smoothstep(0.28, 0.88, directLum));
        vec3 scatterCol = uSkinSubsurface * (diffuseColor.rgb + vec3(0.065, 0.028, 0.018));
        reflectedLight.directDiffuse += scatterCol * (0.20 * terminator + 0.14 * sRim);
        reflectedLight.indirectDiffuse += uSkinSubsurface * diffuseColor.rgb * 0.11;`
      );
  };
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

    // Default Camera View: Straight-on dorsal Left Hand portrait matching the reference image,
    // wrist resting cleanly along the bottom frame edge.
    const camera = new THREE.PerspectiveCamera(
      cinematicCloseup ? 32 : 38,
      canvasWidth / canvasHeight,
      0.1,
      38
    );
    const defaultCameraPos = cinematicCloseup
      ? new THREE.Vector3(-0.04, 0.82, 2.15)
      : new THREE.Vector3(0.04, 0.05, 3.84);
    const defaultTarget = cinematicCloseup
      ? new THREE.Vector3(-0.06, 0.72, 0.02)
      : new THREE.Vector3(0.02, 0.05, 0.0);

    const macroCameraPos = new THREE.Vector3(-0.04, 0.65, 2.28);
    const macroTarget = new THREE.Vector3(-0.06, 0.60, 0.02);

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
    const _pickLocal = new THREE.Vector3();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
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

    // 4. Salon Studio Softbox + Skin-Neutral Key/Fill + Ambiance Rim
    let studioSoftbox: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      studioSoftbox = new THREE.RectAreaLight('#FFFBF6', 0.68, 2.6, 2.0);
      studioSoftbox.position.set(-1.5, 2.6, 2.5);
      studioSoftbox.lookAt(-0.04, 0.25, 0.0);
      scene.add(studioSoftbox);
    }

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
      initPreset.spotIntensity * 0.42,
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
    controls.minDistance = 3.2;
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
      controls.minDistance = 3.2;
      controls.maxDistance = 6.45;
      controls.minAzimuthAngle = defaultSpherical.theta - maxAzimuthDelta;
      controls.maxAzimuthAngle = defaultSpherical.theta + maxAzimuthDelta;
      controls.minPolarAngle = Math.max(0.2, defaultSpherical.phi - maxPolarDelta);
      controls.maxPolarAngle = Math.min(Math.PI * 0.64, defaultSpherical.phi + maxPolarDelta);
      controls.target.copy(defaultTarget);
      camera.position.copy(defaultCameraPos);
      controls.update();
    };

    // 6. Clean Studio Hand Group (no plinth disc distracting beneath the wrist)
    const studioGroup = new THREE.Group();
    scene.add(studioGroup);

    // 7. Upright Dorsal Left Hand Pivot (+Y up, +Z dorsal back facing camera)
    const handPivot = new THREE.Group();
    handPivot.position.set(0, 0.02, 0);
    handPivot.rotation.set(0.0, 0, 0);
    studioGroup.add(handPivot);

    const initSkinPreset =
      SKIN_TONE_OPTIONS.find((s) => s.id === skinToneRef.current) || SKIN_TONE_OPTIONS[1];

    const dermalTex = createTriplanarDermalTextures(maxAnisotropy);
    const bareNailBundle = createBareNailBundle(maxAnisotropy);

    const skinShaderUniforms = {
      uDermalAlbedo: { value: dermalTex.colorMap },
      uDermalNormal: { value: dermalTex.normalMap },
      uDermalRough: { value: dermalTex.roughnessMap },
      uSkinSubsurface: {
        value: new THREE.Color(initSkinPreset.sheenHex).lerp(new THREE.Color('#D9624E'), 0.36),
      },
    };

    // Unified photorealistic dermal PBR material (dry matte-satin pores + skin grain + SSS, zero plastic shine)
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(initSkinPreset.skinHex),
      roughness: 1.0,
      metalness: 0.0,
      specularIntensity: 0.08,
      ior: 1.32,
      sheen: 0.18,
      sheenRoughness: 0.94,
      sheenColor: new THREE.Color(initSkinPreset.sheenHex),
      clearcoat: 0.0,
      clearcoatRoughness: 1.0,
      envMapIntensity: 0.04,
    });
    applyPhotorealSkinShader(skinMat, skinShaderUniforms);

    // Natural unpainted keratin nail material for Before / After comparison
    const bareNailMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E6C5BC').lerp(new THREE.Color(initSkinPreset.skinHex), 0.32),
      map: bareNailBundle.colorMap,
      normalMap: bareNailBundle.normalMap,
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughness: 0.26,
      metalness: 0.0,
      clearcoat: 0.46,
      clearcoatRoughness: 0.18,
      sheen: 0.16,
      sheenRoughness: 0.38,
      sheenColor: new THREE.Color('#F7E2DB'),
      envMapIntensity: 0.56,
    });

    // Build seamless single-piece anatomical human hand sculpture
    const handBuild = buildAnatomicalSDFHand();
    const handMesh = new THREE.Mesh(handBuild.geometry, skinMat);
    handMesh.castShadow = true;
    handMesh.receiveShadow = true;
    handPivot.add(handMesh);

    // Fallback dummy 1x1 texture for uPrevMap before first texture swap
    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.colorSpace = THREE.SRGBColorSpace;
    dummyTex.needsUpdate = true;

    // Shared 3D attachment geometries & materials
    const crystalGeo = new THREE.OctahedronGeometry(0.019, 0);
    const crystalBeadGeo = new THREE.SphereGeometry(0.0058, 12, 10);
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

    const reliefDropGeo = new THREE.SphereGeometry(0.025, 22, 18);
    reliefDropGeo.scale(0.85, 1.48, 0.45);
    const reliefWaveGeo = new THREE.TorusGeometry(0.038, 0.0082, 14, 32, Math.PI * 0.95);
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

    // 8. Five Anatomically Anchored Parametric Nails Seated Flushly on the Unified SDF Hand
    const rigs: Record<FingerId, FingerRig> = {} as Record<FingerId, FingerRig>;
    const pickableMeshes: THREE.Object3D[] = [handMesh];
    const bareOvalWeights = makeWeights('oval');

    for (const id of FINGER_IDS) {
      const distalFrame = handBuild.distalFrames[id];
      const initCfg = perNailRef.current[id];

      const group = new THREE.Group();
      group.position.copy(distalFrame.virtualRoot);
      group.quaternion.copy(distalFrame.quaternion);
      handPivot.add(group);

      const anchor: FingerNailAnchor = distalFrame.anchor;

      const initWeights = makeWeights(initCfg.shape);
      const initFreeEdge = LENGTH_FREE_EDGE[initCfg.length];
      const nailGeo = createParametricNailGeometry(initWeights, initFreeEdge, anchor);

      const bareNailGeo = createParametricNailGeometry(bareOvalWeights, 0.048, anchor);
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
        let canPick = false;
        if (hits.length > 0) {
          if (hits[0].object !== handMesh) {
            canPick = true;
          } else {
            handPivot.worldToLocal(_pickLocal.copy(hits[0].point));
            canPick = _pickLocal.y > -0.66;
          }
        }
        renderer.domElement.style.cursor = canPick ? 'pointer' : 'grab';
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
        let fingerId = hits[0].object.userData.fingerId as FingerId | undefined;
        if (!fingerId && hits[0].object === handMesh) {
          handPivot.worldToLocal(_pickLocal.copy(hits[0].point));
          if (_pickLocal.y > -0.66) {
            fingerId = handBuild.pickFingerFromLocalPoint(_pickLocal);
          }
        }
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
      _targetColorB.lerp(_targetColorA.set('#D65240'), 0.30);
      skinShaderUniforms.uSkinSubsurface.value.lerp(_targetColorB, skinFactor);
      _targetColorA.set(activeSkin.skinHex);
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
        activePreset.spotIntensity * 0.42,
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
        const targetRotY = -0.12 + sp * 0.24 + Math.sin(elapsed * 0.35) * 0.03;
        const targetPosY = 0.02 + Math.sin(elapsed * 0.4) * 0.02;
        studioGroup.rotation.y = THREE.MathUtils.damp(studioGroup.rotation.y, targetRotY, 4.0, delta);
        handPivot.position.y = THREE.MathUtils.damp(handPivot.position.y, targetPosY, 4.0, delta);
      } else if (!userInteracted) {
        studioGroup.rotation.y = Math.sin(elapsed * 0.35) * 0.035;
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

        controls.minDistance = activeMacro ? 1.85 : 3.2;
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

      handBuild.geometry.dispose();
      skinMat.dispose();
      bareNailMat.dispose();
      dermalTex.colorMap.dispose();
      dermalTex.normalMap.dispose();
      dermalTex.roughnessMap.dispose();
      bareNailBundle.colorMap.dispose();
      bareNailBundle.normalMap.dispose();
      if (studioSoftbox) {
        studioSoftbox.dispose();
      }
      backdropGeo.dispose();
      backdropMat.dispose();
      dummyTex.dispose();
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
