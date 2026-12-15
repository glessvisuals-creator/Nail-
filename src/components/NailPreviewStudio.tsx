import { useId, useState } from 'react';
import {
  ArtisticDetailId,
  NailDesignConfig,
  NailFinish,
  NailLength,
  NailShape,
} from '../types/naile';
import {
  FINISH_OPTIONS,
  LENGTH_OPTIONS,
  SHAPE_OPTIONS,
  resolveColorHex,
  resolveColorLabel,
} from '../data/naileData';

interface NailPathGeometry {
  outline: string;
  frenchTip: string;
  chromeLine: string;
  abstractPath: string;
  specularPath: string;
  tipY: number;
  baseY: number;
  width: number;
}

const LENGTH_EXTENSION: Record<NailLength, number> = {
  short: 0,
  medium: 14,
  long: 28,
  'extra-long': 42,
};

/**
 * Generates an accurate SVG path for a nail plate centered horizontally at x=50,
 * anchored at the cuticle base (y=130) and extending upward toward y = 52 - ext.
 */
function buildNailGeometry(shape: NailShape, length: NailLength): NailPathGeometry {
  const ext = LENGTH_EXTENSION[length];
  const baseY = 132;
  const sideStart = 76;
  const tipY = 56 - ext;
  const halfW = 24;
  const left = 50 - halfW;
  const right = 50 + halfW;

  let outline = '';
  let frenchTip = '';
  let chromeLine = '';

  switch (shape) {
    case 'almond': {
      const shoulderY = tipY + 26 + ext * 0.15;
      outline = `M ${left} ${baseY - 14} C ${left} ${baseY + 4}, ${right} ${baseY + 4}, ${right} ${baseY - 14} L ${right} ${sideStart} C ${right} ${shoulderY}, 60 ${tipY}, 50 ${tipY} C 40 ${tipY}, ${left} ${shoulderY}, ${left} ${sideStart} Z`;
      const fY = tipY + 14;
      frenchTip = `M ${left + 4.5} ${fY + 6} Q 50 ${fY + 13}, ${right - 4.5} ${fY + 6} C ${right - 2} ${tipY + 9}, 58 ${tipY}, 50 ${tipY} C 42 ${tipY}, ${left + 2} ${tipY + 9}, ${left + 4.5} ${fY + 6} Z`;
      chromeLine = `M ${left + 3} ${sideStart - 6} C ${left + 3} ${shoulderY}, 42 ${tipY + 4}, 50 ${tipY + 4} C 58 ${tipY + 4}, ${right - 3} ${shoulderY}, ${right - 3} ${sideStart - 6}`;
      break;
    }
    case 'oval': {
      const topCurve = tipY + 4;
      outline = `M ${left} ${baseY - 14} C ${left} ${baseY + 4}, ${right} ${baseY + 4}, ${right} ${baseY - 14} L ${right} ${topCurve + 18} C ${right} ${tipY}, 64 ${tipY}, 50 ${tipY} C 36 ${tipY}, ${left} ${tipY}, ${left} ${topCurve + 18} Z`;
      const fY = tipY + 14;
      frenchTip = `M ${left + 1.5} ${fY + 3} Q 50 ${fY + 11}, ${right - 1.5} ${fY + 3} C ${right - 1} ${tipY + 2}, 62 ${tipY}, 50 ${tipY} C 38 ${tipY}, ${left + 1} ${tipY + 2}, ${left + 1.5} ${fY + 3} Z`;
      chromeLine = `M ${left + 3.5} ${sideStart - 2} L ${left + 3.5} ${topCurve + 18} C ${left + 3.5} ${tipY + 5}, 40 ${tipY + 4}, 50 ${tipY + 4}`;
      break;
    }
    case 'square': {
      const cornerR = 4;
      outline = `M ${left} ${baseY - 14} C ${left} ${baseY + 4}, ${right} ${baseY + 4}, ${right} ${baseY - 14} L ${right} ${tipY + cornerR} Q ${right} ${tipY}, ${right - cornerR} ${tipY} L ${left + cornerR} ${tipY} Q ${left} ${tipY}, ${left} ${tipY + cornerR} Z`;
      const fY = tipY + 11;
      frenchTip = `M ${left} ${fY} Q 50 ${fY + 7}, ${right} ${fY} L ${right} ${tipY + cornerR} Q ${right} ${tipY}, ${right - cornerR} ${tipY} L ${left + cornerR} ${tipY} Q ${left} ${tipY}, ${left} ${tipY + cornerR} Z`;
      chromeLine = `M ${left + 4} ${baseY - 22} L ${left + 4} ${tipY + 5} L ${right - 4} ${tipY + 5}`;
      break;
    }
    case 'coffin': {
      const topHalf = 11.5;
      outline = `M ${left} ${baseY - 14} C ${left} ${baseY + 4}, ${right} ${baseY + 4}, ${right} ${baseY - 14} L ${right - 1} ${sideStart} L ${50 + topHalf} ${tipY + 2} Q ${50 + topHalf - 1} ${tipY}, ${50 + topHalf - 3} ${tipY} L ${50 - topHalf + 3} ${tipY} Q ${50 - topHalf + 1} ${tipY}, ${50 - topHalf} ${tipY + 2} L ${left + 1} ${sideStart} Z`;
      const fY = tipY + 12;
      const midSlopeX = 14.5;
      frenchTip = `M ${50 - midSlopeX} ${fY} Q 50 ${fY + 6}, ${50 + midSlopeX} ${fY} L ${50 + topHalf} ${tipY + 2} Q ${50 + topHalf - 1} ${tipY}, ${50 + topHalf - 3} ${tipY} L ${50 - topHalf + 3} ${tipY} Q ${50 - topHalf + 1} ${tipY}, ${50 - topHalf} ${tipY + 2} Z`;
      chromeLine = `M ${left + 4.5} ${sideStart - 4} L ${50 - topHalf + 3} ${tipY + 4} L ${50 + topHalf - 3} ${tipY + 4}`;
      break;
    }
    case 'stiletto': {
      const apexY = tipY - 4;
      outline = `M ${left} ${baseY - 14} C ${left} ${baseY + 4}, ${right} ${baseY + 4}, ${right} ${baseY - 14} L ${right - 1} ${sideStart + 6} Q ${right - 6} ${tipY + 34}, 50 ${apexY} Q ${left + 6} ${tipY + 34}, ${left + 1} ${sideStart + 6} Z`;
      const fY = apexY + 20;
      frenchTip = `M ${39} ${fY} Q 50 ${fY + 8}, ${61} ${fY} Q ${57} ${apexY + 10}, 50 ${apexY} Q ${43} ${apexY + 10}, ${39} ${fY} Z`;
      chromeLine = `M ${left + 5} ${sideStart} Q 42 ${tipY + 28}, 50 ${apexY + 6} Q 58 ${tipY + 28}, ${right - 5} ${sideStart}`;
      break;
    }
  }

  const abstractPath = `M ${left + 5} ${baseY - 34} C 42 ${baseY - 56}, 64 ${sideStart - 6}, 54 ${tipY + 18}`;
  const specularPath = `M 36 ${baseY - 22} C 35 ${sideStart}, 38 ${tipY + 18}, 43 ${tipY + 10}`;

  return {
    outline,
    frenchTip,
    chromeLine,
    abstractPath,
    specularPath,
    tipY,
    baseY,
    width: halfW * 2,
  };
}

function shiftHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(((num >> 16) & 0xff) + amount);
  const g = clamp(((num >> 8) & 0xff) + amount);
  const b = clamp((num & 0xff) + amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

interface SingleNailSvgProps {
  config: NailDesignConfig;
  scale?: number;
  className?: string;
}

/**
 * Renders one precision nail plate SVG (reusable for both the interactive studio and bespoke gallery plates).
 */
export function SingleNailSvg({ config, className = '' }: SingleNailSvgProps) {
  const uid = useId().replace(/:/g, '');
  const baseHex = resolveColorHex(config);
  const darkBase = isDarkHex(baseHex);
  const lighterHex = shiftHex(baseHex, 34);
  const deeperHex = shiftHex(baseHex, -28);
  const geom = buildNailGeometry(config.shape, config.length);

  const hasDetail = (id: ArtisticDetailId) => config.details.includes(id);

  const frenchColor =
    config.colorId === 'milky-white' || config.colorId === 'nude' || config.colorId === 'soft-pink'
      ? '#332522'
      : '#F5F0E9';

  const chromeStroke = darkBase ? '#E6D6C0' : '#8E7354';
  const abstractStroke = darkBase ? '#E7D8C5' : '#332522';

  return (
    <svg viewBox="0 0 100 170" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`base-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={lighterHex} />
          <stop offset="52%" stopColor={baseHex} />
          <stop offset="100%" stopColor={deeperHex} />
        </linearGradient>

        <linearGradient id={`chrome-${uid}`} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stopColor={deeperHex} />
          <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.88" />
          <stop offset="52%" stopColor={baseHex} />
          <stop offset="76%" stopColor={lighterHex} />
          <stop offset="100%" stopColor={deeperHex} />
        </linearGradient>

        <radialGradient id={`pearl-${uid}`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFFDF9" stopOpacity="0.72" />
          <stop offset="48%" stopColor="#E9D7D4" stopOpacity="0.28" />
          <stop offset="100%" stopColor={deeperHex} stopOpacity="0.18" />
        </radialGradient>

        <linearGradient id={`cateye-${uid}`} x1="0" y1="0.8" x2="1" y2="0.2">
          <stop offset="0%" stopColor={baseHex} stopOpacity="0" />
          <stop offset="38%" stopColor="#E7D8C5" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#FFF9F0" stopOpacity="0.78" />
          <stop offset="62%" stopColor="#E7D8C5" stopOpacity="0.15" />
          <stop offset="100%" stopColor={baseHex} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`glazed-${uid}`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.58" />
          <stop offset="40%" stopColor="#F5E9E2" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.34" />
        </linearGradient>

        <clipPath id={`clip-${uid}`}>
          <path d={geom.outline} />
        </clipPath>
      </defs>

      {/* Soft anatomical finger silhouette behind nail */}
      <path
        d="M 20 170 L 22 92 C 22 68, 78 68, 78 92 L 80 170 Z"
        fill="#E5CBB9"
        opacity="0.92"
      />
      <path
        d="M 23 128 C 23 144, 77 144, 77 128"
        fill="none"
        stroke="#C5A28D"
        strokeWidth="1.2"
        opacity="0.55"
      />

      {/* Soft cast shadow under extended nail */}
      <path
        d={geom.outline}
        fill="#332522"
        opacity="0.16"
        transform="translate(1.5, 3)"
      />

      {/* Main Nail Base */}
      <path
        d={geom.outline}
        fill={config.finish === 'chrome' ? `url(#chrome-${uid})` : `url(#base-${uid})`}
        stroke={darkBase ? '#2A1E1B' : '#B7A184'}
        strokeWidth="0.75"
      />

      {/* Finish Overlay Layers clipped to nail silhouette */}
      <g clipPath={`url(#clip-${uid})`}>
        {config.finish === 'pearl' && (
          <rect x="0" y="0" width="100" height="170" fill={`url(#pearl-${uid})`} />
        )}
        {config.finish === 'glazed' && (
          <rect x="0" y="0" width="100" height="170" fill={`url(#glazed-${uid})`} />
        )}
        {config.finish === 'cat-eye' && (
          <rect x="0" y="0" width="100" height="170" fill={`url(#cateye-${uid})`} />
        )}
        {config.finish === 'matte' && (
          <rect x="0" y="0" width="100" height="170" fill="#F5F0E9" opacity="0.12" />
        )}

        {/* Lunula (subtle cuticle crescent) for sheer shades */}
        {(config.colorId === 'nude' ||
          config.colorId === 'milky-white' ||
          config.colorId === 'soft-pink') && (
          <ellipse cx="50" cy="126" rx="14" ry="8" fill="#FFFBF5" opacity="0.26" />
        )}

        {/* Detail: Minimal French Tips */}
        {hasDetail('minimal-french') && (
          <path d={geom.frenchTip} fill={frenchColor} opacity="0.92" />
        )}

        {/* Detail: Abstract Patterns */}
        {hasDetail('abstract-patterns') && (
          <g fill="none" strokeLinecap="round">
            <path
              d={geom.abstractPath}
              stroke={abstractStroke}
              strokeWidth="2.1"
              opacity="0.72"
            />
            <path
              d={`M 64 114 C 52 96, 36 86, 46 ${geom.tipY + 26}`}
              stroke="#B7A184"
              strokeWidth="1.4"
              opacity="0.85"
            />
          </g>
        )}

        {/* Detail: Chrome Lines */}
        {hasDetail('chrome-lines') && (
          <path
            d={geom.chromeLine}
            fill="none"
            stroke={chromeStroke}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.95"
          />
        )}

        {/* Detail: 3D Details (raised sculptural droplet & ridge) */}
        {hasDetail('3d-details') && (
          <g>
            <ellipse
              cx="53"
              cy={Math.max(geom.tipY + 24, 72)}
              rx="6.5"
              ry="10"
              fill="#FFFFFF"
              fillOpacity="0.28"
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth="0.9"
            />
            <ellipse
              cx="50.5"
              cy={Math.max(geom.tipY + 21, 69)}
              rx="2.1"
              ry="3.6"
              fill="#FFFFFF"
              fillOpacity="0.75"
            />
          </g>
        )}

        {/* Detail: Small Crystals */}
        {hasDetail('small-crystals') && (
          <g>
            <polygon
              points="50,111 53.5,114.5 50,118 46.5,114.5"
              fill="#FFFFFF"
              stroke="#B7A184"
              strokeWidth="0.7"
            />
            <circle cx="43.5" cy="117" r="1.4" fill="#FFFDF9" opacity="0.9" />
            <circle cx="56.5" cy="117" r="1.4" fill="#FFFDF9" opacity="0.9" />
          </g>
        )}

        {/* Glossy / Glazed / Chrome Specular Highlight */}
        {config.finish !== 'matte' && (
          <path
            d={geom.specularPath}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={config.finish === 'glossy' || config.finish === 'glazed' ? '3.4' : '2.2'}
            strokeLinecap="round"
            opacity={config.finish === 'glossy' ? 0.56 : 0.38}
          />
        )}
      </g>
    </svg>
  );
}

interface NailPreviewStudioProps {
  config: NailDesignConfig;
  compact?: boolean;
}

export function NailPreviewStudio({ config, compact = false }: NailPreviewStudioProps) {
  const [viewMode, setViewMode] = useState<'hand' | 'macro'>('hand');
  const shapeLabel = SHAPE_OPTIONS.find((s) => s.id === config.shape)?.label ?? config.shape;
  const lengthLabel = LENGTH_OPTIONS.find((l) => l.id === config.length)?.label ?? config.length;
  const finishLabel = FINISH_OPTIONS.find((f) => f.id === config.finish)?.label ?? config.finish;
  const colorLabel = resolveColorLabel(config);

  const fingers = [
    { name: 'Thumb', x: 56, y: 174, rot: -26, scale: 0.92 },
    { name: 'Index', x: 112, y: 84, rot: -7, scale: 0.96 },
    { name: 'Middle', x: 170, y: 58, rot: 0, scale: 1.02 },
    { name: 'Ring', x: 228, y: 78, rot: 7, scale: 0.95 },
    { name: 'Little', x: 282, y: 118, rot: 14, scale: 0.8 },
  ];

  return (
    <div className="relative flex flex-col justify-between overflow-hidden border border-[#332522]/12 bg-gradient-to-b from-[#EDE4D8] via-[#E5D8C8] to-[#D8C8B8]">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#332522]/10 px-5 py-3.5">
        <div className="flex items-center gap-2 text-xs tracking-wide text-[#332522]/75">
          <span>Atelier Preview</span>
          <span aria-hidden="true">·</span>
          <span>{shapeLabel}</span>
          <span aria-hidden="true">/</span>
          <span>{finishLabel}</span>
        </div>

        {!compact && (
          <div className="flex items-center border border-[#332522]/15 bg-[#F5F0E9]/80 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('hand')}
              className={`px-3 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'hand'
                  ? 'bg-[#332522] text-[#F5F0E9]'
                  : 'text-[#332522]/75 hover:text-[#332522]'
              }`}
            >
              Hand Study
            </button>
            <button
              type="button"
              onClick={() => setViewMode('macro')}
              className={`px-3 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'macro'
                  ? 'bg-[#332522] text-[#F5F0E9]'
                  : 'text-[#332522]/75 hover:text-[#332522]'
              }`}
            >
              Macro Plate
            </button>
          </div>
        )}
      </div>

      {/* Interactive Render Stage */}
      <div
        className={`relative flex items-center justify-center px-6 ${
          compact ? 'min-h-[320px] py-6' : 'min-h-[410px] sm:min-h-[460px] py-8'
        }`}
      >
        {/* Subtle travertine sunlight beam */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_28%_22%,rgba(255,252,247,0.65),transparent_58%)]"
        />

        {viewMode === 'hand' ? (
          <div className="relative w-full max-w-[360px]">
            <svg
              viewBox="0 0 360 360"
              className="w-full h-auto drop-shadow-[0_22px_28px_rgba(51,37,34,0.12)]"
              role="img"
              aria-label={`Live nail preview: ${lengthLabel} ${shapeLabel} nails in ${colorLabel} with ${finishLabel} finish`}
            >
              {/* Sculptural Palm & Wrist Silhouette */}
              <path
                d="M 118 360 L 116 268 C 92 248, 72 222, 62 198 L 96 186 C 108 206, 118 214, 125 212 L 120 120 L 154 118 L 159 194 L 172 94 L 206 94 L 208 192 L 228 112 L 258 118 L 248 204 L 274 148 L 302 158 L 272 254 C 264 282, 246 306, 236 360 Z"
                fill="#E8CFC0"
                stroke="#CEAE9A"
                strokeWidth="1"
              />
              {/* Subtle knuckle & silk shading */}
              <path
                d="M 134 236 Q 190 222, 248 242"
                fill="none"
                stroke="#C9A794"
                strokeWidth="1.2"
                opacity="0.4"
              />

              {/* Five Sculpted Fingers with Live Nail Plates */}
              {fingers.map((f) => (
                <g
                  key={f.name}
                  transform={`translate(${f.x}, ${f.y}) rotate(${f.rot}) scale(${f.scale * 0.56})`}
                >
                  <SingleNailSvg config={config} className="w-[100px] h-[170px] overflow-visible" />
                </g>
              ))}
            </svg>
          </div>
        ) : (
          <div className="relative flex flex-col items-center justify-center py-4">
            <div className="w-[180px] sm:w-[210px] drop-shadow-[0_24px_30px_rgba(51,37,34,0.16)]">
              <SingleNailSvg config={config} className="w-full h-auto overflow-visible" />
            </div>
          </div>
        )}
      </div>

      {/* Studio Caption Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#332522]/10 bg-[#F5F0E9]/65 px-5 py-3 text-xs text-[#332522]/80">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-block h-3.5 w-3.5 border border-[#332522]/25"
            style={{ backgroundColor: resolveColorHex(config) }}
            aria-hidden="true"
          />
          <span className="font-medium text-[#332522]">{colorLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{lengthLabel}</span>
        </div>
        <span className="text-[#332522]/65">
          {config.details.length === 0
            ? 'Unadorned surface'
            : `${config.details.length} ${config.details.length === 1 ? 'detail' : 'details'} applied`}
        </span>
      </div>
    </div>
  );
}
