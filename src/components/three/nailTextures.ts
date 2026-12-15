import * as THREE from 'three';
import { ArtisticDetailId, NailColorId, NailFinish } from '../../types/naile';

export interface NailTextureBundle {
  colorMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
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
  const cuticleDepthTone = shiftHexColor(baseHex, darkBase ? -6 : -10);

  // 1. Faithful True Pigment Fill (zero milky brightening wash)
  const baseGrad = cCtx.createLinearGradient(0, size, 0, 0);
  baseGrad.addColorStop(0, cuticleDepthTone);
  baseGrad.addColorStop(0.2, baseHex);
  baseGrad.addColorStop(1, baseHex);
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  // Delicate sheer lunula hint ONLY on sheer natural shades (nude / milky-white)
  if (colorId === 'nude' || colorId === 'milky-white') {
    const lunula = cCtx.createRadialGradient(
      size * 0.5,
      size * 0.97,
      14 * sc,
      size * 0.5,
      size * 0.97,
      size * 0.24
    );
    lunula.addColorStop(0, 'rgba(255, 248, 244, 0.16)');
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
                : 24;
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

  // 3. Detail: Minimal French Tips (razor-crisp macro edge)
  if (details.includes('minimal-french')) {
    const tipColor =
      colorId === 'nude' || colorId === 'milky-white' || colorId === 'soft-pink'
        ? '#2F211E'
        : '#FAF6F0';

    cCtx.save();
    cCtx.fillStyle = tipColor;
    cCtx.beginPath();
    cCtx.moveTo(0, 0);
    cCtx.lineTo(size, 0);
    cCtx.lineTo(size, size * 0.145);
    cCtx.quadraticCurveTo(size * 0.5, size * 0.225, 0, size * 0.145);
    cCtx.closePath();
    cCtx.fill();
    cCtx.restore();

    if (finish === 'matte') {
      rCtx.save();
      rCtx.fillStyle = 'rgb(30,30,30)';
      rCtx.beginPath();
      rCtx.moveTo(0, 0);
      rCtx.lineTo(size, 0);
      rCtx.lineTo(size, size * 0.145);
      rCtx.quadraticCurveTo(size * 0.5, size * 0.225, 0, size * 0.145);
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
