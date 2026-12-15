import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Disc3 } from 'lucide-react';
import {
  AmbianceMode,
  GalleryLook,
  NailDesignConfig,
  PageRoute,
  PerNailConfigs,
  SkinToneId,
} from '../types/naile';
import {
  CAMPAIGN_IMAGES,
  COLOR_OPTIONS,
  FINISH_OPTIONS,
  GALLERY_LOOKS,
  SHAPE_OPTIONS,
  resolveColorHex,
} from '../data/naileData';
import { EditorialImage } from './EditorialImage';
import { HandStage3D } from './HandStage3D';
import { SingleNailSvg } from './NailPreviewStudio';
import { NailRouletteModal } from './NailRouletteModal';
import { playCrystalClick } from '../utils/crystalSound';

interface HomePageProps {
  onNavigate: (page: PageRoute) => void;
  onInspectLook: (look: GalleryLook) => void;
  perNailConfigs: PerNailConfigs;
  onUpdateConfig: (next: NailDesignConfig) => void;
  ambiance: AmbianceMode;
  onChangeAmbiance: (mode: AmbianceMode) => void;
  skinTone: SkinToneId;
  onChangeSkinTone: (tone: SkinToneId) => void;
  heroVideoUrl: string | null;
}

export function HomePage({
  onNavigate,
  onInspectLook,
  perNailConfigs,
  onUpdateConfig,
  ambiance,
  onChangeAmbiance,
  skinTone,
  onChangeSkinTone,
  heroVideoUrl,
}: HomePageProps) {
  const config = perNailConfigs.middle;
  const featuredLooks = GALLERY_LOOKS.slice(0, 6);
  const [rouletteOpen, setRouletteOpen] = useState(false);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const videoLayerRef = useRef<HTMLDivElement | null>(null);
  const headlineLayerRef = useRef<HTMLDivElement | null>(null);

  // Smooth scroll-linked parallax between background video and overlapping serif headline
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      const section = heroSectionRef.current;
      const videoLayer = videoLayerRef.current;
      const headlineLayer = headlineLayerRef.current;
      if (!section || !videoLayer || !headlineLayer) return;

      const rect = section.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;

      const scrolled = Math.max(0, -rect.top);
      const clamped = Math.min(scrolled, rect.height);

      const bgOffset = clamped * 0.22;
      const textOffset = clamped * -0.14;

      videoLayer.style.transform = `translate3d(0, ${bgOffset.toFixed(2)}px, 0) scale(1.06)`;
      headlineLayer.style.transform = `translate3d(0, ${textOffset.toFixed(2)}px, 0)`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div>
      {/* A. FULL-SCREEN LOOPING VIDEO HERO WITH PARALLAX HEADLINE */}
      <section
        ref={heroSectionRef}
        className="relative flex min-h-[calc(100vh-4rem)] w-full items-end overflow-hidden bg-[#211815] text-[#F5F0E9]"
      >
        {/* Background Video or Soft Cinematic Hands Placeholder */}
        <div
          ref={videoLayerRef}
          className="pointer-events-none absolute inset-0 origin-center will-change-transform"
          style={{ transform: 'translate3d(0, 0, 0) scale(1.06)' }}
          aria-hidden="true"
        >
          {heroVideoUrl ? (
            <video
              key={heroVideoUrl}
              src={heroVideoUrl}
              autoPlay
              muted
              loop
              playsInline
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="relative h-full w-full overflow-hidden bg-[#2A1E1A]">
              {/* Primary moving editorial hands study */}
              <img
                src={CAMPAIGN_IMAGES.heroHands}
                alt=""
                className="h-full w-full object-cover object-center animate-cinematic-drift opacity-90"
              />
              {/* Ambient warm studio light drift simulating slow hand motion */}
              <div
                className="absolute inset-0 animate-cinematic-light"
                style={{
                  background:
                    'radial-gradient(circle at 68% 36%, rgba(240, 219, 192, 0.34), rgba(183, 149, 114, 0.1) 42%, transparent 70%)',
                }}
              />
            </div>
          )}
        </div>

        {/* Gentle Dark-to-Transparent Gradient Scrim for Typography Contrast */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(24, 17, 15, 0.24) 0%, rgba(24, 17, 15, 0.14) 38%, rgba(24, 17, 15, 0.72) 78%, rgba(20, 14, 12, 0.88) 100%)',
          }}
          aria-hidden="true"
        />

        {/* Overlapping Giant Serif Headline + Two CTAs */}
        <div className="relative z-10 mx-auto w-full max-w-[1320px] px-6 pb-14 pt-28 sm:px-10 sm:pb-20 lg:pb-24">
          <div
            ref={headlineLayerRef}
            className="max-w-4xl will-change-transform"
          >
            <p className="text-xs tracking-[0.24em] uppercase text-[#E4D3BC]">
              Contemporary Nail Couture · Paris · Milan · Tokyo
            </p>

            <h1 className="mt-5 font-editorial text-5xl font-normal leading-[0.95] tracking-tight text-[#F7F2EB] sm:text-7xl lg:text-[6.25rem]">
              Beauty, shaped by you.
            </h1>

            <p className="mt-6 max-w-lg text-sm leading-relaxed text-[#EFE6DA]/90 sm:text-base">
              An expression of individuality, crafted down to the finest detail—sculptural silhouettes, mineral pigments, and quiet luxury in motion.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4 sm:gap-5">
              <button
                type="button"
                onClick={() => {
                  playCrystalClick();
                  onNavigate('signature');
                }}
                className="group inline-flex items-center gap-3 bg-[#F5F0E9] px-7 py-3.5 text-xs tracking-[0.18em] uppercase text-[#332522] transition-colors hover:bg-[#DFCEB8] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F0E9]"
              >
                <span>Create your signature</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playCrystalClick();
                  onNavigate('gallery');
                }}
                className="inline-flex items-center gap-2 border border-[#DFCEB8]/55 bg-[#241916]/35 px-7 py-3.5 text-xs tracking-[0.18em] uppercase text-[#F5F0E9] transition-colors hover:border-[#F5F0E9] hover:bg-[#F5F0E9]/10 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F5F0E9]"
              >
                <span>Explore the collection</span>
              </button>
            </div>
          </div>

          {/* Subtle Light Oak Architectural Hairline Strip */}
          <div className="mt-12 grid grid-cols-1 gap-4 border-t border-[#DFCEB8]/25 pt-5 text-xs text-[#E4D5C1]/85 sm:grid-cols-3 sm:gap-8">
            <div>
              <span className="font-medium text-[#F7F2EB]">Sculptural Form</span>
              <span className="ml-2 text-[#E4D5C1]/75">Tailored architectural proportion</span>
            </div>
            <div>
              <span className="font-medium text-[#F7F2EB]">Pure Pigments</span>
              <span className="ml-2 text-[#E4D5C1]/75">Mineral nudes &amp; liquid chrome</span>
            </div>
            <div>
              <span className="font-medium text-[#F7F2EB]">Three Ateliers</span>
              <span className="ml-2 text-[#E4D5C1]/75">Paris · Milan · Tokyo by appointment</span>
            </div>
          </div>
        </div>
      </section>

      {/* B. THE NAILÉ PHILOSOPHY — Subtle Travertine & Linen Materiality */}
      <section className="border-y border-oak surface-travertine">
        <div className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
            {/* Asymmetric Image Pair */}
            <div className="lg:col-span-7">
              <div className="grid grid-cols-12 items-end gap-4 sm:gap-6">
                <div className="col-span-8 border border-oak p-1.5 surface-oak">
                  <EditorialImage
                    src={CAMPAIGN_IMAGES.atelierStill}
                    alt="Minimalist NAILÉ architectural atelier with travertine stone plinths and sheer linen drapery"
                    aspectClassName="aspect-[4/3]"
                    fallbackTitle="NAILÉ Atelier Architecture"
                  />
                </div>
                <div className="col-span-4 pb-4 sm:pb-8">
                  <div className="border border-oak surface-linen p-4 sm:p-5">
                    <p className="font-editorial text-xl italic leading-snug text-[#332522] sm:text-2xl">
                      “A hand in motion is sculpture.”
                    </p>
                    <p className="mt-3 text-[11px] tracking-[0.14em] uppercase text-[#332522]/60">
                      Maison Creed
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Philosophy Copy */}
            <div className="lg:col-span-5">
              <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
                The NAILÉ Philosophy
              </p>
              <h2 className="mt-4 font-editorial text-3xl font-normal leading-tight text-[#332522] sm:text-4xl lg:text-5xl">
                Where contemporary art meets intimate gesture.
              </h2>
              <p className="mt-6 text-sm leading-relaxed text-[#332522]/80 sm:text-base">
                NAILÉ was founded on a quiet conviction: nails are neither an afterthought nor fleeting decoration. Treated with the discipline of architecture and the sensibility of couture, every curve, translucency, and edge becomes a personal signature.
              </p>
              <p className="mt-4 text-sm leading-relaxed text-[#332522]/75 sm:text-base">
                Inside sunlit travertine rooms, our artisans blend botanical care with custom-mixed pigments—prioritizing natural nail integrity alongside enduring sculptural form.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="mt-8 inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#332522] underline underline-offset-4 decoration-[#B7A184] transition-colors hover:decoration-[#332522] cursor-pointer py-1"
              >
                <span>Read the Maison Monograph</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* C. THE ART OF NAILS — Varied Editorial Compositions */}
      <section className="surface-linen">
        <div className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28">
          <div className="flex flex-col justify-between gap-6 border-b border-oak pb-8 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
                Curated Archive
              </p>
              <h2 className="mt-3 font-editorial text-3xl font-normal text-[#332522] sm:text-4xl lg:text-5xl">
                The Art of Nails
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#332522] underline underline-offset-4 decoration-[#B7A184] transition-colors hover:decoration-[#332522] whitespace-nowrap shrink-0 cursor-pointer py-1"
            >
              <span>View All Categories</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Asymmetric Editorial Composition Grid */}
          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* 1. Minimal Elegance (Tall Feature) */}
            <article className="md:col-span-5 group">
              <button
                type="button"
                onClick={() => onInspectLook(featuredLooks[0])}
                className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#332522]"
              >
                <EditorialImage
                  src={featuredLooks[0].imageUrl!}
                  alt={featuredLooks[0].imageAlt}
                  aspectClassName="aspect-[3/4]"
                  className="transition-transform duration-500 group-hover:scale-[1.02]"
                />
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#332522]/60">
                      {featuredLooks[0].category} · {featuredLooks[0].plateNumber}
                    </p>
                    <h3 className="mt-1 font-editorial text-2xl text-[#332522]">
                      {featuredLooks[0].title}
                    </h3>
                  </div>
                  <span className="text-xs tracking-[0.12em] uppercase text-[#332522]/70 group-hover:text-[#332522] whitespace-nowrap">
                    Inspect
                  </span>
                </div>
              </button>
            </article>

            {/* 2. Sculptural Chrome + 3. Modern French Stacked Offset */}
            <div className="md:col-span-7 flex flex-col gap-10">
              <article className="group">
                <button
                  type="button"
                  onClick={() => onInspectLook(featuredLooks[2])}
                  className="grid w-full grid-cols-1 items-center gap-6 text-left sm:grid-cols-12 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#332522]"
                >
                  <div className="sm:col-span-7">
                    <EditorialImage
                      src={featuredLooks[2].imageUrl!}
                      alt={featuredLooks[2].imageAlt}
                      aspectClassName="aspect-[4/3]"
                      className="transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <p className="text-xs text-[#332522]/60">
                      {featuredLooks[2].category} · {featuredLooks[2].plateNumber}
                    </p>
                    <h3 className="mt-2 font-editorial text-2xl text-[#332522]">
                      {featuredLooks[2].title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#332522]/75">
                      {featuredLooks[2].description}
                    </p>
                  </div>
                </button>
              </article>

              <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
                {/* Sculptural Chrome */}
                <article className="group">
                  <button
                    type="button"
                    onClick={() => onInspectLook(featuredLooks[1])}
                    className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#332522]"
                  >
                    <EditorialImage
                      src={featuredLooks[1].imageUrl!}
                      alt={featuredLooks[1].imageAlt}
                      aspectClassName="aspect-[3/4]"
                      className="transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                    <p className="mt-3 text-xs text-[#332522]/60">
                      {featuredLooks[1].category}
                    </p>
                    <h3 className="mt-1 font-editorial text-xl text-[#332522]">
                      {featuredLooks[1].title}
                    </h3>
                  </button>
                </article>

                {/* Soft Romantic & Artistic Details Studio Plates */}
                <div className="flex flex-col justify-between gap-6">
                  {[featuredLooks[4], featuredLooks[5]].map((plate) => (
                    <article
                      key={plate.id}
                      className="group border border-oak surface-travertine p-5 transition-colors hover:border-[#332522]/40"
                    >
                      <button
                        type="button"
                        onClick={() => onInspectLook(plate)}
                        className="flex w-full items-center gap-5 text-left cursor-pointer"
                      >
                        <div className="w-16 shrink-0 border border-oak surface-linen p-2">
                          <SingleNailSvg config={plate.presetConfig} className="w-full h-auto" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-[#332522]/60">
                            {plate.category}
                          </p>
                          <h3 className="mt-1 font-editorial text-xl text-[#332522]">
                            {plate.title}
                          </h3>
                          <p className="mt-1 text-xs text-[#332522]/70 line-clamp-2">
                            {plate.subtitle}
                          </p>
                        </div>
                      </button>
                    </article>
                  ))}

                  {/* Avant-Garde Feature Strip */}
                  <article className="group border border-[#332522]/15 bg-[#332522] p-5 text-[#F5F0E9]">
                    <button
                      type="button"
                      onClick={() => onInspectLook(featuredLooks[3])}
                      className="flex w-full items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <div>
                        <p className="text-xs text-[#D8C8B8]">
                          {featuredLooks[3].category} · {featuredLooks[3].plateNumber}
                        </p>
                        <h3 className="mt-1 font-editorial text-xl text-[#F5F0E9]">
                          {featuredLooks[3].title}
                        </h3>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#D8C8B8] transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  </article>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* D. TRY IT YOURSELF — Interactive 3D Hand Preview */}
      <section className="border-y border-oak surface-travertine">
        <div className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
                Interactive 3D Atelier
              </p>
              <h2 className="mt-4 font-editorial text-3xl font-normal text-[#332522] sm:text-4xl lg:text-5xl">
                Try it yourself
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-[#332522]/80 sm:text-base">
                Before stepping into the salon, compose your nail architecture digitally. Preview silhouettes, calibrated pigments, light-reactive finishes, and bespoke accents with instant precision.
              </p>

              {/* Quick Live Preview Controls right on Homepage */}
              <div className="mt-8 space-y-5 border-t border-oak pt-6">
                <div>
                  <span className="text-xs tracking-[0.12em] uppercase text-[#332522]/65">
                    Try Shape
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {SHAPE_OPTIONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          playCrystalClick();
                          onUpdateConfig({ ...config, shape: s.id });
                        }}
                        className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          config.shape === s.id
                            ? 'bg-[#332522] text-[#F5F0E9]'
                            : 'border border-oak surface-linen text-[#332522] hover:border-[#332522]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs tracking-[0.12em] uppercase text-[#332522]/65">
                    Try Shade &amp; Finish
                  </span>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                    {COLOR_OPTIONS.slice(0, 5).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          playCrystalClick();
                          onUpdateConfig({ ...config, colorId: c.id });
                        }}
                        aria-label={`Select ${c.label}`}
                        className={`h-7 w-7 border transition-transform cursor-pointer ${
                          config.colorId === c.id
                            ? 'scale-110 border-[#332522] ring-2 ring-[#332522]/25'
                            : 'border-[#332522]/25 hover:scale-105'
                        }`}
                        style={{
                          backgroundColor:
                            c.id === 'nude'
                              ? resolveColorHex({ ...config, colorId: 'nude' }, skinTone)
                              : c.hex,
                        }}
                      />
                    ))}
                    <span className="mx-1 h-4 w-px bg-[#332522]/15" aria-hidden="true" />
                    {FINISH_OPTIONS.slice(0, 3).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          playCrystalClick();
                          onUpdateConfig({ ...config, finish: f.id });
                        }}
                        className={`px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          config.finish === f.id
                            ? 'surface-oak text-[#332522] font-medium border border-oak'
                            : 'border border-oak surface-linen text-[#332522]/80 hover:border-[#332522]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    playCrystalClick();
                    onNavigate('signature');
                  }}
                  className="group inline-flex items-center gap-3 bg-[#332522] px-6 py-3.5 text-xs tracking-[0.16em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Full Signature Studio</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playCrystalClick();
                    setRouletteOpen(true);
                  }}
                  className="inline-flex items-center gap-2.5 border border-[#332522] surface-linen px-5 py-3.5 text-xs tracking-[0.16em] uppercase text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Disc3 className="h-3.5 w-3.5 text-[#B7A184]" />
                  <span>Nail Roulette</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="border border-oak surface-oak p-2 sm:p-3">
                <HandStage3D
                  perNailConfigs={perNailConfigs}
                  selectedFinger="all"
                  ambiance={ambiance}
                  onChangeAmbiance={onChangeAmbiance}
                  skinTone={skinTone}
                  onChangeSkinTone={onChangeSkinTone}
                  compact
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* E. CAMPAIGN EDITORIAL */}
      <section className="surface-linen">
        <div className="mx-auto max-w-[1320px] px-6 py-20 sm:px-10 lg:py-28">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
                Campaign Monograph · Rue Saint-Honoré
              </p>
              <h2 className="mt-3 font-editorial text-3xl font-normal text-[#332522] sm:text-4xl">
                Autumn Silhouettes in Bordeaux &amp; Cashmere
              </h2>
            </div>
            <span className="text-xs text-[#332522]/65">
              Photographed in Paris · Look 04
            </span>
          </div>

          <EditorialImage
            src={CAMPAIGN_IMAGES.editorialWide}
            alt="High-fashion beauty campaign portrait in camel wool coat featuring glossy burgundy-chocolate stiletto nails"
            aspectClassName="aspect-[16/9]"
            fallbackTitle="NAILÉ Autumn Campaign"
          />

          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-oak pt-6 sm:grid-cols-3 text-sm text-[#332522]/80">
            <p className="sm:col-span-2 leading-relaxed">
              Set against limestone facades and late afternoon autumn light, the Bordeaux Nocturne silhouette pairs deep wine lacquer with natural cashmere warmth—proving bold form remains effortlessly understated.
            </p>
            <div className="flex items-start sm:justify-end">
              <button
                type="button"
                onClick={() => onInspectLook(featuredLooks[3])}
                className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#332522] underline underline-offset-4 decoration-[#B7A184] transition-colors hover:decoration-[#332522] cursor-pointer"
              >
                <span>Explore Look Specification</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* F. FINAL CLOSING STATEMENT */}
      <section className="bg-[#332522] text-[#F5F0E9]">
        <div className="mx-auto flex max-w-[1320px] flex-col items-center px-6 py-20 text-center sm:px-10 lg:py-28">
          <p className="text-xs tracking-[0.22em] uppercase text-[#D8C8B8]">
            Private Appointments
          </p>
          <h2 className="mt-5 max-w-2xl font-editorial text-4xl font-normal leading-tight text-[#F5F0E9] sm:text-5xl">
            Crafted for presence. Designed for permanence.
          </h2>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#D8C8B8]">
            Reserve a one-on-one session at our Paris, Milan, or Tokyo ateliers, or submit your saved Signature study for bespoke artist preparation.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="mt-9 inline-flex items-center gap-3 border border-[#F5F0E9]/40 bg-transparent px-8 py-3.5 text-xs tracking-[0.18em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#F5F0E9] hover:text-[#332522] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Request an Appointment</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      <NailRouletteModal
        isOpen={rouletteOpen}
        onClose={() => setRouletteOpen(false)}
        skinTone={skinTone}
        onApplyLook={(nextConfig) => {
          onUpdateConfig(nextConfig);
        }}
      />
    </div>
  );
}
