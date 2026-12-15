import {
  AmbianceMode,
  ArtisticDetailId,
  AtelierLocation,
  FingerId,
  GalleryCategory,
  GalleryLook,
  NailColorId,
  NailDesignConfig,
  NailFinish,
  NailLength,
  NailShape,
  PerNailConfigs,
  SkinToneId,
} from '../types/naile';

export const CAMPAIGN_IMAGES = {
  openingPortrait: '/src/assets/images/opening_campaign_portrait_1797330896803.jpg',
  heroHands: '/src/assets/images/hero_sculptural_hands_1797330897427.jpg',
  atelierStill: '/src/assets/images/philosophy_atelier_still_1797330897347.jpg',
  chromeSculptural: '/src/assets/images/gallery_chrome_sculptural_1797330897737.jpg',
  modernFrench: '/src/assets/images/gallery_modern_french_1797330897878.jpg',
  editorialWide: '/src/assets/images/campaign_editorial_wide_1797330899495.jpg',
} as const;

export const FINGER_META: { id: FingerId; label: string; shortLabel: string }[] = [
  { id: 'thumb', label: 'Thumb', shortLabel: 'I' },
  { id: 'index', label: 'Index', shortLabel: 'II' },
  { id: 'middle', label: 'Middle', shortLabel: 'III' },
  { id: 'ring', label: 'Ring', shortLabel: 'IV' },
  { id: 'little', label: 'Little', shortLabel: 'V' },
];

export const DEFAULT_CONFIG: NailDesignConfig = {
  shape: 'almond',
  length: 'medium',
  colorId: 'nude',
  customColor: '#C9B3A5',
  finish: 'glossy',
  details: ['minimal-french'],
};

export interface SeasonalLook {
  seasonLabel: string;
  monthLabel: string;
  title: string;
  note: string;
  swatchHex: string;
  accentHex: string;
  config: NailDesignConfig;
}

/**
 * Look of the Month — update this single object whenever the season changes.
 */
export const LOOK_OF_THE_MONTH: SeasonalLook = {
  seasonLabel: 'Winter Edition',
  monthLabel: 'December',
  title: 'Winter Garnet Crystal',
  note: 'Deep Bordeaux lacquer traced with warm champagne chrome and pinned cuticle frost crystals.',
  swatchHex: '#5E2429',
  accentHex: '#EEDEC4',
  config: {
    shape: 'almond',
    length: 'medium',
    colorId: 'burgundy',
    customColor: '#5E2429',
    finish: 'glazed',
    details: ['chrome-lines', 'small-crystals'],
  },
};

export function createUniformHand(base: NailDesignConfig): PerNailConfigs {
  return {
    thumb: { ...base, details: [...base.details] },
    index: { ...base, details: [...base.details] },
    middle: { ...base, details: [...base.details] },
    ring: { ...base, details: [...base.details] },
    little: { ...base, details: [...base.details] },
  };
}

export function areAllNailsIdentical(perNail: PerNailConfigs): boolean {
  const keys: FingerId[] = ['index', 'middle', 'ring', 'little'];
  const ref = perNail.thumb;
  return keys.every((k) => {
    const cur = perNail[k];
    return (
      cur.shape === ref.shape &&
      cur.length === ref.length &&
      cur.colorId === ref.colorId &&
      cur.customColor === ref.customColor &&
      cur.finish === ref.finish &&
      cur.details.length === ref.details.length &&
      cur.details.every((d) => ref.details.includes(d))
    );
  });
}

export const SHAPE_OPTIONS: {
  id: NailShape;
  label: string;
  note: string;
}[] = [
  { id: 'almond', label: 'Almond', note: 'Tapered silhouette that elongates the hand' },
  { id: 'oval', label: 'Oval', note: 'Balanced natural curve with soft proportion' },
  { id: 'square', label: 'Square', note: 'Clean architectural edge with crisp corners' },
  { id: 'coffin', label: 'Coffin', note: 'Sculpted taper ending in a refined flat plane' },
  { id: 'stiletto', label: 'Stiletto', note: 'Dramatic couture apex with sharp elongation' },
];

export const LENGTH_OPTIONS: {
  id: NailLength;
  label: string;
  extensionMm: string;
}[] = [
  { id: 'short', label: 'Short', extensionMm: '1–2 mm' },
  { id: 'medium', label: 'Medium', extensionMm: '4–6 mm' },
  { id: 'long', label: 'Long', extensionMm: '8–10 mm' },
  { id: 'extra-long', label: 'Extra Long', extensionMm: '12–15 mm' },
];

export const COLOR_OPTIONS: {
  id: Exclude<NailColorId, 'custom'>;
  label: string;
  hex: string;
  tone: string;
}[] = [
  { id: 'nude', label: 'Nude', hex: '#DFC9B8', tone: 'Warm skin-veil beige' },
  { id: 'milky-white', label: 'Milky White', hex: '#F3EFE9', tone: 'Sheer porcelain ivory' },
  { id: 'soft-pink', label: 'Soft Pink', hex: '#D8B7B4', tone: 'Muted dusty rosewater' },
  { id: 'chocolate', label: 'Chocolate', hex: '#3D2A26', tone: 'Deep roasted cacao' },
  { id: 'burgundy', label: 'Burgundy', hex: '#5E2429', tone: 'Velvet Bordeaux plum' },
  { id: 'black', label: 'Black', hex: '#1E1A19', tone: 'Lacquer obsidian ink' },
  { id: 'chrome-silver', label: 'Chrome Silver', hex: '#C8C5BF', tone: 'Liquid architectural pewter' },
];

export const FINISH_OPTIONS: {
  id: NailFinish;
  label: string;
  note: string;
}[] = [
  { id: 'glossy', label: 'Glossy', note: 'High-clarity mirror lacquer reflections' },
  { id: 'matte', label: 'Matte', note: 'Diffused mineral velvet surface' },
  { id: 'chrome', label: 'Chrome', note: 'Burnished liquid metal mirror sheen' },
  { id: 'pearl', label: 'Pearl', note: 'Soft iridescent nacre glow' },
  { id: 'glazed', label: 'Glazed', note: 'Translucent illuminated top veil' },
  { id: 'cat-eye', label: 'Cat-Eye', note: 'Magnetic silk shimmer line' },
  { id: 'glitter', label: 'Glitter', note: 'Subtle crystalline moving sparkle' },
  { id: 'liquid', label: 'Liquid', note: 'Slow gentle ripple across the surface' },
  { id: 'holographic-chrome', label: 'Holographic Chrome', note: 'Prismatic shift with viewing angle' },
];

export interface SkinTonePreset {
  id: SkinToneId;
  label: string;
  undertone: string;
  skinHex: string;
  sheenHex: string;
  swatchHex: string;
  nudeNailHex: string;
}

export const SKIN_TONE_OPTIONS: SkinTonePreset[] = [
  {
    id: 'fair',
    label: 'Fair',
    undertone: 'Cool porcelain',
    skinHex: '#E5C4B4',
    sheenHex: '#FFE2D8',
    swatchHex: '#E8C9B9',
    nudeNailHex: '#EFC9C4',
  },
  {
    id: 'light',
    label: 'Light',
    undertone: 'Soft warm-neutral',
    skinHex: '#D1A68C',
    sheenHex: '#F3CEBA',
    swatchHex: '#D5AC93',
    nudeNailHex: '#E4B8AB',
  },
  {
    id: 'medium',
    label: 'Medium',
    undertone: 'Balanced warm',
    skinHex: '#B9876B',
    sheenHex: '#DFAF94',
    swatchHex: '#BF8E72',
    nudeNailHex: '#D49E8C',
  },
  {
    id: 'olive',
    label: 'Olive',
    undertone: 'Muted golden-olive',
    skinHex: '#AD8864',
    sheenHex: '#D3B38F',
    swatchHex: '#B28E6B',
    nudeNailHex: '#CAA48B',
  },
  {
    id: 'tan',
    label: 'Tan',
    undertone: 'Sunlit golden warm',
    skinHex: '#9A6949',
    sheenHex: '#C28D6B',
    swatchHex: '#A07050',
    nudeNailHex: '#BE896E',
  },
  {
    id: 'brown',
    label: 'Brown',
    undertone: 'Rich toasted warm',
    skinHex: '#7A4F38',
    sheenHex: '#A47156',
    swatchHex: '#80553D',
    nudeNailHex: '#A06D57',
  },
  {
    id: 'deep-brown',
    label: 'Deep Brown',
    undertone: 'Warm espresso-neutral',
    skinHex: '#593625',
    sheenHex: '#825540',
    swatchHex: '#5E3B2A',
    nudeNailHex: '#835443',
  },
  {
    id: 'ebony',
    label: 'Ebony',
    undertone: 'Deep cool-espresso',
    skinHex: '#3B251D',
    sheenHex: '#634337',
    swatchHex: '#422B22',
    nudeNailHex: '#69443A',
  },
];

export interface AmbiancePreset {
  id: AmbianceMode;
  label: string;
  note: string;
  swatchHex: string;
  bgCenter: string;
  bgEdge: string;
  keyPos: [number, number, number];
  keyIntensity: number;
  rimColor: string;
  rimIntensity: number;
  hemiIntensity: number;
  reflectColor: string;
  spotColor: string;
  spotIntensity: number;
  envIntensity: number;
}

export const AMBIANCE_OPTIONS: AmbiancePreset[] = [
  {
    id: 'evening',
    label: 'Evening',
    note: 'Warm candlelight',
    swatchHex: '#D89B5C',
    bgCenter: '#3B2821',
    bgEdge: '#1A120F',
    keyPos: [-2.4, 3.3, 2.3],
    keyIntensity: 1.28,
    rimColor: '#FFB370',
    rimIntensity: 0.72,
    hemiIntensity: 0.34,
    reflectColor: '#FFC480',
    spotColor: '#FFC17A',
    spotIntensity: 1.05,
    envIntensity: 0.44,
  },
  {
    id: 'wedding',
    label: 'Wedding',
    note: 'Soft white daylight',
    swatchHex: '#F3ECE6',
    bgCenter: '#564C48',
    bgEdge: '#2E2725',
    keyPos: [-3.0, 4.4, 2.6],
    keyIntensity: 1.32,
    rimColor: '#F2F6FB',
    rimIntensity: 0.68,
    hemiIntensity: 0.38,
    reflectColor: '#FFFFFF',
    spotColor: '#FFFDFB',
    spotIntensity: 0.85,
    envIntensity: 0.48,
  },
  {
    id: 'beach',
    label: 'Beach',
    note: 'Golden sun',
    swatchHex: '#E8C078',
    bgCenter: '#5E4B3C',
    bgEdge: '#2C231D',
    keyPos: [-4.2, 4.8, 1.8],
    keyIntensity: 1.36,
    rimColor: '#CBE7F2',
    rimIntensity: 0.74,
    hemiIntensity: 0.36,
    reflectColor: '#FFE099',
    spotColor: '#FFE2A4',
    spotIntensity: 0.98,
    envIntensity: 0.5,
  },
  {
    id: 'office',
    label: 'Office',
    note: 'Neutral light',
    swatchHex: '#CFD6DE',
    bgCenter: '#4A4D52',
    bgEdge: '#24262A',
    keyPos: [-1.8, 4.8, 2.8],
    keyIntensity: 1.3,
    rimColor: '#DCE6F2',
    rimIntensity: 0.65,
    hemiIntensity: 0.37,
    reflectColor: '#DCE9F8',
    spotColor: '#F5FAFF',
    spotIntensity: 0.82,
    envIntensity: 0.46,
  },
];

export const DETAIL_OPTIONS: {
  id: ArtisticDetailId;
  label: string;
  note: string;
}[] = [
  { id: 'minimal-french', label: 'Minimal French Tips', note: 'Ultra-thin precision edge contour' },
  { id: 'chrome-lines', label: 'Chrome Lines', note: 'Fine architectural metallic tracing' },
  { id: 'small-crystals', label: 'Small Crystals', note: 'Micro-pavé placement at cuticle' },
  { id: 'abstract-patterns', label: 'Abstract Patterns', note: 'Organic fluid brushstroke composition' },
  { id: '3d-details', label: '3D Relief', note: 'Raised sculpted gel relief accent' },
];

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  'All',
  'Minimal Elegance',
  'Sculptural Chrome',
  'Modern French',
  'Soft Romantic',
  'Avant-Garde',
  'Artistic Details',
];

export const GALLERY_LOOKS: GalleryLook[] = [
  {
    id: 'look-travertine-veil',
    plateNumber: 'Plate 01',
    title: 'Travertine Silk Veil',
    category: 'Minimal Elegance',
    subtitle: 'Almond · Milky White · Glazed Micro-Line',
    description:
      'A study in quiet restraint. Semi-translucent porcelain pigment layered beneath a whisper-thin champagne contour along the free edge.',
    techniqueNote: 'Three sheer builder coats cured to glass clarity, hand-lined with 000 sable brush.',
    season: 'Autumn / Winter Archive',
    layoutSpan: 'tall',
    imageUrl: CAMPAIGN_IMAGES.heroHands,
    imageAlt: 'Graceful hands resting on raw travertine stone wearing sheer milky almond nails with fine champagne edge detail',
    presetConfig: {
      shape: 'almond',
      length: 'medium',
      colorId: 'milky-white',
      customColor: '#F3EFE9',
      finish: 'glazed',
      details: ['chrome-lines'],
    },
  },
  {
    id: 'look-liquid-pewter',
    plateNumber: 'Plate 02',
    title: 'Liquid Champagne Relief',
    category: 'Sculptural Chrome',
    subtitle: 'Almond · Chrome Silver · 3D Ridged Chrome',
    description:
      'Inspired by hammered modernist silverwork. Light fractures across fine sculpted relief ridges finished in muted champagne-pewter mirror powder.',
    techniqueNote: 'Micro-ribbed builder architecture sealed under non-tarnish liquid mirror topcoat.',
    season: 'Atelier Monograph IV',
    layoutSpan: 'tall',
    imageUrl: CAMPAIGN_IMAGES.chromeSculptural,
    imageAlt: 'Macro beauty shot of sculpted almond nails in liquid muted champagne chrome against dark chocolate cashmere',
    presetConfig: {
      shape: 'almond',
      length: 'long',
      colorId: 'chrome-silver',
      customColor: '#C8C5BF',
      finish: 'chrome',
      details: ['3d-details'],
    },
  },
  {
    id: 'look-espresso-french',
    plateNumber: 'Plate 03',
    title: 'Espresso Line French',
    category: 'Modern French',
    subtitle: 'Oval · Soft Pink · Deep Chocolate Micro-Tip',
    description:
      'Reimagining the classic French contour through contemporary warmth. A translucent dusty-rose bed anchored by a razor-thin dark cacao arc.',
    techniqueNote: 'Custom-blended sheer rose base with single-stroke dark chocolate French contour.',
    season: 'Parisian Editions',
    layoutSpan: 'wide',
    imageUrl: CAMPAIGN_IMAGES.modernFrench,
    imageAlt: 'Elegant hands beside warm ceramic vessel wearing sheer dusty-rose oval nails with ultra-fine dark espresso French tips',
    presetConfig: {
      shape: 'oval',
      length: 'short',
      colorId: 'soft-pink',
      customColor: '#D8B7B4',
      finish: 'glossy',
      details: ['minimal-french'],
    },
  },
  {
    id: 'look-bordeaux-monolith',
    plateNumber: 'Plate 04',
    title: 'Bordeaux Nocturne',
    category: 'Avant-Garde',
    subtitle: 'Stiletto · Burgundy · High-Gloss Lacquer',
    description:
      'Sculptural length balanced by rich wine-soaked depth. Clean, unornamented geometry that commands presence beside tailored wool and bare skin.',
    techniqueNote: 'Architectural apex extension with deep crimson-chocolate pigment saturation.',
    season: 'Campaign Feature',
    layoutSpan: 'wide',
    imageUrl: CAMPAIGN_IMAGES.editorialWide,
    imageAlt: 'Editorial portrait in tailored camel wool coat showing deep burgundy-chocolate manicured nails',
    presetConfig: {
      shape: 'stiletto',
      length: 'long',
      colorId: 'burgundy',
      customColor: '#5E2429',
      finish: 'glossy',
      details: [],
    },
  },
  {
    id: 'look-nacre-blush',
    plateNumber: 'Plate 05',
    title: 'Nacre & Rosewater',
    category: 'Soft Romantic',
    subtitle: 'Almond · Soft Pink · Pearl Nacre · Micro-Crystal',
    description:
      'Luminous mother-of-pearl sheen drifting across warm rosewater silk, punctuated at the lunula by a single pinned micro-crystal.',
    techniqueNote: 'Crushed mineral pearl pigment veiled over translucent blush gel.',
    season: 'Bridal & Couture',
    layoutSpan: 'square',
    imageAlt: 'Studio plate study of soft pink pearl almond nails with single cuticle micro-crystal placement',
    presetConfig: {
      shape: 'almond',
      length: 'medium',
      colorId: 'soft-pink',
      customColor: '#D8B7B4',
      finish: 'pearl',
      details: ['small-crystals'],
    },
  },
  {
    id: 'look-calligraphic-ink',
    plateNumber: 'Plate 06',
    title: 'Ink & Gilt Fragment',
    category: 'Artistic Details',
    subtitle: 'Coffin · Nude · Abstract Pattern · Chrome Lines',
    description:
      'Asymmetric fluid ink ribbons suspended over warm sand nude, traced with hairline champagne leafing for gallery-grade negative space.',
    techniqueNote: 'Hand-painted abstract brushwork encapsulated beneath satin-glass overlay.',
    season: 'Atelier Study',
    layoutSpan: 'square',
    imageAlt: 'Studio plate study of coffin nude nails with fluid abstract brushwork and delicate chrome lines',
    presetConfig: {
      shape: 'coffin',
      length: 'long',
      colorId: 'nude',
      customColor: '#DFC9B8',
      finish: 'matte',
      details: ['abstract-patterns', 'chrome-lines'],
    },
  },
  {
    id: 'look-obsidian-velvet',
    plateNumber: 'Plate 07',
    title: 'Velvet Magnetite',
    category: 'Avant-Garde',
    subtitle: 'Square · Black · Cat-Eye Silk · 3D Drop',
    description:
      'Architectural square silhouettes charged with magnetic cat-eye shimmer that shifts like brushed silk slate under directional light.',
    techniqueNote: 'Dual-pole magnetic dispersion over deep espresso-black base with clear raised drop.',
    season: 'Nocturne Collection',
    layoutSpan: 'square',
    imageAlt: 'Studio plate study of square black cat-eye nails with sculpted transparent 3D gel droplet',
    presetConfig: {
      shape: 'square',
      length: 'medium',
      colorId: 'black',
      customColor: '#1E1A19',
      finish: 'cat-eye',
      details: ['3d-details'],
    },
  },
  {
    id: 'look-ivory-atelier',
    plateNumber: 'Plate 08',
    title: 'Pure Cashmere French',
    category: 'Minimal Elegance',
    subtitle: 'Square · Nude · Minimal French · Matte Velvet',
    description:
      'Barely-there warm ivory-nude perfected with a matte mineral seal and tone-on-tone satin tip contrast.',
    techniqueNote: 'Matte mineral finish paired with glossy ivory hairline edge contrast.',
    season: 'Permanent Collection',
    layoutSpan: 'square',
    imageAlt: 'Studio plate study of short square matte nude nails with subtle tonal French tip',
    presetConfig: {
      shape: 'square',
      length: 'short',
      colorId: 'nude',
      customColor: '#DFC9B8',
      finish: 'matte',
      details: ['minimal-french'],
    },
  },
];

export const ATELIER_LOCATIONS: AtelierLocation[] = [
  {
    id: 'paris',
    city: 'Paris',
    district: 'Le Marais — Flagship Salon',
    address: '14 Rue des Archives, 75004 Paris',
    hours: 'Tue – Sat · 10:00 – 19:30',
    phone: '+33 1 42 78 90 14',
    specialty: 'Sculptural Extensions & Bespoke Couture Sets',
  },
  {
    id: 'milan',
    city: 'Milan',
    district: 'Brera — Private Studio',
    address: 'Via Solferino 22, 20121 Milano',
    hours: 'Tue – Sat · 10:30 – 19:30',
    phone: '+39 02 8941 5502',
    specialty: 'Editorial Campaign Prep & Minimalist Care',
  },
  {
    id: 'tokyo',
    city: 'Tokyo',
    district: 'Minami-Aoyama — Atelier',
    address: '5-7-21 Minami-Aoyama, Minato-ku',
    hours: 'Wed – Sun · 11:00 – 20:00',
    phone: '+81 3 5485 1190',
    specialty: '3D Relief Artistry & Japanese Soft-Gel Craft',
  },
];

export function resolveColorHex(
  config: NailDesignConfig,
  skinToneId: SkinToneId = 'light'
): string {
  if (config.colorId === 'custom') {
    return config.customColor;
  }
  if (config.colorId === 'nude') {
    const tone = SKIN_TONE_OPTIONS.find((s) => s.id === skinToneId);
    return tone ? tone.nudeNailHex : '#E4B8AB';
  }
  const found = COLOR_OPTIONS.find((c) => c.id === config.colorId);
  return found ? found.hex : '#E4B8AB';
}

export function resolveColorLabel(config: NailDesignConfig): string {
  if (config.colorId === 'custom') {
    return `Custom (${config.customColor.toUpperCase()})`;
  }
  const found = COLOR_OPTIONS.find((c) => c.id === config.colorId);
  return found ? found.label : 'Nude';
}

export function estimateHandMinutes(perNail: PerNailConfigs): number {
  const fingers = Object.values(perNail);
  const maxLengthScore = Math.max(
    ...fingers.map((c) => (c.length === 'extra-long' ? 25 : c.length === 'long' ? 15 : 0))
  );
  const uniqueDetails = new Set(fingers.flatMap((c) => c.details));
  const mixedSetBonus = areAllNailsIdentical(perNail) ? 0 : 15;
  return 60 + maxLengthScore + uniqueDetails.size * 12 + mixedSetBonus;
}

export function formatHandSummary(perNail: PerNailConfigs): string {
  if (areAllNailsIdentical(perNail)) {
    const c = perNail.middle;
    const shapeLabel = SHAPE_OPTIONS.find((s) => s.id === c.shape)?.label ?? c.shape;
    const lenLabel = LENGTH_OPTIONS.find((l) => l.id === c.length)?.label ?? c.length;
    const finLabel = FINISH_OPTIONS.find((f) => f.id === c.finish)?.label ?? c.finish;
    const colLabel = resolveColorLabel(c);
    const detLabels = DETAIL_OPTIONS.filter((d) => c.details.includes(d.id)).map(
      (d) => d.label
    );
    return `${lenLabel} ${shapeLabel} · ${colLabel} · ${finLabel}${
      detLabels.length > 0 ? ` · ${detLabels.join(', ')}` : ''
    }`;
  }

  const shapes = Array.from(
    new Set(
      Object.values(perNail).map(
        (c) => SHAPE_OPTIONS.find((s) => s.id === c.shape)?.label ?? c.shape
      )
    )
  );
  const finishes = Array.from(
    new Set(
      Object.values(perNail).map(
        (c) => FINISH_OPTIONS.find((f) => f.id === c.finish)?.label ?? c.finish
      )
    )
  );
  return `Bespoke 5-Nail Set (${shapes.join('/')} · ${finishes.join('/')})`;
}
