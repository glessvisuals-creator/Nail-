import * as THREE from 'three';
import { NailLength, NailShape } from '../../types/naile';

export const NAIL_U_SEGS = 44;
export const NAIL_V_SEGS = 44;

export type ShapeWeights = Record<NailShape, number>;

// Calibrated free-edge extensions scaled proportionally to natural human fingertips
export const LENGTH_FREE_EDGE: Record<NailLength, number> = {
  short: 0.048,
  medium: 0.105,
  long: 0.185,
  'extra-long': 0.285,
};

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates anatomical finger cross-section radii (rx, rz) and centerline (zCenter)
 * at longitudinal parameter t in [0, 1], ending in a smooth closed fingertip dome.
 * Shared identically by the unified SDF hand mesh and all parametric nail plates.
 */
export function evalFingerRadii(
  t: number,
  rxBase: number,
  rzBase: number
): { rx: number; rz: number; yNorm: number; zCenter: number } {
  const yNorm = clamp01(t);
  const capStart = 0.855;

  // Smooth anatomical taper from MCP (t=0 -> 1.12x) through DIP (t=0.68 -> 0.95x)
  // to fingertip capStart (t=0.855 -> 0.885x), with whisper-soft natural phalanx & joint fullness
  const baseTaper = yNorm <= capStart ? 1.12 - 0.275 * yNorm : 1.12 - 0.275 * capStart;
  const proxCushion = 0.018 * Math.exp(-Math.pow((yNorm - 0.15) / 0.11, 2));
  const pipSubtle = 0.015 * Math.exp(-Math.pow((yNorm - 0.39) / 0.08, 2));
  const dipSubtle = 0.010 * Math.exp(-Math.pow((yNorm - 0.68) / 0.07, 2));
  const linearScale = baseTaper + proxCushion + pipSubtle + dipSubtle;

  const tipSoftDrop =
    yNorm > capStart ? 0.008 * Math.pow((yNorm - capStart) / (1 - capStart), 1.55) : 0;
  const zCenter = -0.004 * smoothstep(0.70, 0.92, yNorm) - tipSoftDrop;

  let dome = 1;
  if (yNorm > capStart) {
    const uCap = clamp01((yNorm - capStart) / (1 - capStart));
    dome = Math.sqrt(Math.max(0, 1 - uCap * uCap));
  }

  const rx = rxBase * linearScale * dome;
  const rz = rzBase * linearScale * dome;

  return { rx, rz, yNorm, zCenter };
}

/**
 * Evaluates the exact dorsal Z surface of a distal phalanx at lateral ratio xRatio in [0, 1]
 * and longitudinal parameter tFinger in [0, 1], shared 1-to-1 between the SDF fingertip skin
 * and parametric nail geometry so nails sit flush with zero gaps or clipping.
 */
export function evalFingerDorsalProfile(
  tFinger: number,
  xRatio: number,
  rxBase: number,
  rzBase: number
): { zDorsal: number; rx: number; rz: number; zCenter: number } {
  const prof = evalFingerRadii(tFinger, rxBase, rzBase);
  const radialEllipse = Math.sqrt(Math.max(0, 1 - xRatio * xRatio));

  const dorsalFlatten = 1 - 0.015 * (1 - smoothstep(0.70, 0.80, tFinger));
  const zDorsal = prof.zCenter + prof.rz * radialEllipse * dorsalFlatten;

  return { zDorsal, rx: prof.rx, rz: prof.rz, zCenter: prof.zCenter };
}

/**
 * Evaluates half-width and tip contour for a nail shape at uNorm in [-1, 1],
 * v in [0, 1] (0 = cuticle base, V_BED_END = fingertip end, 1 = free-edge tip).
 */
const V_BED_END = 0.72;

function evalShapeProfile(
  shape: NailShape,
  v: number,
  uAbs: number
): { widthRatio: number; yScale: number } {
  // Natural U-shaped cuticle taper so the proximal nail plate tucks smoothly inside lateral folds
  const cuticleCurve = 1 - 0.195 * Math.pow(1 - smoothstep(0, 0.28, v), 1.65);

  if (v <= V_BED_END) {
    return { widthRatio: cuticleCurve, yScale: 1 };
  }

  const t = (v - V_BED_END) / (1 - V_BED_END);

  switch (shape) {
    case 'almond': {
      const widthRatio = cuticleCurve * (1 - 0.66 * Math.pow(t, 1.05));
      const tipRound = 1 - 0.22 * Math.pow(uAbs, 2) * smoothstep(0.32, 1, t);
      return { widthRatio: Math.max(0.15, widthRatio), yScale: tipRound };
    }
    case 'oval': {
      const widthRatio = cuticleCurve * (1 - 0.30 * Math.pow(t, 1.65));
      const tipRound = 1 - 0.34 * Math.pow(uAbs, 2) * smoothstep(0.25, 1, t);
      return { widthRatio: Math.max(0.36, widthRatio), yScale: tipRound };
    }
    case 'square': {
      const widthRatio = cuticleCurve * (1 - 0.01 * t);
      const flatEdge = 1 - 0.008 * Math.pow(uAbs, 7) * smoothstep(0.88, 1, t);
      return { widthRatio, yScale: flatEdge };
    }
    case 'coffin': {
      const widthRatio = cuticleCurve * (1 - 0.50 * Math.pow(t, 0.98));
      const flatTip = 1 - 0.008 * Math.pow(uAbs, 7) * smoothstep(0.88, 1, t);
      return { widthRatio: Math.max(0.46, widthRatio), yScale: flatTip };
    }
    case 'stiletto': {
      const widthRatio = cuticleCurve * (1 - 0.92 * Math.pow(t, 0.88));
      const sharpApex = 1 + 0.18 * (1 - uAbs) * smoothstep(0.20, 1, t);
      return { widthRatio: Math.max(0.04, widthRatio), yScale: sharpApex };
    }
  }
}

export interface NailPlatePoint {
  x: number;
  y: number;
  z: number;
}

export interface FingerNailAnchor {
  fingerLen: number;
  rxBase: number;
  rzBase: number;
  nailWidth: number;
  startYNorm: number; // ~0.745 (cleanly distal to DIP joint)
  endBedYNorm: number; // ~0.946 (near fingertip apex)
  freeEdgeScale?: number; // scales free edge proportionally on thumb/little
}

/**
 * Computes a point on the top dorsal surface of the parametric nail plate
 * in local finger coordinates, hugging the sculpted fingertip surface seamlessly.
 */
export function evaluateNailSurfaceOnFinger(
  uNorm: number,
  v: number,
  weights: ShapeWeights,
  freeEdgeLen: number,
  anchor: FingerNailAnchor
): NailPlatePoint {
  const uAbs = Math.abs(uNorm);
  let blendedWidth = 0;
  let blendedYScale = 0;

  const shapes: NailShape[] = ['almond', 'oval', 'square', 'coffin', 'stiletto'];
  for (let i = 0; i < shapes.length; i++) {
    const s = shapes[i];
    const w = weights[s];
    if (w > 0.0001) {
      const p = evalShapeProfile(s, v, uAbs);
      blendedWidth += p.widthRatio * w;
      blendedYScale += p.yScale * w;
    }
  }

  const bedStartY = anchor.startYNorm * anchor.fingerLen;
  const bedEndY = anchor.endBedYNorm * anchor.fingerLen;
  const bedLen = bedEndY - bedStartY;

  // Natural U-shaped cuticle crescent at v = 0
  const cuticleArc = (1 - smoothstep(0, 0.38, v)) * Math.pow(uAbs, 2.1) * 0.036;

  const effectiveFreeEdge = freeEdgeLen * (anchor.freeEdgeScale ?? 1.0);
  let y: number;
  if (v <= V_BED_END) {
    const vBed = v / V_BED_END;
    y = bedStartY + vBed * bedLen + cuticleArc;
  } else {
    const vTip = (v - V_BED_END) / (1 - V_BED_END);
    const tipPull = (1 - blendedYScale) * effectiveFreeEdge * 0.65;
    y = bedEndY + vTip * effectiveFreeEdge - tipPull;
  }

  const tFinger = Math.min(0.95, y / anchor.fingerLen);
  const baseProf = evalFingerRadii(tFinger, anchor.rxBase, anchor.rzBase);

  const x = uNorm * (anchor.nailWidth * 0.5) * blendedWidth;

  // Exact finger dorsal curvature beneath lateral x so nail hugs the fingertip uniformly
  const xRatio = Math.min(0.92, Math.abs(x) / Math.max(0.035, baseProf.rx));
  const dorsal = evalFingerDorsalProfile(tFinger, xRatio, anchor.rxBase, anchor.rzBase);

  // Flush cuticle tuck (v=0) and lateral fold tuck (|u|->1) so nail edges never float in 3/4 view
  const proxTuck = smoothstep(0.0, 0.22, v);
  const lateralTuck = 1 - Math.pow(uAbs, 2.2);
  const vTip = Math.max(0, (v - V_BED_END) / (1 - V_BED_END));
  const cCurveLift = lateralTuck * 0.0058 * smoothstep(0.0, 0.24, v);
  const apexArch = Math.sin(clamp01(v / 0.85) * Math.PI) * 0.0022 * lateralTuck;
  const tipCurveDrop = 0.0115 * Math.pow(vTip, 1.35);
  const nailElevation =
    -0.0018 + 0.0024 * proxTuck + 0.0032 * lateralTuck * proxTuck + cCurveLift + apexArch - tipCurveDrop;

  const z = dorsal.zDorsal + nailElevation;

  return { x, y, z };
}

/**
 * Creates an indexed closed 3D nail BufferGeometry anchored in local finger coordinates.
 */
export function createParametricNailGeometry(
  initialWeights: ShapeWeights,
  initialFreeEdgeLen: number,
  anchor: FingerNailAnchor
): THREE.BufferGeometry {
  const cols = NAIL_U_SEGS + 1;
  const rows = NAIL_V_SEGS + 1;
  const surfaceVertCount = cols * rows;
  const totalVerts = surfaceVertCount * 2;

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  for (let iv = 0; iv <= NAIL_V_SEGS; iv++) {
    const v = iv / NAIL_V_SEGS;
    for (let iu = 0; iu <= NAIL_U_SEGS; iu++) {
      const u = iu / NAIL_U_SEGS;
      const idx = iv * cols + iu;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
      const bIdx = surfaceVertCount + idx;
      uvs[bIdx * 2] = u;
      uvs[bIdx * 2 + 1] = v;
    }
  }

  const indices: number[] = [];

  for (let iv = 0; iv < NAIL_V_SEGS; iv++) {
    for (let iu = 0; iu < NAIL_U_SEGS; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  for (let iv = 0; iv < NAIL_V_SEGS; iv++) {
    for (let iu = 0; iu < NAIL_U_SEGS; iu++) {
      const a = surfaceVertCount + iv * cols + iu;
      const b = a + 1;
      const c = surfaceVertCount + (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, d, b, a, c, d);
    }
  }

  for (let iv = 0; iv < NAIL_V_SEGS; iv++) {
    const t0 = iv * cols;
    const t1 = (iv + 1) * cols;
    const b0 = surfaceVertCount + t0;
    const b1 = surfaceVertCount + t1;
    indices.push(t0, t1, b1, t0, b1, b0);

    const rt0 = iv * cols + NAIL_U_SEGS;
    const rt1 = (iv + 1) * cols + NAIL_U_SEGS;
    const rb0 = surfaceVertCount + rt0;
    const rb1 = surfaceVertCount + rt1;
    indices.push(rt0, rb1, rt1, rt0, rb0, rb1);
  }

  for (let iu = 0; iu < NAIL_U_SEGS; iu++) {
    const ct0 = iu;
    const ct1 = iu + 1;
    const cb0 = surfaceVertCount + ct0;
    const cb1 = surfaceVertCount + ct1;
    indices.push(ct0, cb1, ct1, ct0, cb0, cb1);

    const tt0 = NAIL_V_SEGS * cols + iu;
    const tt1 = tt0 + 1;
    const tb0 = surfaceVertCount + tt0;
    const tb1 = surfaceVertCount + tt1;
    indices.push(tt0, tt1, tb1, tt0, tb1, tb0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  updateParametricNailGeometry(
    geometry,
    initialWeights,
    initialFreeEdgeLen,
    anchor
  );

  return geometry;
}

/**
 * Updates vertices of a parametric nail BufferGeometry in-place with zero GC allocations.
 */
export function updateParametricNailGeometry(
  geometry: THREE.BufferGeometry,
  weights: ShapeWeights,
  freeEdgeLen: number,
  anchor: FingerNailAnchor
): void {
  const posAttr = geometry.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const cols = NAIL_U_SEGS + 1;
  const rows = NAIL_V_SEGS + 1;
  const surfaceVertCount = cols * rows;

  for (let iv = 0; iv <= NAIL_V_SEGS; iv++) {
    const v = iv / NAIL_V_SEGS;
    // Realistic thin natural nail plate tapering cleanly into the cuticle pocket
    const baseTaper = smoothstep(0, 0.16, v);
    const thickness = 0.0055 + 0.0045 * baseTaper - 0.0025 * smoothstep(V_BED_END, 1, v);

    for (let iu = 0; iu <= NAIL_U_SEGS; iu++) {
      const uNorm = (iu / NAIL_U_SEGS) * 2 - 1;
      const pt = evaluateNailSurfaceOnFinger(
        uNorm,
        v,
        weights,
        freeEdgeLen,
        anchor
      );

      const topOffset = (iv * cols + iu) * 3;
      arr[topOffset] = pt.x;
      arr[topOffset + 1] = pt.y;
      arr[topOffset + 2] = pt.z;

      const botOffset = (surfaceVertCount + iv * cols + iu) * 3;
      const edgeTaper = 1 - 0.025 * Math.pow(Math.abs(uNorm), 2);
      arr[botOffset] = pt.x * edgeTaper;
      arr[botOffset + 1] = pt.y;
      arr[botOffset + 2] = pt.z - thickness;
    }
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}
