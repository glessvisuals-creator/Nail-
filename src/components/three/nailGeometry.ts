import * as THREE from 'three';
import { NailLength, NailShape } from '../../types/naile';

export const NAIL_U_SEGS = 44;
export const NAIL_V_SEGS = 44;

export type ShapeWeights = Record<NailShape, number>;

// Distinct free-edge extensions clearly clearing the soft fingertip dome
export const LENGTH_FREE_EDGE: Record<NailLength, number> = {
  short: 0.13,
  medium: 0.22,
  long: 0.34,
  'extra-long': 0.48,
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
 * at longitudinal parameter t in [0, 1], ending in a smooth closed capsule dome.
 */
export function evalFingerRadii(
  t: number,
  rxBase: number,
  rzBase: number
): { rx: number; rz: number; yNorm: number; zCenter: number } {
  const yNorm = clamp01(t);
  const capStart = 0.82;

  // Subtle joint swells at PIP (t=0.38) and DIP (t=0.66)
  const pipSwell = 1 + 0.055 * Math.exp(-Math.pow((yNorm - 0.38) / 0.085, 2));
  const dipSwell = 1 + 0.036 * Math.exp(-Math.pow((yNorm - 0.66) / 0.075, 2));

  const shaftProgress = Math.min(1, yNorm / capStart);
  const taper = 1 - 0.10 * Math.pow(shaftProgress, 1.1);
  // Subtle natural finger arch with a gentle softer palmar drop at the fingertip
  const tipSoftDrop = yNorm > capStart ? 0.014 * Math.pow((yNorm - capStart) / (1 - capStart), 1.6) : 0;
  const zCenter = 0.024 * Math.sin(yNorm * Math.PI * 0.72) - tipSoftDrop;

  let dome = 1;
  if (yNorm > capStart) {
    const uCap = clamp01((yNorm - capStart) / (1 - capStart));
    dome = Math.sqrt(Math.max(0, 1 - Math.pow(uCap, 2.35)));
  }

  const rx = rxBase * taper * pipSwell * dipSwell * dome;
  const rz = rzBase * taper * pipSwell * dipSwell * dome;

  return { rx, rz, yNorm, zCenter };
}

/**
 * Evaluates half-width and tip contour for a nail shape at uNorm in [-1, 1],
 * v in [0, 1] (0 = cuticle base, vBedEnd = fingertip end, 1 = free-edge tip).
 */
const V_BED_END = 0.62;

function evalShapeProfile(
  shape: NailShape,
  v: number,
  uAbs: number
): { widthRatio: number; yScale: number } {
  // Subtle natural cuticle base roundness
  const cuticleCurve = 1 - 0.12 * Math.pow(1 - smoothstep(0, 0.22, v), 1.6);

  if (v <= V_BED_END) {
    return { widthRatio: cuticleCurve, yScale: 1 };
  }

  const t = (v - V_BED_END) / (1 - V_BED_END);

  switch (shape) {
    case 'almond': {
      // Distinctly tapered sidewalls narrowing into a soft rounded almond apex
      const widthRatio = cuticleCurve * (1 - 0.66 * Math.pow(t, 1.05));
      const tipRound = 1 - 0.22 * Math.pow(uAbs, 2) * smoothstep(0.32, 1, t);
      return { widthRatio: Math.max(0.15, widthRatio), yScale: tipRound };
    }
    case 'oval': {
      // Full rounded sidewalls with a generous symmetrical oval arc
      const widthRatio = cuticleCurve * (1 - 0.30 * Math.pow(t, 1.65));
      const tipRound = 1 - 0.34 * Math.pow(uAbs, 2) * smoothstep(0.25, 1, t);
      return { widthRatio: Math.max(0.36, widthRatio), yScale: tipRound };
    }
    case 'square': {
      // Parallel straight sidewalls ending in a crisp flat edge
      const widthRatio = cuticleCurve * (1 - 0.01 * t);
      const flatEdge = 1 - 0.008 * Math.pow(uAbs, 7) * smoothstep(0.88, 1, t);
      return { widthRatio, yScale: flatEdge };
    }
    case 'coffin': {
      // Straight diagonal taper ending in a clean flat ballerina tip
      const widthRatio = cuticleCurve * (1 - 0.50 * Math.pow(t, 0.98));
      const flatTip = 1 - 0.008 * Math.pow(uAbs, 7) * smoothstep(0.88, 1, t);
      return { widthRatio: Math.max(0.46, widthRatio), yScale: flatTip };
    }
    case 'stiletto': {
      // Aggressive taper converging to a long sharp couture point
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
  startYNorm: number; // ~0.70 (3-4mm past DIP joint)
  endBedYNorm: number; // ~0.95 (near fingertip apex)
}

/**
 * Computes a point on the top dorsal surface of the parametric nail plate
 * in local finger coordinates, hugging the capsule fingertip surface seamlessly.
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

  // Smooth U-shaped cuticle curve at v = 0
  const cuticleArc = (1 - smoothstep(0, 0.38, v)) * Math.pow(Math.abs(uNorm), 2.1) * 0.048;

  let y: number;
  if (v <= V_BED_END) {
    const vBed = v / V_BED_END;
    y = bedStartY + vBed * bedLen + cuticleArc;
  } else {
    const vTip = (v - V_BED_END) / (1 - V_BED_END);
    const tipPull = (1 - blendedYScale) * freeEdgeLen * 0.65;
    y = bedEndY + vTip * freeEdgeLen - tipPull;
  }

  // Exact finger dorsal curvature beneath this Y position
  const tFinger = Math.min(0.935, y / anchor.fingerLen);
  const fProf = evalFingerRadii(tFinger, anchor.rxBase, anchor.rzBase);

  const x = uNorm * (anchor.nailWidth * 0.5) * blendedWidth;

  // Compute exact dorsal Z of the finger at lateral x so nail hugs the fingertip with zero gap
  const xRatio = Math.min(0.93, Math.abs(x) / Math.max(0.05, fProf.rx));
  const fingerDorsalZ = fProf.zCenter + fProf.rz * Math.sqrt(1 - xRatio * xRatio);

  // Keep the entire cuticle rim smoothly above the skin so its 36-segment U-edge renders cleanly
  // without jagged polygon-to-polygon intersections, while the underside tucks cleanly beneath.
  const cuticleBlend = smoothstep(0, 0.16, v);
  const vTip = Math.max(0, (v - V_BED_END) / (1 - V_BED_END));
  const cCurveLift = (1 - uNorm * uNorm) * 0.016 * smoothstep(0, 0.18, v);
  const nailElevation = 0.005 + 0.014 * cuticleBlend + cCurveLift - 0.014 * vTip;

  const z = fingerDorsalZ + nailElevation;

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
    // Clear sculptural plate thickness for crisp edge catchlights in macro view
    const baseTaper = smoothstep(0, 0.14, v);
    const thickness = 0.016 + 0.010 * baseTaper - 0.004 * smoothstep(V_BED_END, 1, v);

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
      const edgeTaper = 1 - 0.03 * Math.pow(Math.abs(uNorm), 2);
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

export interface LoftSlice {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  cuticleCushion?: number;
  knuckleWave?: number;
}

/**
 * Builds a smooth closed organic capsule finger mesh using evalFingerRadii.
 */
export function createCapsuleFingerGeometry(
  length: number,
  rxBase: number,
  rzBase: number,
  radialSegs = 44
): THREE.BufferGeometry {
  const slices: LoftSlice[] = [];

  // Shaft slices 0..0.82 (26 slices for silky smooth cuticle transition)
  const capStart = 0.82;
  const shaftCount = 26;
  for (let i = 0; i < shaftCount; i++) {
    const t = (i / shaftCount) * capStart;
    const p = evalFingerRadii(t, rxBase, rzBase);
    // Thin soft cuticle fold ridge right behind nail base (t around 0.66..0.70)
    const cushion = 0.0075 * Math.exp(-Math.pow((t - 0.675) / 0.032, 2));
    slices.push({
      x: 0,
      y: p.yNorm * length,
      z: p.zCenter,
      rx: p.rx,
      rz: p.rz,
      cuticleCushion: cushion,
    });
  }

  // Soft, plush hemispherical capsule dome 0.82..1.0 (16 arc-sampled slices)
  const capCount = 16;
  for (let i = 0; i <= capCount; i++) {
    const alpha = (i / capCount) * (Math.PI * 0.5);
    const t = capStart + (1 - capStart) * Math.sin(alpha);
    const p = evalFingerRadii(t, rxBase, rzBase);
    slices.push({
      x: 0,
      y: p.yNorm * length,
      z: p.zCenter,
      rx: Math.max(0.0005, p.rx),
      rz: Math.max(0.0005, p.rz),
    });
  }

  return createLoftedLimbGeometry(slices, radialSegs);
}

/**
 * Builds a smooth organic lofted limb/palm mesh from anatomical elliptical cross-sections.
 */
export function createLoftedLimbGeometry(
  slices: LoftSlice[],
  radialSegs = 40
): THREE.BufferGeometry {
  const rows = slices.length;
  const cols = radialSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const s = slices[r];
    const v = r / (rows - 1);

    for (let c = 0; c <= radialSegs; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let dz = sinT * s.rz;
      if (s.cuticleCushion && sinT > 0.32 && Math.abs(cosT) < 0.78) {
        const dorsalFactor = (sinT - 0.32) / 0.68;
        const lateralEase = Math.cos((cosT / 0.78) * (Math.PI * 0.5));
        dz += s.cuticleCushion * dorsalFactor * lateralEase;
      }
      if (s.knuckleWave && sinT > 0.15) {
        const dorsalFactor = Math.pow((sinT - 0.15) / 0.85, 1.35);
        const wave = 0.5 + 0.5 * Math.cos(cosT * Math.PI * 3.8);
        dz += s.knuckleWave * dorsalFactor * (0.45 + 0.55 * wave);
      }

      const idx = r * cols + c;
      positions[idx * 3] = s.x + cosT * s.rx;
      positions[idx * 3 + 1] = s.y;
      positions[idx * 3 + 2] = s.z + dz;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const cIdx = (r + 1) * cols + c;
      const d = cIdx + 1;
      indices.push(a, cIdx, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}
