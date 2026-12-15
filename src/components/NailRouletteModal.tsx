import { useCallback, useEffect, useRef, useState } from 'react';
import { Disc3, Sparkles, X } from 'lucide-react';
import { NailDesignConfig, SkinToneId } from '../types/naile';
import {
  FINISH_OPTIONS,
  LENGTH_OPTIONS,
  SHAPE_OPTIONS,
  resolveColorHex,
  resolveColorLabel,
} from '../data/naileData';
import { SingleNailSvg } from './NailPreviewStudio';
import { playCrystalClick } from '../utils/crystalSound';

interface NailRouletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  skinTone: SkinToneId;
  onApplyLook: (config: NailDesignConfig, lookName: string) => void;
}

interface RouletteLookPreset {
  id: string;
  name: string;
  moodNote: string;
  config: NailDesignConfig;
}

const ROULETTE_LOOKS: RouletteLookPreset[] = [
  {
    id: 'glazed-rosewood',
    name: 'Glazed Rosewood',
    moodNote: 'Sheer rosewater pearl veiled in sunlit glass',
    config: {
      shape: 'almond',
      length: 'medium',
      colorId: 'soft-pink',
      customColor: '#D8B7B4',
      finish: 'glazed',
      details: ['small-crystals'],
    },
  },
  {
    id: 'velvet-bordeaux',
    name: 'Velvet Bordeaux',
    moodNote: 'Deep wine lacquer with sculpted stiletto poise',
    config: {
      shape: 'stiletto',
      length: 'long',
      colorId: 'burgundy',
      customColor: '#5E2429',
      finish: 'glossy',
      details: [],
    },
  },
  {
    id: 'champagne-mirror',
    name: 'Champagne Mirror',
    moodNote: 'Liquid pewter chrome with fine 3D relief',
    config: {
      shape: 'almond',
      length: 'long',
      colorId: 'chrome-silver',
      customColor: '#C8C5BF',
      finish: 'chrome',
      details: ['3d-details'],
    },
  },
  {
    id: 'milky-minimal',
    name: 'Porcelain Silk',
    moodNote: 'Clean oval milky white with whisper-thin French tip',
    config: {
      shape: 'oval',
      length: 'short',
      colorId: 'milky-white',
      customColor: '#F3EFE9',
      finish: 'glossy',
      details: ['minimal-french'],
    },
  },
  {
    id: 'espresso-french',
    name: 'Espresso Micro-French',
    moodNote: 'Tailored square nude traced in dark cacao linework',
    config: {
      shape: 'square',
      length: 'medium',
      colorId: 'nude',
      customColor: '#DFC9B8',
      finish: 'matte',
      details: ['minimal-french', 'chrome-lines'],
    },
  },
  {
    id: 'obsidian-cateye',
    name: 'Nocturne Magnetite',
    moodNote: 'Architectural coffin silhouette in magnetic black silk',
    config: {
      shape: 'coffin',
      length: 'long',
      colorId: 'black',
      customColor: '#1E1A19',
      finish: 'cat-eye',
      details: [],
    },
  },
  {
    id: 'opal-prism',
    name: 'Opal Prism',
    moodNote: 'Holographic silver sheen that shifts under studio light',
    config: {
      shape: 'almond',
      length: 'medium',
      colorId: 'chrome-silver',
      customColor: '#C8C5BF',
      finish: 'holographic-chrome',
      details: ['chrome-lines'],
    },
  },
  {
    id: 'cacao-glitter',
    name: 'Toasted Cacao Sparkle',
    moodNote: 'Warm roasted chocolate dusted with fine crystal shimmer',
    config: {
      shape: 'coffin',
      length: 'medium',
      colorId: 'chocolate',
      customColor: '#3D2A26',
      finish: 'glitter',
      details: ['small-crystals'],
    },
  },
];

const SEGMENT_COUNT = ROULETTE_LOOKS.length;
const SEGMENT_ANGLE = 360 / SEGMENT_COUNT;

export function NailRouletteModal({
  isOpen,
  onClose,
  skinTone,
  onApplyLook,
}: NailRouletteModalProps) {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const spinTimeoutRef = useRef<number | null>(null);
  const tickTimeoutsRef = useRef<number[]>([]);
  const rotationRef = useRef(0);
  const lastIndexRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (spinTimeoutRef.current !== null) {
      window.clearTimeout(spinTimeoutRef.current);
      spinTimeoutRef.current = null;
    }
    tickTimeoutsRef.current.forEach((id) => window.clearTimeout(id));
    tickTimeoutsRef.current = [];
  }, []);

  const spinWheel = useCallback(() => {
    clearTimers();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let nextIndex = Math.floor(Math.random() * SEGMENT_COUNT);
    if (nextIndex === lastIndexRef.current && SEGMENT_COUNT > 1) {
      nextIndex = (nextIndex + 1 + Math.floor(Math.random() * (SEGMENT_COUNT - 1))) % SEGMENT_COUNT;
    }
    lastIndexRef.current = nextIndex;

    const targetMod = (360 - ((nextIndex * SEGMENT_ANGLE) % 360)) % 360;
    const currentMod = ((rotationRef.current % 360) + 360) % 360;
    const delta = (targetMod - currentMod + 360) % 360;
    const fullSpins = prefersReducedMotion ? 1 : 5;
    const nextRotation = rotationRef.current + fullSpins * 360 + delta;

    rotationRef.current = nextRotation;
    setIsSpinning(true);
    setSelectedIndex(null);
    setRotationDeg(nextRotation);
    playCrystalClick();

    if (!prefersReducedMotion) {
      const tickOffsets = [320, 680, 1120, 1650, 2280, 3000, 3650];
      tickTimeoutsRef.current = tickOffsets.map((ms) =>
        window.setTimeout(() => playCrystalClick(), ms)
      );
    }

    spinTimeoutRef.current = window.setTimeout(
      () => {
        setIsSpinning(false);
        setSelectedIndex(nextIndex);
        playCrystalClick();
      },
      prefersReducedMotion ? 220 : 4150
    );
  }, [clearTimers]);

  useEffect(() => {
    if (!isOpen) {
      clearTimers();
      setIsSpinning(false);
      return;
    }

    const startId = window.setTimeout(() => {
      spinWheel();
    }, 90);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(startId);
      clearTimers();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, spinWheel, clearTimers, onClose]);

  if (!isOpen) return null;

  const winningLook =
    selectedIndex !== null ? ROULETTE_LOOKS[selectedIndex] : null;

  const shapeLabel = winningLook
    ? SHAPE_OPTIONS.find((s) => s.id === winningLook.config.shape)?.label ??
      winningLook.config.shape
    : '';
  const lengthLabel = winningLook
    ? LENGTH_OPTIONS.find((l) => l.id === winningLook.config.length)?.label ??
      winningLook.config.length
    : '';
  const finishLabel = winningLook
    ? FINISH_OPTIONS.find((f) => f.id === winningLook.config.finish)?.label ??
      winningLook.config.finish
    : '';
  const colorLabel = winningLook ? resolveColorLabel(winningLook.config) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231916]/75 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="NAILÉ Nail Roulette"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto border border-oak surface-linen p-6 text-[#332522] shadow-2xl sm:p-10"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Nail Roulette"
          className="absolute top-4 right-4 inline-flex h-10 w-10 items-center justify-center border border-oak bg-[#FAF6F0] text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="border-b border-oak pb-5 pr-12">
          <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/60">
            Atelier Chance · Random Look Discovery
          </p>
          <h2 className="mt-1.5 font-editorial text-3xl text-[#332522] sm:text-4xl">
            NAILÉ Nail Roulette
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#332522]/75">
            Spin the wheel of curated silhouettes to discover a spontaneous nail look tailored for you.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left: Circular Spinning Nail Roulette Wheel */}
          <div className="flex flex-col items-center lg:col-span-7">
            <div className="relative flex h-[310px] w-[310px] items-center justify-center sm:h-[360px] sm:w-[360px]">
              {/* Top Pointer Needle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2"
              >
                <div className="h-0 w-0 border-x-[11px] border-t-[18px] border-x-transparent border-t-[#332522] drop-shadow-sm" />
              </div>

              {/* Rotating Wheel Disc */}
              <div
                className="relative h-full w-full rounded-full border-2 border-[#B7A184] surface-travertine shadow-[inset_0_0_24px_rgba(51,37,34,0.08),0_18px_40px_rgba(51,37,34,0.14)]"
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transition: 'transform 4.1s cubic-bezier(0.12, 0.88, 0.22, 1)',
                  willChange: 'transform',
                }}
              >
                {/* Radial Hairline Spokes */}
                {ROULETTE_LOOKS.map((item, idx) => (
                  <div
                    key={`spoke-${item.id}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-1/2 h-1/2 w-px origin-bottom bg-[#332522]/10"
                    style={{
                      transform: `translateX(-50%) rotate(${idx * SEGMENT_ANGLE + SEGMENT_ANGLE / 2}deg)`,
                    }}
                  />
                ))}

                {/* 8 Sculpted Nail Spokes */}
                {ROULETTE_LOOKS.map((item, idx) => {
                  const isWinner = !isSpinning && selectedIndex === idx;
                  return (
                    <div
                      key={item.id}
                      className="pointer-events-none absolute inset-0 flex justify-center"
                      style={{ transform: `rotate(${idx * SEGMENT_ANGLE}deg)` }}
                    >
                      <div
                        className={`mt-3.5 flex flex-col items-center transition-transform duration-300 sm:mt-4 ${
                          isWinner ? 'scale-115' : 'opacity-90'
                        }`}
                      >
                        <div
                          className={`w-10 rounded-full p-1 sm:w-12 ${
                            isWinner
                              ? 'bg-[#332522]/10 ring-1 ring-[#332522]/40'
                              : ''
                          }`}
                        >
                          <SingleNailSvg
                            config={item.config}
                            className="h-auto w-full drop-shadow-[0_4px_6px_rgba(51,37,34,0.18)]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Inner Oak Medallion */}
                <div className="pointer-events-none absolute inset-0 m-auto flex h-24 w-24 items-center justify-center rounded-full border border-oak surface-oak shadow-md sm:h-28 sm:w-28">
                  <div className="flex flex-col items-center text-center">
                    <span className="font-editorial text-lg tracking-[0.18em] text-[#332522] sm:text-xl">
                      NAILÉ
                    </span>
                    <span className="mt-0.5 text-[9px] tracking-[0.18em] uppercase text-[#332522]/65">
                      {isSpinning ? 'Spinning' : 'Atelier'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={spinWheel}
              disabled={isSpinning}
              className="mt-6 inline-flex items-center gap-2.5 border border-[#332522] bg-[#FAF6F0] px-6 py-3 text-xs tracking-[0.16em] uppercase text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] disabled:opacity-55 cursor-pointer"
            >
              <Disc3 className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`} />
              <span>{isSpinning ? 'Selecting your look…' : 'Spin again'}</span>
            </button>
          </div>

          {/* Right: Winning Nail Reveal Panel */}
          <div className="lg:col-span-5">
            {winningLook ? (
              <div className="border border-oak surface-travertine p-6 transition-opacity duration-300">
                <p className="text-[11px] tracking-[0.18em] uppercase text-[#332522]/65">
                  Selected For You
                </p>
                <h3 className="mt-2 font-editorial text-3xl text-[#332522]">
                  {winningLook.name}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#332522]/75">
                  {winningLook.moodNote}
                </p>

                <div className="my-5 flex items-center gap-5 border-y border-oak py-5">
                  <div className="flex h-28 w-24 shrink-0 items-center justify-center border border-oak surface-linen p-2.5">
                    <SingleNailSvg
                      config={winningLook.config}
                      className="h-full w-auto drop-shadow-[0_10px_14px_rgba(51,37,34,0.16)]"
                    />
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <p>
                      <span className="text-[#332522]/60">Shape:</span>{' '}
                      <strong className="font-medium text-[#332522]">{shapeLabel}</strong>
                    </p>
                    <p>
                      <span className="text-[#332522]/60">Length:</span>{' '}
                      <strong className="font-medium text-[#332522]">{lengthLabel}</strong>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <span className="text-[#332522]/60">Color:</span>
                      <span
                        className="inline-block h-2.5 w-2.5 border border-[#332522]/25"
                        style={{
                          backgroundColor: resolveColorHex(winningLook.config, skinTone),
                        }}
                        aria-hidden="true"
                      />
                      <strong className="font-medium text-[#332522]">{colorLabel}</strong>
                    </p>
                    <p>
                      <span className="text-[#332522]/60">Finish:</span>{' '}
                      <strong className="font-medium text-[#332522]">{finishLabel}</strong>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playCrystalClick();
                    onApplyLook(winningLook.config, winningLook.name);
                    onClose();
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 bg-[#332522] px-6 py-3.5 text-xs tracking-[0.16em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#DFCEB8]" />
                  <span>Try on 3D Hand</span>
                </button>
              </div>
            ) : (
              <div className="flex min-h-[280px] flex-col items-center justify-center border border-oak surface-travertine p-8 text-center">
                <Disc3 className="h-7 w-7 animate-spin text-[#B7A184]" />
                <p className="mt-4 font-editorial text-2xl text-[#332522]">
                  Spinning the wheel…
                </p>
                <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#332522]/70">
                  Wait a moment as the atelier roulette lands on a surprise nail silhouette for you.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
