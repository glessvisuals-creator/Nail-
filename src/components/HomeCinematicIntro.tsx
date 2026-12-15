import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { AmbianceMode, NailDesignConfig, SkinToneId } from '../types/naile';
import { createUniformHand } from '../data/naileData';
import { HandStage3D } from './HandStage3D';
import { playCrystalClick } from '../utils/crystalSound';

interface HomeCinematicIntroProps {
  onCreateLook: () => void;
}

const CINEMATIC_CHAPTERS: {
  num: string;
  title: string;
  caption: string;
  ambiance: AmbianceMode;
  skinTone: SkinToneId;
  config: NailDesignConfig;
}[] = [
  {
    num: '01',
    title: 'Porcelain French',
    caption: 'Oval · Milky White · Glossy · Wedding Daylight',
    ambiance: 'wedding',
    skinTone: 'light',
    config: {
      shape: 'oval',
      length: 'medium',
      colorId: 'milky-white',
      customColor: '#F3EFE9',
      finish: 'glossy',
      details: ['minimal-french'],
    },
  },
  {
    num: '02',
    title: 'Rosewater Glitter',
    caption: 'Almond · Soft Pink · Crystalline Glitter · Evening Candlelight',
    ambiance: 'evening',
    skinTone: 'olive',
    config: {
      shape: 'almond',
      length: 'medium',
      colorId: 'soft-pink',
      customColor: '#D8B7B4',
      finish: 'glitter',
      details: ['small-crystals'],
    },
  },
  {
    num: '03',
    title: 'Prismatic Pewter',
    caption: 'Coffin · Chrome Silver · Holographic Chrome · Office Light',
    ambiance: 'office',
    skinTone: 'brown',
    config: {
      shape: 'coffin',
      length: 'long',
      colorId: 'chrome-silver',
      customColor: '#C8C5BF',
      finish: 'holographic-chrome',
      details: [],
    },
  },
  {
    num: '04',
    title: 'Bordeaux Liquid',
    caption: 'Stiletto · Burgundy · Liquid Surface · Golden Sun',
    ambiance: 'beach',
    skinTone: 'ebony',
    config: {
      shape: 'stiletto',
      length: 'long',
      colorId: 'burgundy',
      customColor: '#5E2429',
      finish: 'liquid',
      details: ['chrome-lines'],
    },
  },
];

export function HomeCinematicIntro({ onCreateLook }: HomeCinematicIntroProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [manualChapter, setManualChapter] = useState<number | null>(null);

  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const raw = -rect.top / totalScrollable;
      const clamped = Math.max(0, Math.min(1, raw));
      setScrollProgress(clamped);
      if (raw > 0.02 && raw < 0.98) {
        setManualChapter(null);
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const scrollChapterIndex = Math.min(
    CINEMATIC_CHAPTERS.length - 1,
    Math.floor(scrollProgress * CINEMATIC_CHAPTERS.length * 0.999)
  );
  const activeIndex = manualChapter !== null ? manualChapter : scrollChapterIndex;
  const activeChapter = CINEMATIC_CHAPTERS[activeIndex];

  const perNailConfigs = useMemo(
    () => createUniformHand(activeChapter.config),
    [activeChapter]
  );

  return (
    <section
      ref={sectionRef}
      aria-label="Interactive 3D Nail Couture Showcase"
      className="relative h-[220vh] bg-[#231D1B] text-[#F5F0E9]"
    >
      <div className="sticky top-16 h-[calc(100vh-4rem)] w-full overflow-hidden">
        {/* Full-bleed 3D Close-Up Hand */}
        <HandStage3D
          perNailConfigs={perNailConfigs}
          selectedFinger="all"
          ambiance={activeChapter.ambiance}
          skinTone={activeChapter.skinTone}
          cinematicCloseup
          scrollProgress={scrollProgress}
          className="h-full w-full"
        />

        {/* Subtle Dark Gradient Scrim for Legible Editorial Type */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1614]/88 via-transparent to-[#1C1614]/55 lg:bg-gradient-to-r lg:from-[#1C1614]/82 lg:via-[#1C1614]/25 lg:to-transparent"
        />

        {/* Editorial Headline, Scroll Look Indicator & CTA */}
        <div className="pointer-events-none absolute inset-0 mx-auto flex max-w-[1320px] flex-col justify-between px-6 py-8 sm:px-10 lg:py-14">
          <div className="max-w-md pt-2 lg:pt-6">
            <p className="text-[11px] tracking-[0.24em] uppercase text-[#D8C8B8]">
              NAILÉ · Couture in Motion
            </p>
            <h2 className="mt-3 font-editorial text-4xl font-normal leading-[1.06] tracking-tight text-[#F5F0E9] sm:text-5xl lg:text-6xl">
              Sculpted light, shaped by hand.
            </h2>
            <p className="mt-4 hidden max-w-sm text-sm leading-relaxed text-[#E7DCD0]/85 sm:block">
              Scroll to watch couture finishes dissolve from porcelain silk to liquid chrome and crystalline sparkle.
            </p>
          </div>

          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            {/* Active Scroll Look Tag & Dots */}
            <div className="pointer-events-auto space-y-3">
              <div className="flex items-center gap-2">
                {CINEMATIC_CHAPTERS.map((chap, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={chap.num}
                      type="button"
                      onClick={() => {
                        playCrystalClick();
                        setManualChapter(idx);
                      }}
                      className={`px-2.5 py-1 text-[11px] tabular-nums tracking-[0.14em] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F5F0E9] text-[#332522]'
                          : 'border border-[#F5F0E9]/25 bg-[#231D1B]/75 text-[#D8C8B8] hover:border-[#F5F0E9]/60'
                      }`}
                    >
                      {chap.num}
                    </button>
                  );
                })}
              </div>

              <div>
                <p className="font-editorial text-2xl text-[#F5F0E9] sm:text-3xl transition-opacity duration-300">
                  {activeChapter.title}
                </p>
                <p className="mt-1 text-xs tracking-wide text-[#D8C8B8]">
                  {activeChapter.caption}
                </p>
              </div>
            </div>

            {/* Primary CTA & Scroll Cue */}
            <div className="pointer-events-auto flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => {
                  playCrystalClick();
                  onCreateLook();
                }}
                className="group inline-flex items-center gap-3 bg-[#F5F0E9] px-7 py-3.5 text-xs font-medium tracking-[0.18em] uppercase text-[#332522] transition-colors hover:bg-[#EFE7DC] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Create your look</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              <span className="hidden md:inline-flex items-center gap-1.5 text-[11px] tracking-[0.16em] uppercase text-[#D8C8B8]/80">
                <ArrowDown className="h-3 w-3" />
                <span>Scroll</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
