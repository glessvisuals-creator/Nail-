import * as THREE from 'three';
import { ArtisticDetailId, NailColorId, NailFinish } from '../../types/naile';

export interface NailTextureBundle {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
}

export interface SkinTextureBundle {
  colorMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function isHexDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.45;
}

function shiftHexColor(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(((num >> 16) & 0xff) + delta);
  const g = clamp(((num >> 8) & 0xff) + delta);
  const b = clamp((num & 0xff) + delta);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic 2D periodic hash tiling seamlessly along BOTH u and v.
 */
function hash2DTile(ix: number, iy: number, periodU: number, periodV: number, seed: number): number {
  const wx = ((ix % periodU) + periodU) % periodU;
  const wy = ((iy % periodV) + periodV) % periodV;
  let n = Math.imul(wx, 374761393) ^ Math.imul(wy, 668265263) ^ Math.imul(seed, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoiseTile(
  u: number,
  v: number,
  freqU: number,
  freqV: number,
  seed: number
): number {
  const gx = u * freqU;
  const gy = v * freqV;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash2DTile(x0, y0, freqU, freqV, seed);
  const n10 = hash2DTile(x0 + 1, y0, freqU, freqV, seed);
  const n01 = hash2DTile(x0, y0 + 1, freqU, freqV, seed);
  const n11 = hash2DTile(x0 + 1, y0 + 1, freqU, freqV, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function jitteredFrecklesTile(
  u: number,
  v: number,
  grid: number,
  seed: number
): number {
  const gx = u * grid;
  const gy = v * grid;
  const cx = Math.floor(gx);
  const cy = Math.floor(gy);
  let acc = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ix = cx + dx;
      const iy = cy + dy;
      const presence = hash2DTile(ix, iy, grid, grid, seed);
      if (presence < 0.68) continue;
      const jx = ix + 0.18 + 0.64 * hash2DTile(ix, iy, grid, grid, seed + 17);
      const jy = iy + 0.18 + 0.64 * hash2DTile(ix, iy, grid, grid, seed + 53);
      const radius = 0.14 + 0.14 * hash2DTile(ix, iy, grid, grid, seed + 97);
      const distSq = (gx - jx) * (gx - jx) + (gy - jy) * (gy - jy);
      const w = Math.exp(-distSq / (radius * radius));
      const intensity = (presence - 0.68) / 0.32;
      acc = Math.max(acc, w * (0.45 + 0.55 * intensity));
    }
  }
  return acc;
}

function voronoiSkinCellsTile(
  u: number,
  v: number,
  grid: number,
  seed: number
): number {
  const gx = u * grid;
  const gy = v * grid;
  const cx = Math.floor(gx);
  const cy = Math.floor(gy);
  let d1 = 9.0;
  let d2 = 9.0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const ix = cx + dx;
      const iy = cy + dy;
      const px = ix + 0.14 + 0.72 * hash2DTile(ix, iy, grid, grid, seed);
      const py = iy + 0.14 + 0.72 * hash2DTile(ix, iy, grid, grid, seed + 31);
      const d = Math.hypot(gx - px, gy - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return d2 - d1;
}

/**
 * Generates seamless 768x768 tileable tri-planar dermal textures:
 * - Organic skin tone mottling & crisp scattered biological freckles
 * - Irregular polygonal human skin micro-cells, fine epidermal creases & pores (Sobel normal map)
 * - Calibrated dry matte-satin human skin roughness map
 */
export function createTriplanarDermalTextures(maxAnisotropy: number): SkinTextureBundle {
  const size = 768;
  const total = size * size;
  const heightField = new Float32Array(total);
  const albedoR = new Float32Array(total);
  const albedoG = new Float32Array(total);
  const albedoB = new Float32Array(total);
  const roughField = new Float32Array(total);

  for (let py = 0; py < size; py++) {
    const v = 1 - py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const idx = py * size + px;

      const macro = valueNoiseTile(u, v, 7, 7, 13);
      const mid = valueNoiseTile(u, v, 22, 22, 37);
      const fine = valueNoiseTile(u, v, 58, 58, 71);
      const pores = valueNoiseTile(u, v, 118, 118, 109);
      const capillary = valueNoiseTile(u, v, 15, 15, 229);

      // Distinct scattered biological micro-freckles (two natural scales)
      const fLarge = jitteredFrecklesTile(u, v, 18, 151);
      const fSmall = jitteredFrecklesTile(u, v, 34, 293);
      const freckleSpot = clamp01(fLarge * 0.72 + fSmall * 0.62);

      // Organic domain warp so epidermal cells mimic real natural skin grain
      const warpU = u + (mid - 0.5) * 0.022 + (fine - 0.5) * 0.008;
      const warpV = v + (macro - 0.5) * 0.022 + (fine - 0.5) * 0.008;

      const cellPrimary = voronoiSkinCellsTile(warpU, warpV, 26, 401);
      const cellFine = voronoiSkinCellsTile(warpU + 0.37, warpV + 0.19, 52, 509);
      const furrowPrimary = 1 - smoothstep(0.01, 0.15, cellPrimary);
      const furrowFine = 1 - smoothstep(0.01, 0.14, cellFine);
      const dermalCrease = furrowPrimary * 0.65 + furrowFine * 0.35;

      // Natural pore dimples concentrated near skin line intersections
      const poreDimple = smoothstep(0.62, 0.90, pores) * (0.45 + 0.55 * furrowPrimary);

      const h = 0.5 + (0.28 - dermalCrease * 0.42) - poreDimple * 0.22 + (mid - 0.5) * 0.08;

      // Organic biological color variation (warm/cool skin mottling + subtle furrow AO + crisp freckles)
      const mottling = (macro - 0.5) * 0.088 + (mid - 0.5) * 0.048;
      const blushVar = (capillary - 0.5) * 0.056;
      const lineAO = dermalCrease * 0.024 + poreDimple * 0.048;

      albedoR[idx] = 0.998 + mottling + blushVar * 0.85 - lineAO - freckleSpot * 0.15;
      albedoG[idx] = 0.985 + mottling * 0.90 - blushVar * 0.48 - lineAO * 1.12 - freckleSpot * 0.25;
      albedoB[idx] = 0.975 + mottling * 0.84 - blushVar * 0.58 - lineAO * 1.18 - freckleSpot * 0.33;

      // Dry matte human skin roughness (0.72..0.93, completely non-plastic)
      const rough = 0.80 + dermalCrease * 0.09 + poreDimple * 0.06 + (macro - 0.5) * 0.05;

      heightField[idx] = h;
      roughField[idx] = clamp01(rough);
    }
  }

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const nCtx = normalCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const normalStrength = 2.05;

  for (let py = 0; py < size; py++) {
    const pyUp = (py - 1 + size) % size;
    const pyDown = (py + 1) % size;
    const rowOff = py * size;
    const rowUp = pyUp * size;
    const rowDown = pyDown * size;

    for (let px = 0; px < size; px++) {
      const pxL = (px - 1 + size) % size;
      const pxR = (px + 1) % size;
      const idx = rowOff + px;
      const p4 = idx * 4;

      cImg.data[p4] = Math.round(clamp01(albedoR[idx]) * 255);
      cImg.data[p4 + 1] = Math.round(clamp01(albedoG[idx]) * 255);
      cImg.data[p4 + 2] = Math.round(clamp01(albedoB[idx]) * 255);
      cImg.data[p4 + 3] = 255;

      const rv = Math.round(roughField[idx] * 255);
      rImg.data[p4] = rv;
      rImg.data[p4 + 1] = rv;
      rImg.data[p4 + 2] = rv;
      rImg.data[p4 + 3] = 255;

      const tl = heightField[rowUp + pxL];
      const tc = heightField[rowUp + px];
      const tr = heightField[rowUp + pxR];
      const ml = heightField[rowOff + pxL];
      const mr = heightField[rowOff + pxR];
      const bl = heightField[rowDown + pxL];
      const bc = heightField[rowDown + px];
      const br = heightField[rowDown + pxR];

      const dhdu = tr + 2 * mr + br - (tl + 2 * ml + bl);
      const dhdv = tl + 2 * tc + tr - (bl + 2 * bc + br);

      let nx = -dhdu * normalStrength;
      let ny = -dhdv * normalStrength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      nImg.data[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.generateMipmaps = true;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.magFilter = THREE.LinearFilter;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.needsUpdate = true;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.anisotropy = maxAnisotropy;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  return { colorMap, normalMap, roughnessMap };
}

/**
 * Generates realistic unpainted natural human nail textures for Before / After mode:
 * - Translucent pale lunula crescent at cuticle
 * - Natural soft rosy nail bed + creamy free-edge smile line
 * - Subtle longitudinal keratin ridges in normal map
 */
export function createBareNailBundle(maxAnisotropy: number): {
  colorMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0, '#F5E4DC');
  grad.addColorStop(0.18, '#FCEBE4');
  grad.addColorStop(0.56, '#FFF4EE');
  grad.addColorStop(0.64, '#FAF3EC');
  grad.addColorStop(1.0, '#FFFDF9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const lunula = ctx.createRadialGradient(
    size * 0.5,
    size * 0.99,
    size * 0.04,
    size * 0.5,
    size * 0.99,
    size * 0.25
  );
  lunula.addColorStop(0, 'rgba(255, 253, 250, 0.58)');
  lunula.addColorStop(0.65, 'rgba(255, 250, 246, 0.24)');
  lunula.addColorStop(1, 'rgba(255, 250, 246, 0)');
  ctx.fillStyle = lunula;
  ctx.fillRect(0, 0, size, size);

  // Subtle natural creamy free edge aligned to outer free-edge proportion
  ctx.save();
  ctx.fillStyle = 'rgba(255, 253, 250, 0.58)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, 0);
  ctx.lineTo(size, size * 0.16);
  ctx.quadraticCurveTo(size * 0.5, size * 0.25, 0, size * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle longitudinal keratin striation normal map
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    const v = 1 - py / (size - 1);
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const ridge =
        Math.cos(u * Math.PI * 52 + Math.sin(u * 17) * 0.8) * 0.055 +
        Math.cos(u * Math.PI * 98) * 0.025;
      const damp = 1 - smoothstep(0.75, 1.0, v) * 0.35;
      const nx = clamp01(0.5 + ridge * damp);
      const p4 = (py * size + px) * 4;
      nImg.data[p4] = Math.round(nx * 255);
      nImg.data[p4 + 1] = 128;
      nImg.data[p4 + 2] = 254;
      nImg.data[p4 + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.generateMipmaps = true;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.needsUpdate = true;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.generateMipmaps = true;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.anisotropy = maxAnisotropy;
  normalMap.needsUpdate = true;

  return { colorMap, normalMap };
}

/**
 * Generates synchronized 1024x1024 albedo, roughness, and metalness CanvasTextures
 * for a single 3D nail based on exact color, finish, and crisp artistic detail layers.
 * UV convention: v = 0 is cuticle (bottom of canvas, y = size), v = 1 is free edge (top, y = 0).
 */
export function createNailTextureBundle(
  baseHex: string,
  colorId: NailColorId,
  finish: NailFinish,
  details: ArtisticDetailId[],
  maxAnisotropy: number
): NailTextureBundle {
  const size = 1024;
  const sc = size / 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = size;
  metalCanvas.height = size;
  const mCtx = metalCanvas.getContext('2d')!;

  const darkBase = isHexDark(baseHex);
  const cuticleDepthTone = shiftHexColor(baseHex, darkBase ? -10 : -12);

  // 1. Faithful True Pigment Fill with natural warm nail bed depth near cuticle fold
  const baseGrad = cCtx.createLinearGradient(0, size, 0, 0);
  baseGrad.addColorStop(0, cuticleDepthTone);
  baseGrad.addColorStop(0.20, baseHex);
  baseGrad.addColorStop(0.75, baseHex);
  baseGrad.addColorStop(1, colorId === 'nude' ? shiftHexColor(baseHex, 6) : baseHex);
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  // Delicate sheer lunula hint on sheer natural shades (nude / milky-white)
  if (colorId === 'nude' || colorId === 'milky-white') {
    const lunula = cCtx.createRadialGradient(
      size * 0.5,
      size * 0.99,
      10 * sc,
      size * 0.5,
      size * 0.99,
      size * 0.23
    );
    lunula.addColorStop(0, 'rgba(255, 250, 246, 0.36)');
    lunula.addColorStop(0.65, 'rgba(255, 248, 244, 0.14)');
    lunula.addColorStop(1, 'rgba(255, 248, 244, 0)');
    cCtx.fillStyle = lunula;
    cCtx.fillRect(0, 0, size, size);
  }

  // Base Roughness & Metalness maps matching physical finish calibration
  const baseRoughVal =
    finish === 'matte'
      ? 220
      : finish === 'chrome' || finish === 'holographic-chrome'
        ? 18
        : finish === 'liquid'
          ? 16
          : finish === 'glitter'
            ? 38
            : finish === 'pearl'
              ? 52
              : finish === 'cat-eye'
                ? 44
                : 22;
  const baseMetalVal =
    finish === 'chrome' || finish === 'holographic-chrome'
      ? 245
      : finish === 'cat-eye'
        ? 122
        : finish === 'glitter'
          ? 92
          : finish === 'liquid'
            ? 46
            : 0;

  rCtx.fillStyle = `rgb(${baseRoughVal},${baseRoughVal},${baseRoughVal})`;
  rCtx.fillRect(0, 0, size, size);

  mCtx.fillStyle = `rgb(${baseMetalVal},${baseMetalVal},${baseMetalVal})`;
  mCtx.fillRect(0, 0, size, size);

  if (finish === 'glitter') {
    for (let i = 0; i < 240; i++) {
      const gx = (((i * 73 + 19) % 503) + 4) * sc;
      const gy = (((i * 139 + 41) % 503) + 4) * sc;
      const rad = (1.0 + (i % 3) * 0.5) * sc;
      cCtx.fillStyle = i % 3 === 0 ? 'rgba(255, 248, 236, 0.36)' : 'rgba(240, 224, 206, 0.22)';
      cCtx.beginPath();
      cCtx.arc(gx, gy, rad, 0, Math.PI * 2);
      cCtx.fill();
    }
  }

  if (finish === 'cat-eye') {
    const catGrad = cCtx.createLinearGradient(0, size * 0.85, size, size * 0.15);
    catGrad.addColorStop(0, 'rgba(255,255,255,0)');
    catGrad.addColorStop(0.42, 'rgba(230,214,192,0.18)');
    catGrad.addColorStop(0.5, 'rgba(255,250,242,0.62)');
    catGrad.addColorStop(0.58, 'rgba(230,214,192,0.18)');
    catGrad.addColorStop(1, 'rgba(255,255,255,0)');
    cCtx.fillStyle = catGrad;
    cCtx.fillRect(0, 0, size, size);
  }

  // 2. Detail: Abstract Patterns (crisp 1024px calligraphy strokes)
  if (details.includes('abstract-patterns')) {
    const inkColor = darkBase ? 'rgba(245, 233, 218, 0.92)' : 'rgba(46, 32, 28, 0.88)';
    cCtx.save();
    cCtx.strokeStyle = inkColor;
    cCtx.lineCap = 'round';
    cCtx.lineWidth = 14 * sc;
    cCtx.beginPath();
    cCtx.moveTo(size * 0.16, size * 0.78);
    cCtx.bezierCurveTo(size * 0.35, size * 0.56, size * 0.74, size * 0.52, size * 0.56, size * 0.24);
    cCtx.stroke();

    cCtx.strokeStyle = 'rgba(183, 161, 132, 0.96)';
    cCtx.lineWidth = 8.5 * sc;
    cCtx.beginPath();
    cCtx.moveTo(size * 0.78, size * 0.72);
    cCtx.bezierCurveTo(size * 0.55, size * 0.58, size * 0.28, size * 0.42, size * 0.42, size * 0.16);
    cCtx.stroke();
    cCtx.restore();

    rCtx.save();
    rCtx.strokeStyle = 'rgb(22,22,22)';
    rCtx.lineCap = 'round';
    rCtx.lineWidth = 14 * sc;
    rCtx.beginPath();
    rCtx.moveTo(size * 0.16, size * 0.78);
    rCtx.bezierCurveTo(size * 0.35, size * 0.56, size * 0.74, size * 0.52, size * 0.56, size * 0.24);
    rCtx.stroke();
    rCtx.restore();
  }

  // 3. Detail: Classic French Tips (refined thin arched smile line proportionate to nail bed)
  if (details.includes('minimal-french')) {
    const tipColor = colorId === 'milky-white' ? '#FFFFFF' : '#FCF9F5';

    cCtx.save();
    cCtx.fillStyle = tipColor;
    cCtx.beginPath();
    cCtx.moveTo(0, 0);
    cCtx.lineTo(size, 0);
    cCtx.lineTo(size, size * 0.065);
    cCtx.quadraticCurveTo(size * 0.5, size * 0.245, 0, size * 0.065);
    cCtx.closePath();
    cCtx.fill();

    // Ultra-clean micro feather following the curved smile line
    const smileGrad = cCtx.createLinearGradient(0, size * 0.125, 0, size * 0.175);
    smileGrad.addColorStop(0, 'rgba(252, 249, 245, 0.24)');
    smileGrad.addColorStop(1, 'rgba(252, 249, 245, 0)');
    cCtx.fillStyle = smileGrad;
    cCtx.fillRect(0, size * 0.125, size, size * 0.05);
    cCtx.restore();

    if (finish === 'matte') {
      rCtx.save();
      rCtx.fillStyle = 'rgb(30,30,30)';
      rCtx.beginPath();
      rCtx.moveTo(0, 0);
      rCtx.lineTo(size, 0);
      rCtx.lineTo(size, size * 0.065);
      rCtx.quadraticCurveTo(size * 0.5, size * 0.245, 0, size * 0.065);
      rCtx.closePath();
      rCtx.fill();
      rCtx.restore();
    }
  }

  // 4. Detail: Chrome Lines (high-contrast metallic architectural ribbon)
  if (details.includes('chrome-lines')) {
    const lineColor = darkBase ? '#EEDEC4' : '#B59668';
    cCtx.save();
    cCtx.strokeStyle = lineColor;
    cCtx.lineCap = 'round';
    cCtx.lineWidth = 10.5 * sc;
    cCtx.beginPath();
    cCtx.moveTo(size * 0.15, size * 0.81);
    cCtx.quadraticCurveTo(size * 0.15, size * 0.18, size * 0.5, size * 0.08);
    cCtx.quadraticCurveTo(size * 0.85, size * 0.18, size * 0.85, size * 0.56);
    cCtx.stroke();
    cCtx.restore();

    const drawChromeMask = (ctx: CanvasRenderingContext2D, rgb: string) => {
      ctx.save();
      ctx.strokeStyle = rgb;
      ctx.lineCap = 'round';
      ctx.lineWidth = 12 * sc;
      ctx.beginPath();
      ctx.moveTo(size * 0.15, size * 0.81);
      ctx.quadraticCurveTo(size * 0.15, size * 0.18, size * 0.5, size * 0.08);
      ctx.quadraticCurveTo(size * 0.85, size * 0.18, size * 0.85, size * 0.56);
      ctx.stroke();
      ctx.restore();
    };
    drawChromeMask(rCtx, 'rgb(14,14,14)');
    drawChromeMask(mCtx, 'rgb(252,252,252)');
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.generateMipmaps = true;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.magFilter = THREE.LinearFilter;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  const metalnessMap = new THREE.CanvasTexture(metalCanvas);
  metalnessMap.generateMipmaps = true;
  metalnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  metalnessMap.anisotropy = maxAnisotropy;
  metalnessMap.needsUpdate = true;

  return { colorMap, roughnessMap, metalnessMap };
}

/**
 * Generates a warm honed stone texture for the studio plinth.
 */
export function createTravertineTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3B312E';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * size;
    const h = 4 + ((i * 17) % 14);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(72, 60, 56, 0.35)' : 'rgba(42, 34, 31, 0.35)';
    ctx.fillRect(0, y, size, h);
  }

  for (let i = 0; i < 650; i++) {
    const x = (i * 73) % 509;
    const y = (i * 137) % 509;
    const w = 1 + (i % 6);
    ctx.fillStyle = 'rgba(120, 102, 92, 0.16)';
    ctx.fillRect(x, y, w, 1.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
