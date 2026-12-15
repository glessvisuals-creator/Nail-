import { PointerEvent, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { GalleryLook } from '../types/naile';
import { GALLERY_LOOKS } from '../data/naileData';
import { EditorialImage } from './EditorialImage';
import { SingleNailSvg } from './NailPreviewStudio';

interface GalleryPageProps {
  initialLook: GalleryLook | null;
  onClearInitialLook: () => void;
  onCustomizeLook: (look: GalleryLook) => void;
}

type GalleryFilterTab = 'All' | 'Minimal' | 'French' | 'Chrome' | 'Dark' | 'Art';

const FILTER_TABS: GalleryFilterTab[] = [
  'All',
  'Minimal',
  'French',
  'Chrome',
  'Dark',
  'Art',
];

function matchesFilterTab(look: GalleryLook, tab: GalleryFilterTab): boolean {
  switch (tab) {
    case 'All':
      return true;
    case 'Minimal':
      return look.category === 'Minimal Elegance' || look.category === 'Soft Romantic';
    case 'French':
      return (
        look.category === 'Modern French' ||
        look.presetConfig.details.includes('minimal-french')
      );
    case 'Chrome':
      return (
        look.category === 'Sculptural Chrome' ||
        look.presetConfig.finish === 'chrome' ||
        look.presetConfig.finish === 'holographic-chrome' ||
        look.presetConfig.details.includes('chrome-lines')
      );
    case 'Dark':
      return (
        look.presetConfig.colorId === 'burgundy' ||
        look.presetConfig.colorId === 'black' ||
        look.presetConfig.colorId === 'chocolate'
      );
    case 'Art':
      return (
        look.category === 'Artistic Details' ||
        look.presetConfig.details.includes('abstract-patterns') ||
        look.presetConfig.details.includes('3d-details')
      );
  }
}

interface InteractiveSpreadMediaProps {
  look: GalleryLook;
}

function InteractiveSpreadMedia({ look }: InteractiveSpreadMediaProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [imageError, setImageError] = useState(false);

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    el.style.setProperty('--mx', `${x.toFixed(1)}px`);
    el.style.setProperty('--my', `${y.toFixed(1)}px`);
  };

  const showPhoto = Boolean(look.imageUrl) && !imageError;

  return (
    <div
      ref={frameRef}
      onPointerMove={handlePointerMove}
      className="relative aspect-[4/5] w-full overflow-hidden bg-[#EAE0D2]"
    >
      {showPhoto ? (
        <img
          src={look.imageUrl}
          alt={look.imageAlt}
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="h-full w-full object-cover transition-transform duration-1000 ease-out will-change-transform group-hover:scale-[1.06]"
        />
      ) : (
        <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#F0E6D8] via-[#E6D7C4] to-[#D8C5AE] p-8">
          <div className="w-28 sm:w-36 transition-transform duration-1000 ease-out will-change-transform group-hover:scale-[1.08] drop-shadow-[0_18px_22px_rgba(51,37,34,0.14)]">
            <SingleNailSvg config={look.presetConfig} className="h-auto w-full" />
          </div>
          <span className="mt-5 text-[11px] tracking-[0.16em] uppercase text-[#332522]/60">
            {look.plateNumber} · Studio Study
          </span>
        </div>
      )}

      {/* Soft Cursor-Following Light Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(280px circle at var(--mx, 50%) var(--my, 50%), rgba(255, 246, 232, 0.32), rgba(223, 206, 184, 0.12) 45%, transparent 72%)',
          mixBlendMode: 'soft-light',
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-[#332522]/10"
      />
    </div>
  );
}

export function GalleryPage({
  initialLook,
  onClearInitialLook,
  onCustomizeLook,
}: GalleryPageProps) {
  const [selectedTab, setSelectedTab] = useState<GalleryFilterTab>('All');
  const [activeLook, setActiveLook] = useState<GalleryLook | null>(initialLook);
  const magazineStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialLook) {
      setActiveLook(initialLook);
    }
  }, [initialLook]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeLook) {
        setActiveLook(null);
        onClearInitialLook();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLook, onClearInitialLook]);

  const filteredLooks = GALLERY_LOOKS.filter((look) =>
    matchesFilterTab(look, selectedTab)
  );

  const handleSelectTab = (tab: GalleryFilterTab) => {
    setSelectedTab(tab);
    if (magazineStripRef.current) {
      magazineStripRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  const closeModal = () => {
    setActiveLook(null);
    onClearInitialLook();
  };

  const scrollMagazineStrip = (direction: 'prev' | 'next') => {
    const strip = magazineStripRef.current;
    if (!strip) return;
    const distance = Math.min(strip.clientWidth * 0.85, 640);
    strip.scrollBy({
      left: direction === 'next' ? distance : -distance,
      behavior: 'smooth',
    });
  };

  return (
    <div className="surface-linen min-h-[calc(100vh-4rem)]">
      <section className="mx-auto max-w-[1320px] px-6 py-12 sm:px-10 lg:py-16">
        {/* Header & Small Filter Tabs */}
        <div className="border-b border-oak pb-8">
          <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
            Atelier Monograph · Lookbook Issue
          </p>
          <div className="mt-3 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <h1 className="font-editorial text-4xl font-normal tracking-tight text-[#332522] sm:text-5xl lg:text-6xl">
              Nail Art Gallery
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-[#332522]/75">
              Browse curated magazine spreads horizontally. Select any spread to inspect its craft notes or customize the silhouette in Signature Studio.
            </p>
          </div>

          <div className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            {/* Small Filter Tabs */}
            <div
              role="tablist"
              aria-label="Filter magazine spreads"
              className="flex flex-wrap items-center gap-1.5"
            >
              {FILTER_TABS.map((tab) => {
                const active = selectedTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectTab(tab)}
                    className={`px-3.5 py-1.5 text-[11px] tracking-[0.14em] uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#332522] ${
                      active
                        ? 'bg-[#332522] text-[#F5F0E9]'
                        : 'border border-oak surface-travertine text-[#332522]/80 hover:border-[#332522] hover:text-[#332522]'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            {/* Spread Navigation Controls & Count */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs tabular-nums text-[#332522]/60 mr-1">
                {filteredLooks.length} {filteredLooks.length === 1 ? 'spread' : 'spreads'}
              </span>
              <button
                type="button"
                onClick={() => scrollMagazineStrip('prev')}
                aria-label="Previous magazine spread"
                className="inline-flex h-9 w-9 items-center justify-center border border-oak surface-travertine text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollMagazineStrip('next')}
                aria-label="Next magazine spread"
                className="inline-flex h-9 w-9 items-center justify-center border border-oak surface-travertine text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Magazine Spreads */}
        <div
          ref={magazineStripRef}
          aria-label="Horizontal magazine spreads"
          className="magazine-strip-scroll mt-10 flex snap-x snap-mandatory gap-6 overflow-x-auto pb-8 sm:gap-8"
        >
          {filteredLooks.map((look, index) => (
            <article
              key={look.id}
              className="group w-[88vw] max-w-[680px] shrink-0 snap-start border border-oak surface-travertine p-4 sm:w-[620px] sm:p-6"
            >
              <button
                type="button"
                onClick={() => setActiveLook(look)}
                className="grid w-full grid-cols-1 gap-6 text-left sm:grid-cols-12 sm:items-stretch cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#332522]"
              >
                {/* Photo on Left */}
                <div className="sm:col-span-6 border border-oak surface-oak p-1.5">
                  <InteractiveSpreadMedia look={look} />
                </div>

                {/* Page Number, Fully Visible Title, Short Description & Open Spread on Right */}
                <div className="flex flex-col justify-between py-1 sm:col-span-6">
                  <div>
                    <div className="flex items-center justify-between border-b border-oak pb-2.5 text-[11px] tracking-[0.16em] uppercase text-[#332522]/65 tabular-nums">
                      <span>Page {String(index + 1).padStart(2, '0')}</span>
                      <span>{look.category}</span>
                    </div>

                    <h2 className="mt-5 font-editorial text-3xl font-normal leading-[1.1] text-[#332522] sm:text-[2.15rem]">
                      {look.title}
                    </h2>

                    <p className="mt-4 text-sm leading-relaxed text-[#332522]/80">
                      {look.description}
                    </p>
                  </div>

                  <div className="mt-8 flex items-center justify-between border-t border-oak pt-4 text-xs tracking-[0.16em] uppercase text-[#332522]">
                    <span>Open spread</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                  </div>
                </div>
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Lightbox Modal */}
      {activeLook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#261B19]/75 p-4 backdrop-blur-sm sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={activeLook.title}
          onClick={closeModal}
        >
          <div
            className="relative grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-y-auto border border-oak surface-linen md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="Close look details"
              className="absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center border border-oak bg-[#F5F0E9] text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="md:col-span-6 bg-[#EAE0D2]">
              {activeLook.imageUrl ? (
                <EditorialImage
                  src={activeLook.imageUrl}
                  alt={activeLook.imageAlt}
                  aspectClassName="aspect-[3/4] md:h-full md:aspect-auto"
                  priority
                />
              ) : (
                <div className="flex h-full min-h-[340px] items-center justify-center bg-gradient-to-b from-[#EDE4D8] to-[#D8C8B8] p-10">
                  <div className="w-44 drop-shadow-[0_22px_28px_rgba(51,37,34,0.16)]">
                    <SingleNailSvg config={activeLook.presetConfig} className="w-full h-auto" />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between p-7 sm:p-10 md:col-span-6">
              <div>
                <p className="text-xs tracking-[0.16em] uppercase text-[#332522]/60">
                  {activeLook.plateNumber} · {activeLook.category}
                </p>
                <h2 className="mt-3 font-editorial text-3xl text-[#332522] sm:text-4xl">
                  {activeLook.title}
                </h2>
                <p className="mt-2 text-xs text-[#332522]/70">{activeLook.subtitle}</p>

                <p className="mt-6 text-sm leading-relaxed text-[#332522]/85">
                  {activeLook.description}
                </p>

                <div className="mt-6 border-t border-oak pt-5 space-y-3 text-xs">
                  <div>
                    <span className="uppercase tracking-[0.12em] text-[#332522]/55">
                      Craft Technique
                    </span>
                    <p className="mt-1 text-sm text-[#332522]/85">
                      {activeLook.techniqueNote}
                    </p>
                  </div>
                  <div>
                    <span className="uppercase tracking-[0.12em] text-[#332522]/55">
                      Collection Archive
                    </span>
                    <p className="mt-1 text-sm text-[#332522]/85">
                      {activeLook.season}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-oak pt-6">
                <button
                  type="button"
                  onClick={() => {
                    onCustomizeLook(activeLook);
                    closeModal();
                  }}
                  className="group inline-flex w-full items-center justify-center gap-3 bg-[#332522] px-6 py-3.5 text-xs tracking-[0.16em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] cursor-pointer"
                >
                  <span>Customize in Signature Studio</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
