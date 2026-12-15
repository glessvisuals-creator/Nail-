import { NailDesignConfig } from '../types/naile';

export interface OutfitLookSuggestion {
  id: string;
  title: string;
  moodNote: string;
  swatchColors: string[];
  config: NailDesignConfig;
}

interface RgbBucket {
  rSum: number;
  gSum: number;
  bSum: number;
  count: number;
}

interface HslColor {
  h: number;
  s: number;
  l: number;
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${((1 << 24) + (clamp(r) << 16) + (clamp(g) << 8) + clamp(b))
    .toString(16)
    .slice(1)
    .toUpperCase()}`;
}

function rgbToHsl(r: number, g: number, b: number): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
}

/**
 * Extracts 3 to 5 dominant colors purely inside browser memory via an offscreen canvas.
 * Never uploads or stores the user's photo.
 */
export async function extractDominantColorsFromFile(file: File): Promise<string[]> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read that image on your device.'));
      el.src = objectUrl;
    });

    const maxDim = 96;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(12, Math.round((img.naturalWidth || maxDim) * scale));
    const height = Math.max(12, Math.round((img.naturalHeight || maxDim) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for local palette extraction.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const { data } = ctx.getImageData(0, 0, width, height);

    // 16-level per-channel quantization (4096 buckets)
    const buckets = new Map<number, RgbBucket>();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const qr = r >> 4;
      const qg = g >> 4;
      const qb = b >> 4;
      const key = (qr << 8) | (qg << 4) | qb;
      const prev = buckets.get(key);
      if (prev) {
        prev.rSum += r;
        prev.gSum += g;
        prev.bSum += b;
        prev.count += 1;
      } else {
        buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
      }
    }

    if (buckets.size === 0) {
      return ['#DFC9B8', '#C6A3A0', '#332522'];
    }

    // Weight slightly toward colorful pigments so neutrals don't hide an accent dress/bag hue
    const candidates = Array.from(buckets.values())
      .map((b) => {
        const r = b.rSum / b.count;
        const g = b.gSum / b.count;
        const bl = b.bSum / b.count;
        const { s, l } = rgbToHsl(r, g, bl);
        const chromBoost = 1 + s * 0.55;
        const midLumBoost = l > 0.08 && l < 0.94 ? 1.15 : 0.85;
        return {
          rgb: [r, g, bl] as [number, number, number],
          score: b.count * chromBoost * midLumBoost,
        };
      })
      .sort((a, b) => b.score - a.score);

    const picked: [number, number, number][] = [];
    for (const threshold of [38, 24, 12, 0]) {
      for (const cand of candidates) {
        if (picked.length >= 5) break;
        if (picked.every((existing) => colorDistance(existing, cand.rgb) >= threshold)) {
          picked.push(cand.rgb);
        }
      }
      if (picked.length >= 3) break;
    }

    while (picked.length < 3) {
      const base = picked[0] ?? [198, 163, 160];
      const delta = picked.length === 1 ? -32 : 34;
      picked.push([
        Math.max(18, Math.min(242, base[0] + delta)),
        Math.max(18, Math.min(242, base[1] + delta)),
        Math.max(18, Math.min(242, base[2] + delta)),
      ]);
    }

    return picked.slice(0, 5).map(([r, g, b]) => rgbToHex(r, g, b));
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function parseHexHsl(hex: string): HslColor {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return rgbToHsl((num >> 16) & 0xff, (num >> 8) & 0xff, num & 0xff);
}

function describeHexTone(hex: string): string {
  const { h, s, l } = parseHexHsl(hex);
  if (l < 0.2) return 'Noir Espresso';
  if (l > 0.85 && s < 0.25) return 'Silk Ivory';
  if (s < 0.14) return l > 0.55 ? 'Warm Stone' : 'Slate Charcoal';
  if (h < 22 || h >= 338) return l < 0.42 ? 'Deep Bordeaux' : 'Terracotta Rose';
  if (h < 50) return l > 0.6 ? 'Champagne Sand' : 'Burnished Amber';
  if (h < 80) return 'Gilded Olive';
  if (h < 165) return l < 0.4 ? 'Atelier Emerald' : 'Sage Celadon';
  if (h < 255) return l < 0.4 ? 'Midnight Cobalt' : 'Mineral Slate';
  if (h < 310) return 'Dusky Plum';
  return 'Muted Rosewater';
}

/**
 * Composes 3 tailored luxury NAILÉ looks harmonizing with an extracted photo palette.
 */
export function buildOutfitNailSuggestions(palette: string[]): OutfitLookSuggestion[] {
  const safePalette = palette.length >= 3 ? palette : ['#DFC9B8', '#C6A3A0', '#332522'];
  const primary = safePalette[0];
  const secondary = safePalette[1];
  const accent = safePalette[2] ?? safePalette[1];

  const primaryHsl = parseHexHsl(primary);
  const secondaryHsl = parseHexHsl(secondary);
  const accentHsl = parseHexHsl(accent);

  const primaryToneName = describeHexTone(primary);
  const accentToneName = describeHexTone(accent);

  // Look 1: Tonal Match — exact primary garment hue refined with clean architectural lines
  const tonalFinish =
    primaryHsl.l > 0.72 ? 'glazed' : primaryHsl.l < 0.28 ? 'glossy' : 'glossy';

  // Look 2: Soft Contrast — pairs secondary palette tone with velvet matte & French edge
  const contrastFinish =
    secondaryHsl.s > 0.32 ? 'matte' : secondaryHsl.l > 0.65 ? 'pearl' : 'cat-eye';

  // Look 3: Editorial Statement — metallic/crystalline echo of accent shade
  const statementFinish =
    accentHsl.s < 0.2 ? 'chrome' : accentHsl.l < 0.35 ? 'liquid' : 'glitter';

  return [
    {
      id: 'outfit-tonal',
      title: `${primaryToneName} Veil`,
      moodNote: 'Exact tonal match with clean edge geometry',
      swatchColors: [primary, secondary],
      config: {
        shape: 'almond',
        length: 'medium',
        colorId: 'custom',
        customColor: primary,
        finish: tonalFinish,
        details: ['chrome-lines'],
      },
    },
    {
      id: 'outfit-contrast',
      title: 'Atelier Contrast French',
      moodNote: 'Balanced pairing anchored in your secondary shade',
      swatchColors: [secondary, primary],
      config: {
        shape: 'oval',
        length: 'medium',
        colorId: 'custom',
        customColor: secondary,
        finish: contrastFinish,
        details: ['minimal-french'],
      },
    },
    {
      id: 'outfit-statement',
      title: `${accentToneName} Accent`,
      moodNote: 'Light-reactive couture highlight from your palette',
      swatchColors: [accent, primary],
      config: {
        shape: 'coffin',
        length: 'long',
        colorId: 'custom',
        customColor: accent,
        finish: statementFinish,
        details: ['small-crystals'],
      },
    },
  ];
}
