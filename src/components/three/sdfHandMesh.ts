import * as THREE from 'three';
import { FingerId } from '../../types/naile';
import {
  FingerNailAnchor,
  evalFingerDorsalProfile,
  evalFingerRadii,
} from './nailGeometry';

export interface FingerDistalRigFrame {
  id: FingerId;
  virtualRoot: THREE.Vector3;
  quaternion: THREE.Quaternion;
  dipWorld: THREE.Vector3;
  tipWorld: THREE.Vector3;
  anchor: FingerNailAnchor;
}

export interface AnatomicalHandBuildResult {
  geometry: THREE.BufferGeometry;
  distalFrames: Record<FingerId, FingerDistalRigFrame>;
  pickFingerFromLocalPoint: (localPoint: THREE.Vector3) => FingerId;
}

interface FingerSkeletonSpec {
  id: FingerId;
  pts: [
    [number, number, number], // MCP (or CMC for thumb)
    [number, number, number], // PIP (or MCP for thumb)
    [number, number, number], // DIP (or IP for thumb)
    [number, number, number], // Tip apex
  ];
  dorsalHint: [number, number, number];
  rxBase: number;
  rzBase: number;
  nailWidth: number;
  startYNorm?: number;
  endBedYNorm?: number;
  freeEdgeScale?: number;
  isThumb?: boolean;
}

/**
 * Natural Left Hand (dorsal +Z view) matched to the reference photograph:
 * Natural relaxed thumb curve with properly seated 3/4 dorsal nail, organic finger
 * curvature, soft dorsal extensor tendon & knuckle fullness, and slender wrist.
 */
const FINGER_SPECS: FingerSkeletonSpec[] = [
  {
    id: 'thumb',
    pts: [
      [0.24, -0.68, -0.008],
      [0.50, -0.42, 0.008],
      [0.73, -0.22, 0.015],
      [0.92, -0.07, 0.012],
    ],
    dorsalHint: [-0.34, 0.46, 0.82],
    rxBase: 0.118,
    rzBase: 0.105,
    nailWidth: 0.132,
    startYNorm: 0.795,
    endBedYNorm: 0.940,
    freeEdgeScale: 0.65,
    isThumb: true,
  },
  {
    id: 'index',
    pts: [
      [0.24, 0.06, 0.012],
      [0.34, 0.51, 0.020],
      [0.415, 0.82, 0.008],
      [0.475, 1.08, -0.012],
    ],
    dorsalHint: [0.05, 0.09, 0.995],
    rxBase: 0.102,
    rzBase: 0.092,
    nailWidth: 0.128,
    startYNorm: 0.795,
    endBedYNorm: 0.942,
  },
  {
    id: 'middle',
    pts: [
      [0.0, 0.10, 0.018],
      [-0.015, 0.58, 0.024],
      [-0.025, 0.91, 0.012],
      [-0.030, 1.18, -0.008],
    ],
    dorsalHint: [0.0, 0.09, 0.996],
    rxBase: 0.106,
    rzBase: 0.095,
    nailWidth: 0.132,
    startYNorm: 0.795,
    endBedYNorm: 0.942,
  },
  {
    id: 'ring',
    pts: [
      [-0.23, 0.06, 0.012],
      [-0.37, 0.48, 0.020],
      [-0.47, 0.77, 0.008],
      [-0.56, 1.01, -0.012],
    ],
    dorsalHint: [-0.06, 0.09, 0.994],
    rxBase: 0.098,
    rzBase: 0.088,
    nailWidth: 0.122,
    startYNorm: 0.795,
    endBedYNorm: 0.942,
  },
  {
    id: 'little',
    pts: [
      [-0.43, -0.06, -0.014],
      [-0.61, 0.23, 0.004],
      [-0.74, 0.45, -0.006],
      [-0.86, 0.64, -0.022],
    ],
    dorsalHint: [-0.12, 0.10, 0.988],
    rxBase: 0.088,
    rzBase: 0.079,
    nailWidth: 0.108,
    startYNorm: 0.795,
    endBedYNorm: 0.942,
    freeEdgeScale: 0.85,
  },
];

interface CompiledDistalData {
  id: FingerId;
  virtualRootX: number;
  virtualRootY: number;
  virtualRootZ: number;
  rx0: number;
  rx1: number;
  rx2: number;
  ry0: number;
  ry1: number;
  ry2: number;
  rz0: number;
  rz1: number;
  rz2: number;
  virtualFingerLen: number;
  rxBase: number;
  rzBase: number;
  nailWidth: number;
  startYNorm: number;
  endBedYNorm: number;
  mcp: [number, number, number];
  pip: [number, number, number];
  dip: [number, number, number];
  tip: [number, number, number];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isThumb: boolean;
  frame: FingerDistalRigFrame;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function smin(a: number, b: number, k: number): number {
  const h = clamp01(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
}

function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k);
}

function distSegmentSq(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): { distSq: number; h: number; cx: number; cy: number; cz: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const h = lenSq > 1e-8 ? clamp01((apx * abx + apy * aby + apz * abz) / lenSq) : 0;
  const cx = ax + abx * h;
  const cy = ay + aby * h;
  const cz = az + abz * h;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return { distSq: dx * dx + dy * dy + dz * dz, h, cx, cy, cz };
}

function distPointToSegSqScalar(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const h = lenSq > 1e-8 ? clamp01((apx * abx + apy * aby + apz * abz) / lenSq) : 0;
  const dx = apx - abx * h;
  const dy = apy - aby * h;
  const dz = apz - abz * h;
  return dx * dx + dy * dy + dz * dz;
}

function sdCapsuleTapered(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  rA: number,
  rB: number,
  zScale = 1.0
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  const h = lenSq > 1e-8 ? clamp01((apx * abx + apy * aby + apz * abz) / lenSq) : 0;
  const r = rA + (rB - rA) * h;
  const dx = apx - abx * h;
  const dy = apy - aby * h;
  const dz = (apz - abz * h) / zScale;
  return Math.hypot(dx, dy, dz) - r;
}

function sdEllipsoid(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return (k0 * (k0 - 1)) / Math.max(1e-5, k1);
}

function compileDistalData(): CompiledDistalData[] {
  const compiled: CompiledDistalData[] = [];
  const axisXVec = new THREE.Vector3();
  const axisYVec = new THREE.Vector3();
  const axisZVec = new THREE.Vector3();
  const basisMat = new THREE.Matrix4();

  for (const spec of FINGER_SPECS) {
    const [mcp, pip, dip, tip] = spec.pts;
    axisYVec.set(tip[0] - dip[0], tip[1] - dip[1], tip[2] - dip[2]);
    const distalLen = axisYVec.length();
    axisYVec.normalize();

    axisZVec.set(...spec.dorsalHint).normalize();
    axisXVec.crossVectors(axisYVec, axisZVec).normalize();
    axisZVec.crossVectors(axisXVec, axisYVec).normalize();

    basisMat.makeBasis(axisXVec, axisYVec, axisZVec);
    const quat = new THREE.Quaternion().setFromRotationMatrix(basisMat);

    const dipT = 0.68;
    const virtualFingerLen = distalLen / (1.0 - dipT);
    const dipVec = new THREE.Vector3(...dip);
    const tipVec = new THREE.Vector3(...tip);
    const virtualRoot = dipVec.clone().addScaledVector(axisYVec, -dipT * virtualFingerLen);

    const startYNorm = spec.startYNorm ?? 0.745;
    const endBedYNorm = spec.endBedYNorm ?? 0.946;

    const anchor: FingerNailAnchor = {
      fingerLen: virtualFingerLen,
      rxBase: spec.rxBase,
      rzBase: spec.rzBase,
      nailWidth: spec.nailWidth,
      startYNorm,
      endBedYNorm,
      freeEdgeScale: spec.freeEdgeScale ?? 1.0,
    };

    const pad = spec.rxBase * 1.45 + 0.14;
    const minX = Math.min(mcp[0], pip[0], dip[0], tip[0]) - pad;
    const maxX = Math.max(mcp[0], pip[0], dip[0], tip[0]) + pad;
    const minY = Math.min(mcp[1], pip[1], dip[1], tip[1]) - pad;
    const maxY = Math.max(mcp[1], pip[1], dip[1], tip[1]) + pad;
    const minZ = Math.min(mcp[2], pip[2], dip[2], tip[2]) - pad;
    const maxZ = Math.max(mcp[2], pip[2], dip[2], tip[2]) + pad;

    compiled.push({
      id: spec.id,
      virtualRootX: virtualRoot.x,
      virtualRootY: virtualRoot.y,
      virtualRootZ: virtualRoot.z,
      rx0: axisXVec.x,
      rx1: axisXVec.y,
      rx2: axisXVec.z,
      ry0: axisYVec.x,
      ry1: axisYVec.y,
      ry2: axisYVec.z,
      rz0: axisZVec.x,
      rz1: axisZVec.y,
      rz2: axisZVec.z,
      virtualFingerLen,
      rxBase: spec.rxBase,
      rzBase: spec.rzBase,
      nailWidth: spec.nailWidth,
      startYNorm,
      endBedYNorm,
      mcp,
      pip,
      dip,
      tip,
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
      isThumb: Boolean(spec.isThumb),
      frame: {
        id: spec.id,
        virtualRoot,
        quaternion: quat,
        dipWorld: dipVec,
        tipWorld: tipVec,
        anchor,
      },
    });
  }

  return compiled;
}

/**
 * Evaluates seamless continuous signed distance for a distal phalanx segment (t >= 0.55..tip),
 * extending infinitely proximal along the distal axis with zero lower flange cap so blending
 * smoothly into the continuous proximal/middle spline has zero seams or collars.
 */
function evalDistalPhalanxSDF(
  px: number,
  py: number,
  pz: number,
  f: CompiledDistalData
): { dist: number; t: number } {
  const vx = px - f.virtualRootX;
  const vy = py - f.virtualRootY;
  const vz = pz - f.virtualRootZ;

  const lx = vx * f.rx0 + vy * f.rx1 + vz * f.rx2;
  const ly = vx * f.ry0 + vy * f.ry1 + vz * f.ry2;
  const lz = vx * f.rz0 + vy * f.rz1 + vz * f.rz2;

  const L = f.virtualFingerLen;
  const t = ly / L;
  const capStart = 0.855;

  let dBase: number;
  if (t <= capStart) {
    const prof = evalFingerRadii(Math.max(0.45, t), f.rxBase, f.rzBase);
    const rx = Math.max(0.015, prof.rx);
    const rz = Math.max(0.015, prof.rz);
    const dz = lz - prof.zCenter;
    const k0 = Math.hypot(lx / rx, dz / rz);
    const k1 = Math.hypot(lx / (rx * rx), dz / (rz * rz));
    dBase = k0 < 1e-6 ? -Math.min(rx, rz) : (k0 * (k0 - 1)) / Math.max(1e-5, k1);
  } else {
    const domeOriginProf = evalFingerRadii(capStart, f.rxBase, f.rzBase);
    const ryDome = (1.0 - capStart) * L;
    const cyDome = capStart * L;
    const uCap = clamp01((t - capStart) / (1 - capStart));
    const tipSoftDrop = 0.008 * Math.pow(uCap, 1.55);
    const czDome = domeOriginProf.zCenter - tipSoftDrop;
    dBase = sdEllipsoid(
      lx,
      ly,
      lz,
      0,
      cyDome,
      czDome,
      Math.max(0.02, domeOriginProf.rx),
      Math.max(0.02, ryDome),
      Math.max(0.02, domeOriginProf.rz)
    );
  }

  // Subtle cuticle frame & soft bed cradle for flush nail seating
  if (Math.abs(dBase) < 0.04 && t > 0.70 && t < 1.02) {
    const uNailMax = f.nailWidth * 0.5;
    const uSide = Math.min(1.25, Math.abs(lx) / Math.max(0.02, uNailMax));
    const uNail = Math.min(1.0, uSide);
    const cuticleArcT = 0.036 / L;
    const nailStartT = f.startYNorm + Math.pow(uNail, 2.1) * cuticleArcT;

    const dorsalNorm = clamp01(lz / Math.max(0.02, f.rzBase));
    if (dorsalNorm > 0.35) {
      const dorsalEase = smoothstep(0.35, 0.72, dorsalNorm);
      const foldT = nailStartT - 0.014;
      const cuticleRidge =
        -0.0028 *
        Math.exp(-Math.pow((t - foldT) / 0.016, 2)) *
        (1 - smoothstep(0.75, 1.12, uSide));

      const bedSpan =
        smoothstep(nailStartT - 0.004, nailStartT + 0.02, t) *
        (1 - smoothstep(0.87, 0.95, t));
      const innerBed = 1 - smoothstep(0.74, 0.96, uSide);
      const bedRecess = 0.0022 * bedSpan * innerBed;

      dBase += dorsalEase * (cuticleRidge + bedRecess);
    }
  }

  return { dist: dBase, t };
}

/**
 * Evaluates a single smooth, continuous, zero-seam finger SDF from MCP -> PIP -> DIP -> Tip
 * by projecting cleanly onto the multi-segment skeletal polyline with monotonic evalFingerRadii(t).
 */
function evalContinuousFingerSDF(px: number, py: number, pz: number, f: CompiledDistalData): number {
  const mcp = f.mcp;
  const pip = f.pip;
  const dip = f.dip;
  const zScale = f.rzBase / f.rxBase;

  // Segment 0: MCP -> PIP (t in [0.00 .. 0.39])
  const ab0x = pip[0] - mcp[0];
  const ab0y = pip[1] - mcp[1];
  const ab0z = pip[2] - mcp[2];
  const ap0x = px - mcp[0];
  const ap0y = py - mcp[1];
  const ap0z = pz - mcp[2];
  const len0Sq = ab0x * ab0x + ab0y * ab0y + ab0z * ab0z;
  const h0 = len0Sq > 1e-8 ? clamp01((ap0x * ab0x + ap0y * ab0y + ap0z * ab0z) / len0Sq) : 0;
  const dx0 = ap0x - ab0x * h0;
  const dy0 = ap0y - ab0y * h0;
  const dz0 = (ap0z - ab0z * h0) / zScale;
  const distCenter0Sq = dx0 * dx0 + dy0 * dy0 + dz0 * dz0;

  // Segment 1: PIP -> DIP (t in [0.39 .. 0.68])
  const ab1x = dip[0] - pip[0];
  const ab1y = dip[1] - pip[1];
  const ab1z = dip[2] - pip[2];
  const ap1x = px - pip[0];
  const ap1y = py - pip[1];
  const ap1z = pz - pip[2];
  const len1Sq = ab1x * ab1x + ab1y * ab1y + ab1z * ab1z;
  const h1 = len1Sq > 1e-8 ? clamp01((ap1x * ab1x + ap1y * ab1y + ap1z * ab1z) / len1Sq) : 0;
  const dx1 = ap1x - ab1x * h1;
  const dy1 = ap1y - ab1y * h1;
  const dz1 = (ap1z - ab1z * h1) / zScale;
  const distCenter1Sq = dx1 * dx1 + dy1 * dy1 + dz1 * dz1;

  let tPoly: number;
  let distCenter: number;
  if (distCenter0Sq <= distCenter1Sq) {
    tPoly = h0 * 0.39;
    distCenter = Math.sqrt(distCenter0Sq);
  } else {
    tPoly = 0.39 + h1 * 0.29;
    distCenter = Math.sqrt(distCenter1Sq);
  }

  const rShaft = evalFingerRadii(tPoly, f.rxBase, f.rzBase).rx;
  const dProxMid = distCenter - rShaft;

  // Seamless distal phalanx SDF (with aligned axis & rounded apical cap)
  const distal = evalDistalPhalanxSDF(px, py, pz, f);

  // Smooth C1 blend over t in [0.58 .. 0.68] around DIP joint
  const wDistal = smoothstep(0.58, 0.68, distal.t);
  return dProxMid * (1 - wDistal) + distal.dist * wDistal;
}

/**
 * Evaluates full anatomical signed distance of a smooth, well-filled Left Hand matching the reference photo.
 */
function evalFullHandSDF(px: number, py: number, pz: number, fingers: CompiledDistalData[]): number {
  let dBody = 10.0;

  if (py <= 0.48) {
    // 1. Short, proportional human wrist with natural waist & smooth flare into palm
    const wristLower = sdCapsuleTapered(
      px,
      py,
      pz,
      -0.06,
      -1.20,
      -0.012,
      -0.05,
      -0.90,
      -0.002,
      0.302,
      0.285,
      0.55
    );
    const wristUpper = sdCapsuleTapered(
      px,
      py,
      pz,
      -0.05,
      -0.91,
      -0.004,
      -0.03,
      -0.40,
      0.008,
      0.285,
      0.375,
      0.44
    );
    dBody = smin(wristLower, wristUpper, 0.16);

    // 2. Broad, natural dorsal metacarpal cushion matching human palm width/height ratio
    const palmCentral = sdCapsuleTapered(
      px,
      py,
      pz,
      -0.04,
      -0.74,
      0.004,
      -0.02,
      -0.04,
      0.009,
      0.315,
      0.388,
      0.38
    );
    dBody = smin(dBody, palmCentral, 0.22);

    // Outer Ulnar (-X, Little edge) & Radial (+X, Index edge) seamless borders curving into wrist
    const palmUlnar = sdCapsuleTapered(
      px,
      py,
      pz,
      -0.23,
      -0.84,
      -0.006,
      -0.425,
      -0.05,
      -0.014,
      0.128,
      0.114,
      0.66
    );
    const palmRadial = sdCapsuleTapered(
      px,
      py,
      pz,
      0.14,
      -0.80,
      0.002,
      0.20,
      0.04,
      0.010,
      0.124,
      0.104,
      0.66
    );
    dBody = smin(dBody, palmUlnar, 0.18);
    dBody = smin(dBody, palmRadial, 0.19);

    // Full continuous knuckle arch connecting Little (-X) -> Ring -> Middle -> Index (+X)
    const mcpBar1 = sdCapsuleTapered(px, py, pz, -0.43, -0.06, -0.014, -0.23, 0.06, 0.002, 0.092, 0.104, 0.86);
    const mcpBar2 = sdCapsuleTapered(px, py, pz, -0.23, 0.06, 0.002, 0.0, 0.09, 0.005, 0.104, 0.108, 0.86);
    const mcpBar3 = sdCapsuleTapered(px, py, pz, 0.0, 0.09, 0.005, 0.22, 0.06, 0.002, 0.108, 0.094, 0.86);
    dBody = smin(dBody, mcpBar1, 0.17);
    dBody = smin(dBody, mcpBar2, 0.17);
    dBody = smin(dBody, mcpBar3, 0.17);

    // 3. Natural Thenar eminence & graceful sweeping Thumb-Index first web
    const thenarPad = sdEllipsoid(px, py, pz, 0.25, -0.50, -0.016, 0.195, 0.255, 0.142);
    dBody = smin(dBody, thenarPad, 0.16);

    const firstWeb = sdCapsuleTapered(
      px,
      py,
      pz,
      0.48,
      -0.40,
      0.004,
      0.21,
      0.01,
      0.008,
      0.122,
      0.092,
      0.58
    );
    dBody = smin(dBody, firstWeb, 0.17);

    // Smooth curved saddle between Index outer shaft & Thumb inner edge
    const webCarve = sdEllipsoid(px, py, pz, 0.57, -0.06, 0.02, 0.185, 0.225, 0.22);
    dBody = smax(dBody, -webCarve, 0.13);

    // Hypothenar muscular fullness along ulnar (-X) border curving smoothly into wrist
    const hypoPad = sdEllipsoid(px, py, pz, -0.26, -0.44, -0.020, 0.155, 0.275, 0.125);
    dBody = smin(dBody, hypoPad, 0.17);

    // Subtle ulnar wrist contour blending cleanly without bumps
    const ulnarWristContour = sdEllipsoid(px, py, pz, -0.26, -0.92, 0.008, 0.056, 0.078, 0.044);
    dBody = smin(dBody, ulnarWristContour, 0.085);

    // Soft organic dorsal extensor tendons & gentle MCP knuckle cushions
    if (Math.abs(dBody) < 0.06 && py > -0.84 && py < 0.16 && pz > 0.04) {
      const dorsalWeight = smoothstep(0.04, 0.13, pz);
      const tendonSpan = smoothstep(-0.84, -0.52, py) * (1 - smoothstep(0.02, 0.15, py));
      if (tendonSpan > 0.01) {
        let tendonH = 0;
        let knuckleH = 0;
        const wristRoots = [0, 0.035, -0.025, -0.085, -0.145];
        for (let fi = 1; fi <= 4; fi++) {
          const mcp = fingers[fi].mcp;
          const uFan = clamp01((py + 0.84) / (mcp[1] + 0.84));
          const tx = wristRoots[fi] * (1 - uFan) + mcp[0] * uFan;
          const distT = (px - tx) / 0.052;
          tendonH += Math.exp(-distT * distT);

          const distK = Math.hypot((px - mcp[0]) / 0.088, (py - mcp[1]) / 0.082);
          knuckleH += Math.exp(-distK * distK);
        }
        dBody -= (0.0046 * tendonH * tendonSpan + 0.0044 * knuckleH) * dorsalWeight;
      }
    }

    // 4. Full Interdigital Webs between Little-Ring, Ring-Middle, Middle-Index
    const web1 = sdCapsuleTapered(px, py, pz, -0.43, -0.04, -0.01, -0.23, 0.06, 0.0, 0.072, 0.074, 0.80);
    const web2 = sdCapsuleTapered(px, py, pz, -0.22, 0.06, 0.0, 0.0, 0.09, 0.004, 0.076, 0.076, 0.80);
    const web3 = sdCapsuleTapered(px, py, pz, 0.01, 0.09, 0.004, 0.23, 0.06, 0.0, 0.076, 0.074, 0.80);
    dBody = smin(dBody, web1, 0.092);
    dBody = smin(dBody, web2, 0.092);
    dBody = smin(dBody, web3, 0.092);
  }

  // 5. Five Smooth, Continuous, Spline-Swept Fingers (zero knuckle balls or collar steps!)
  let dAll = dBody;
  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    if (
      px < f.minX ||
      px > f.maxX ||
      py < f.minY ||
      py > f.maxY ||
      pz < f.minZ ||
      pz > f.maxZ
    ) {
      continue;
    }
    const dFinger = evalContinuousFingerSDF(px, py, pz, f);
    dAll = smin(dAll, dFinger, f.isThumb ? 0.12 : 0.070);
  }

  // 6. Clean flat-beveled wrist bottom at proportional wrist height
  dAll = smax(dAll, -(py + 1.16), 0.026);

  return dAll;
}

function evalGradient(
  px: number,
  py: number,
  pz: number,
  fingers: CompiledDistalData[],
  out: THREE.Vector3
): void {
  const eps = 0.004;
  const gx =
    evalFullHandSDF(px + eps, py, pz, fingers) -
    evalFullHandSDF(px - eps, py, pz, fingers);
  const gy =
    evalFullHandSDF(px, py + eps, pz, fingers) -
    evalFullHandSDF(px, py - eps, pz, fingers);
  const gz =
    evalFullHandSDF(px, py, pz + eps, fingers) -
    evalFullHandSDF(px, py, pz - eps, fingers);
  out.set(gx, gy, gz);
  const len = out.length();
  if (len > 1e-6) {
    out.multiplyScalar(1 / len);
  } else {
    out.set(0, 0, 1);
  }
}

function computeVertexAnatomicalAttributes(
  px: number,
  py: number,
  pz: number,
  nx: number,
  ny: number,
  nz: number,
  fingers: CompiledDistalData[]
): {
  fingerT: number;
  dorsalFactor: number;
  blushMask: number;
  tendonMask: number;
  veinMask: number;
  creaseEnvelope: number;
  cuticleGlow: number;
  lateralAngle: number;
} {
  let bestDistSq = 1e9;
  let bestFingerIdx = -1;
  let bestT = -1;
  let bestLateral = 0;

  for (let i = 0; i < fingers.length; i++) {
    const f = fingers[i];
    const [mcp, pip, dip, tip] = [f.mcp, f.pip, f.dip, f.tip];

    const s0 = distSegmentSq(px, py, pz, mcp[0], mcp[1], mcp[2], pip[0], pip[1], pip[2]);
    const s1 = distSegmentSq(px, py, pz, pip[0], pip[1], pip[2], dip[0], dip[1], dip[2]);
    const s2 = distSegmentSq(px, py, pz, dip[0], dip[1], dip[2], tip[0], tip[1], tip[2]);

    const t0End = f.isThumb ? 0.36 : 0.40;
    const t1End = 0.68;

    let dSq = s0.distSq;
    let tLocal = s0.h * t0End;
    let cx = s0.cx;
    if (s1.distSq < dSq) {
      dSq = s1.distSq;
      tLocal = t0End + s1.h * (t1End - t0End);
      cx = s1.cx;
    }
    if (s2.distSq < dSq) {
      dSq = s2.distSq;
      tLocal = t1End + s2.h * (1.0 - t1End);
      cx = s2.cx;
    }

    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestFingerIdx = i;
      bestT = tLocal;
      bestLateral = clamp01(Math.abs(px - cx) / Math.max(0.05, f.rxBase)) * (px >= cx ? 1 : -1);
    }
  }

  const onFinger = bestFingerIdx >= 0 && bestDistSq < 0.048;
  const fingerT = onFinger ? bestT : -1.0;

  const dorsalFactor = THREE.MathUtils.clamp(nz * 1.15 + (pz > 0 ? 0.15 : -0.15), -1, 1);
  const dorsalPos = Math.pow(clamp01(dorsalFactor), 1.3);

  let tendonMask = 0;
  let veinMask = 0;
  let mcpKnuckleMask = 0;

  if (py > -0.98 && py < 0.24 && dorsalPos > 0.1) {
    const dorsalSpan = smoothstep(-0.92, -0.58, py) * (1 - smoothstep(0.04, 0.22, py));
    const wristRoots = [0, 0.04, -0.02, -0.08, -0.14];
    for (let fi = 1; fi <= 4; fi++) {
      const mcp = fingers[fi].mcp;
      const uFan = clamp01((py + 0.84) / (mcp[1] + 0.84));
      const tx = wristRoots[fi] * (1 - uFan) + mcp[0] * uFan;
      const distT = (px - tx) / 0.048;
      tendonMask += Math.exp(-distT * distT) * dorsalSpan;

      const distK = Math.hypot((px - mcp[0]) / 0.095, (py - mcp[1]) / 0.095);
      mcpKnuckleMask += Math.exp(-distK * distK);
    }

    // Soft diffused subcutaneous veins beneath dorsal skin
    const veinSpan = smoothstep(-0.98, -0.64, py) * (1 - smoothstep(-0.10, 0.08, py));
    if (veinSpan > 0.01) {
      const vCurve1 = 0.09 + Math.sin(py * 4.4 + 0.3) * 0.032 + (py + 0.45) * 0.06;
      const vCurve2 = -0.08 + Math.cos(py * 5.0 - 0.2) * 0.038 - (py + 0.50) * 0.05;
      const vCurve3 = -0.20 + Math.sin(py * 4.2 + 0.9) * 0.03;

      const dV1 = Math.exp(-Math.pow((px - vCurve1) / 0.042, 2));
      const dV2 = Math.exp(-Math.pow((px - vCurve2) / 0.042, 2));
      const dV3 = Math.exp(-Math.pow((px - vCurve3) / 0.038, 2));

      veinMask = clamp01((dV1 + dV2 + dV3 * 0.65) * 0.65 * veinSpan * dorsalPos);
    }
  }

  let jointBlush = 0;
  let creaseEnvelope = 0;
  let cuticleGlow = 0;

  if (onFinger) {
    const pipBand = Math.exp(-Math.pow((bestT - 0.39) / 0.068, 2));
    const dipBand = Math.exp(-Math.pow((bestT - 0.68) / 0.058, 2));
    const tipBand = smoothstep(0.71, 0.96, bestT);
    const cuticleBand = Math.exp(-Math.pow((bestT - 0.77) / 0.035, 2)) * dorsalPos;

    jointBlush = clamp01((pipBand * 0.45 + dipBand * 0.4 + tipBand * 0.55) * (0.45 + 0.55 * dorsalPos));
    creaseEnvelope = clamp01(
      Math.exp(-Math.pow((bestT - 0.39) / 0.048, 2)) +
        Math.exp(-Math.pow((bestT - 0.68) / 0.042, 2))
    );
    cuticleGlow = cuticleBand;
  } else {
    const wristBand =
      Math.exp(-Math.pow((py + 0.91) / 0.048, 2)) * smoothstep(0.1, -0.5, dorsalFactor);
    const mcpCreaseBand = clamp01(mcpKnuckleMask) * dorsalPos;
    creaseEnvelope = clamp01(wristBand + mcpCreaseBand * 0.65);
  }

  const edgeBlush = smoothstep(0.34, 0.58, Math.abs(px)) * smoothstep(-0.9, 0.1, py) * 0.18;
  const blushMask = clamp01(jointBlush + mcpKnuckleMask * 0.65 * dorsalPos + cuticleGlow * 0.5 + edgeBlush);

  return {
    fingerT,
    dorsalFactor,
    blushMask,
    tendonMask: clamp01(tendonMask) * (ny > -0.9 ? 1 : 0) * (1 - 0.3 * Math.abs(nx)),
    veinMask,
    creaseEnvelope,
    cuticleGlow,
    lateralAngle: bestLateral,
  };
}

interface CachedHandBuffers {
  positions: Float32Array;
  normals: Float32Array;
  skinDataAttr: Float32Array;
  veinProxAttr: Float32Array;
  indices: Uint32Array;
  distalFrames: Record<FingerId, FingerDistalRigFrame>;
  pickFingerFromLocalPoint: (localPoint: THREE.Vector3) => FingerId;
}

let cachedHandBuffers: CachedHandBuffers | null = null;

function createGeometryFromCachedBuffers(cache: CachedHandBuffers): AnatomicalHandBuildResult {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(cache.positions.slice(), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(cache.normals.slice(), 3));
  geometry.setAttribute('aSkinData', new THREE.BufferAttribute(cache.skinDataAttr.slice(), 4));
  geometry.setAttribute('aVeinProx', new THREE.BufferAttribute(cache.veinProxAttr.slice(), 4));
  geometry.setIndex(new THREE.BufferAttribute(cache.indices.slice(), 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return {
    geometry,
    distalFrames: cache.distalFrames,
    pickFingerFromLocalPoint: cache.pickFingerFromLocalPoint,
  };
}

export function buildAnatomicalSDFHand(): AnatomicalHandBuildResult {
  if (cachedHandBuffers) {
    return createGeometryFromCachedBuffers(cachedHandBuffers);
  }
  const compiledFingers = compileDistalData();

  const minX = -1.12;
  const maxX = 1.24;
  const minY = -1.24;
  const maxY = 1.36;
  const minZ = -0.38;
  const maxZ = 0.36;
  const step = 0.0185;

  const nx = Math.ceil((maxX - minX) / step) + 1;
  const ny = Math.ceil((maxY - minY) / step) + 1;
  const nz = Math.ceil((maxZ - minZ) / step) + 1;
  const strideY = nx;
  const strideZ = nx * ny;
  const totalVoxels = nx * ny * nz;

  const field = new Float32Array(totalVoxels);
  field.fill(10.0);

  const C = 3;
  const cnx = Math.ceil(nx / C) + 1;
  const cny = Math.ceil(ny / C) + 1;
  const cnz = Math.ceil(nz / C) + 1;
  const coarseField = new Float32Array(cnx * cny * cnz);

  for (let cz = 0; cz < cnz; cz++) {
    const gz = Math.min(nz - 1, cz * C);
    const pz = minZ + gz * step;
    for (let cy = 0; cy < cny; cy++) {
      const gy = Math.min(ny - 1, cy * C);
      const py = minY + gy * step;
      for (let cx = 0; cx < cnx; cx++) {
        const gx = Math.min(nx - 1, cx * C);
        const px = minX + gx * step;
        coarseField[(cz * cny + cy) * cnx + cx] = evalFullHandSDF(px, py, pz, compiledFingers);
      }
    }
  }

  const bandThreshold = 0.14;
  for (let cz = 0; cz < cnz - 1; cz++) {
    for (let cy = 0; cy < cny - 1; cy++) {
      for (let cx = 0; cx < cnx - 1; cx++) {
        let minVal = 1e9;
        let maxVal = -1e9;
        for (let dz = 0; dz <= 1; dz++) {
          for (let dy = 0; dy <= 1; dy++) {
            for (let dx = 0; dx <= 1; dx++) {
              const v = coarseField[((cz + dz) * cny + (cy + dy)) * cnx + (cx + dx)];
              if (v < minVal) minVal = v;
              if (v > maxVal) maxVal = v;
            }
          }
        }

        const nearSurface = minVal < bandThreshold && maxVal > -bandThreshold;
        const zStart = cz * C;
        const yStart = cy * C;
        const xStart = cx * C;
        const zEnd = Math.min(nz, zStart + C + 1);
        const yEnd = Math.min(ny, yStart + C + 1);
        const xEnd = Math.min(nx, xStart + C + 1);

        if (nearSurface) {
          for (let gz = zStart; gz < zEnd; gz++) {
            const pz = minZ + gz * step;
            for (let gy = yStart; gy < yEnd; gy++) {
              const py = minY + gy * step;
              const baseIdx = gz * strideZ + gy * strideY;
              for (let gx = xStart; gx < xEnd; gx++) {
                const idx = baseIdx + gx;
                if (field[idx] === 10.0) {
                  field[idx] = evalFullHandSDF(minX + gx * step, py, pz, compiledFingers);
                }
              }
            }
          }
        } else if (maxVal < 0) {
          for (let gz = zStart; gz < zEnd; gz++) {
            for (let gy = yStart; gy < yEnd; gy++) {
              const baseIdx = gz * strideZ + gy * strideY;
              for (let gx = xStart; gx < xEnd; gx++) {
                if (field[baseIdx + gx] === 10.0) field[baseIdx + gx] = -1.0;
              }
            }
          }
        }
      }
    }
  }

  const cellVert = new Int32Array(totalVoxels);
  cellVert.fill(-1);

  const positionsList: number[] = [];
  const cornerVals = new Float32Array(8);
  const cubeOffsets = [
    0,
    1,
    strideY,
    strideY + 1,
    strideZ,
    strideZ + 1,
    strideZ + strideY,
    strideZ + strideY + 1,
  ];
  const cornerCoords: [number, number, number][] = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
    [0, 0, 1],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
  ];
  const cubeEdges: [number, number][] = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];

  for (let gz = 0; gz < nz - 1; gz++) {
    for (let gy = 0; gy < ny - 1; gy++) {
      for (let gx = 0; gx < nx - 1; gx++) {
        const base = gz * strideZ + gy * strideY + gx;
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const val = field[base + cubeOffsets[c]];
          cornerVals[c] = val;
          if (val < 0) mask |= 1 << c;
        }

        if (mask === 0 || mask === 255) continue;

        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;

        for (let e = 0; e < 12; e++) {
          const [c0, c1] = cubeEdges[e];
          const v0 = cornerVals[c0];
          const v1 = cornerVals[c1];
          if ((v0 < 0) === (v1 < 0)) continue;

          const denom = v0 - v1;
          const t = Math.abs(denom) > 1e-7 ? v0 / denom : 0.5;
          const p0 = cornerCoords[c0];
          const p1 = cornerCoords[c1];
          sx += p0[0] + (p1[0] - p0[0]) * t;
          sy += p0[1] + (p1[1] - p0[1]) * t;
          sz += p0[2] + (p1[2] - p0[2]) * t;
          count++;
        }

        if (count > 0) {
          const vIdx = positionsList.length / 3;
          cellVert[base] = vIdx;
          positionsList.push(
            minX + (gx + sx / count) * step,
            minY + (gy + sy / count) * step,
            minZ + (gz + sz / count) * step
          );
        }
      }
    }
  }

  const indicesList: number[] = [];
  for (let gz = 1; gz < nz - 1; gz++) {
    for (let gy = 1; gy < ny - 1; gy++) {
      for (let gx = 1; gx < nx - 1; gx++) {
        const base = gz * strideZ + gy * strideY + gx;
        const v0 = field[base];

        const vx = field[base + 1];
        if ((v0 < 0) !== (vx < 0)) {
          const a = cellVert[base - strideY - strideZ];
          const b = cellVert[base - strideZ];
          const c = cellVert[base];
          const d = cellVert[base - strideY];
          if (a >= 0 && b >= 0 && c >= 0 && d >= 0) {
            if (v0 < 0) {
              indicesList.push(a, b, c, a, c, d);
            } else {
              indicesList.push(a, c, b, a, d, c);
            }
          }
        }

        const vy = field[base + strideY];
        if ((v0 < 0) !== (vy < 0)) {
          const a = cellVert[base - 1 - strideZ];
          const b = cellVert[base - 1];
          const c = cellVert[base];
          const d = cellVert[base - strideZ];
          if (a >= 0 && b >= 0 && c >= 0 && d >= 0) {
            if (v0 < 0) {
              indicesList.push(a, b, c, a, c, d);
            } else {
              indicesList.push(a, c, b, a, d, c);
            }
          }
        }

        const vz = field[base + strideZ];
        if ((v0 < 0) !== (vz < 0)) {
          const a = cellVert[base - 1 - strideY];
          const b = cellVert[base - strideY];
          const c = cellVert[base];
          const d = cellVert[base - 1];
          if (a >= 0 && b >= 0 && c >= 0 && d >= 0) {
            if (v0 < 0) {
              indicesList.push(a, b, c, a, c, d);
            } else {
              indicesList.push(a, c, b, a, d, c);
            }
          }
        }
      }
    }
  }

  const vertCount = positionsList.length / 3;
  const positions = new Float32Array(positionsList);
  const indices = new Uint32Array(indicesList);

  const adjLists: number[][] = new Array(vertCount);
  for (let i = 0; i < vertCount; i++) adjLists[i] = [];

  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i];
    const i1 = indices[i + 1];
    const i2 = indices[i + 2];
    adjLists[i0].push(i1, i2);
    adjLists[i1].push(i0, i2);
    adjLists[i2].push(i0, i1);
  }

  const tempPos = new Float32Array(positions.length);
  const smoothStep = (factor: number) => {
    for (let i = 0; i < vertCount; i++) {
      const nbrs = adjLists[i];
      if (nbrs.length === 0) {
        tempPos[i * 3] = positions[i * 3];
        tempPos[i * 3 + 1] = positions[i * 3 + 1];
        tempPos[i * 3 + 2] = positions[i * 3 + 2];
        continue;
      }
      let ax = 0;
      let ay = 0;
      let az = 0;
      for (let k = 0; k < nbrs.length; k++) {
        const ni = nbrs[k] * 3;
        ax += positions[ni];
        ay += positions[ni + 1];
        az += positions[ni + 2];
      }
      const inv = 1 / nbrs.length;
      const px = positions[i * 3];
      const py = positions[i * 3 + 1];
      const pz = positions[i * 3 + 2];
      tempPos[i * 3] = px + factor * (ax * inv - px);
      tempPos[i * 3 + 1] = py + factor * (ay * inv - py);
      tempPos[i * 3 + 2] = pz + factor * (az * inv - pz);
    }
    positions.set(tempPos);
  };

  for (let pass = 0; pass < 4; pass++) {
    smoothStep(0.48);
    smoothStep(-0.5);
  }

  const grad = new THREE.Vector3();
  const normals = new Float32Array(vertCount * 3);
  const skinDataAttr = new Float32Array(vertCount * 4);
  const veinProxAttr = new Float32Array(vertCount * 4);

  for (let i = 0; i < vertCount; i++) {
    let px = positions[i * 3];
    let py = positions[i * 3 + 1];
    let pz = positions[i * 3 + 2];

    for (let fi = 0; fi < compiledFingers.length; fi++) {
      const f = compiledFingers[fi];
      const dip = f.dip;
      const tip = f.tip;
      const dSq = distPointToSegSqScalar(px, py, pz, dip[0], dip[1], dip[2], tip[0], tip[1], tip[2]);
      if (dSq < 0.045) {
        const distalEval = evalDistalPhalanxSDF(px, py, pz, f);
        const snapWeight = smoothstep(0.66, 0.74, distalEval.t);
        if (snapWeight > 0.01) {
          for (let iter = 0; iter < 2; iter++) {
            const cur = evalDistalPhalanxSDF(px, py, pz, f);
            if (Math.abs(cur.dist) > 0.0003) {
              evalGradient(px, py, pz, compiledFingers, grad);
              const move = THREE.MathUtils.clamp(cur.dist * 0.8 * snapWeight, -0.010, 0.010);
              px -= grad.x * move;
              py -= grad.y * move;
              pz -= grad.z * move;
            }
          }
          positions[i * 3] = px;
          positions[i * 3 + 1] = py;
          positions[i * 3 + 2] = pz;
        }
        break;
      }
    }

    evalGradient(px, py, pz, compiledFingers, grad);
    if (py < -1.145) {
      grad.set(0, -1, 0);
    }

    normals[i * 3] = grad.x;
    normals[i * 3 + 1] = grad.y;
    normals[i * 3 + 2] = grad.z;

    const meta = computeVertexAnatomicalAttributes(
      px,
      py,
      pz,
      grad.x,
      grad.y,
      grad.z,
      compiledFingers
    );
    const i4 = i * 4;
    skinDataAttr[i4] = meta.fingerT;
    skinDataAttr[i4 + 1] = meta.dorsalFactor;
    skinDataAttr[i4 + 2] = meta.blushMask;
    skinDataAttr[i4 + 3] = meta.tendonMask;

    veinProxAttr[i4] = meta.veinMask;
    veinProxAttr[i4 + 1] = meta.creaseEnvelope;
    veinProxAttr[i4 + 2] = meta.cuticleGlow;
    veinProxAttr[i4 + 3] = meta.lateralAngle;
  }

  const distalFrames = {} as Record<FingerId, FingerDistalRigFrame>;
  for (const f of compiledFingers) {
    distalFrames[f.id] = f.frame;
  }

  const pickFingerFromLocalPoint = (localPoint: THREE.Vector3): FingerId => {
    let bestId: FingerId = 'middle';
    let bestDistSq = 1e9;
    const px = localPoint.x;
    const py = localPoint.y;
    const pz = localPoint.z;

    for (const f of compiledFingers) {
      const d0 = distPointToSegSqScalar(px, py, pz, f.mcp[0], f.mcp[1], f.mcp[2], f.pip[0], f.pip[1], f.pip[2]);
      const d1 = distPointToSegSqScalar(px, py, pz, f.pip[0], f.pip[1], f.pip[2], f.dip[0], f.dip[1], f.dip[2]);
      const d2 = distPointToSegSqScalar(px, py, pz, f.dip[0], f.dip[1], f.dip[2], f.tip[0], f.tip[1], f.tip[2]);
      const d = Math.min(d0, d1, d2);
      if (d < bestDistSq) {
        bestDistSq = d;
        bestId = f.id;
      }
    }
    return bestId;
  };

  cachedHandBuffers = {
    positions,
    normals,
    skinDataAttr,
    veinProxAttr,
    indices,
    distalFrames,
    pickFingerFromLocalPoint,
  };

  return createGeometryFromCachedBuffers(cachedHandBuffers);
}
