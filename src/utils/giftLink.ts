import {
  AmbianceMode,
  ArtisticDetailId,
  NailColorId,
  NailDesignConfig,
  NailFinish,
  NailLength,
  NailShape,
  SkinToneId,
} from '../types/naile';
import {
  AMBIANCE_OPTIONS,
  COLOR_OPTIONS,
  DETAIL_OPTIONS,
  FINISH_OPTIONS,
  LENGTH_OPTIONS,
  SHAPE_OPTIONS,
  SKIN_TONE_OPTIONS,
} from '../data/naileData';

export interface SharedGiftPayload {
  title: string;
  message: string;
  ambiance: AmbianceMode;
  skinTone: SkinToneId;
  config: NailDesignConfig;
}

const VALID_SHAPES = new Set<string>(SHAPE_OPTIONS.map((s) => s.id));
const VALID_LENGTHS = new Set<string>(LENGTH_OPTIONS.map((l) => l.id));
const VALID_COLORS = new Set<string>([...COLOR_OPTIONS.map((c) => c.id), 'custom']);
const VALID_FINISHES = new Set<string>(FINISH_OPTIONS.map((f) => f.id));
const VALID_DETAILS = new Set<string>(DETAIL_OPTIONS.map((d) => d.id));
const VALID_AMBIANCES = new Set<string>(AMBIANCE_OPTIONS.map((a) => a.id));
const VALID_SKIN_TONES = new Set<string>(SKIN_TONE_OPTIONS.map((s) => s.id));

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r/g, '').trim().slice(0, maxLen);
}

function sanitizeHex(value: unknown): string {
  if (typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return '#DFC9B8';
}

export function buildGiftShareUrl(payload: SharedGiftPayload): string {
  const compact = {
    t: payload.title.slice(0, 50),
    m: payload.message.slice(0, 220),
    a: payload.ambiance,
    st: payload.skinTone,
    c: {
      s: payload.config.shape,
      l: payload.config.length,
      ci: payload.config.colorId,
      cc: payload.config.customColor,
      f: payload.config.finish,
      d: payload.config.details,
    },
  };

  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const encoded = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}?gift=${encoded}`;
}

export function parseGiftFromUrl(search: string): SharedGiftPayload | null {
  try {
    const params = new URLSearchParams(search);
    const token = params.get('gift');
    if (!token || token.length > 2048) return null;

    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const raw = JSON.parse(json) as {
      t?: unknown;
      m?: unknown;
      a?: unknown;
      st?: unknown;
      c?: {
        s?: unknown;
        l?: unknown;
        ci?: unknown;
        cc?: unknown;
        f?: unknown;
        d?: unknown;
      };
    };

    if (!raw || typeof raw !== 'object' || !raw.c || typeof raw.c !== 'object') {
      return null;
    }

    const shape: NailShape = VALID_SHAPES.has(String(raw.c.s))
      ? (raw.c.s as NailShape)
      : 'almond';
    const length: NailLength = VALID_LENGTHS.has(String(raw.c.l))
      ? (raw.c.l as NailLength)
      : 'medium';
    const colorId: NailColorId = VALID_COLORS.has(String(raw.c.ci))
      ? (raw.c.ci as NailColorId)
      : 'nude';
    const customColor = sanitizeHex(raw.c.cc);
    const finish: NailFinish = VALID_FINISHES.has(String(raw.c.f))
      ? (raw.c.f as NailFinish)
      : 'glossy';
    const details: ArtisticDetailId[] = Array.isArray(raw.c.d)
      ? Array.from(
          new Set(
            raw.c.d.filter(
              (item): item is ArtisticDetailId =>
                typeof item === 'string' && VALID_DETAILS.has(item)
            )
          )
        )
      : [];

    const ambiance: AmbianceMode = VALID_AMBIANCES.has(String(raw.a))
      ? (raw.a as AmbianceMode)
      : 'wedding';
    const skinTone: SkinToneId = VALID_SKIN_TONES.has(String(raw.st))
      ? (raw.st as SkinToneId)
      : 'light';

    return {
      title: sanitizeText(raw.t, 50) || 'Bespoke Gift Look',
      message: sanitizeText(raw.m, 220),
      ambiance,
      skinTone,
      config: {
        shape,
        length,
        colorId,
        customColor,
        finish,
        details,
      },
    };
  } catch {
    return null;
  }
}
