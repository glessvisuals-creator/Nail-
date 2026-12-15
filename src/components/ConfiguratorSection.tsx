import { useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  CopyCheck,
  Disc3,
  Gift,
  Pipette,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AmbianceMode,
  ArtisticDetailId,
  FingerId,
  NailDesignConfig,
  PerNailConfigs,
  SavedSignatureDesign,
  SkinToneId,
} from '../types/naile';
import {
  COLOR_OPTIONS,
  DETAIL_OPTIONS,
  FINGER_META,
  FINISH_OPTIONS,
  LENGTH_OPTIONS,
  LOOK_OF_THE_MONTH,
  SHAPE_OPTIONS,
  areAllNailsIdentical,
  createUniformHand,
  estimateHandMinutes,
  formatHandSummary,
  resolveColorHex,
  resolveColorLabel,
} from '../data/naileData';
import { HandStage3D } from './HandStage3D';
import { AiAtelierBar } from './AiAtelierBar';
import { StyleQuizModal } from './StyleQuizModal';
import { NailRouletteModal } from './NailRouletteModal';
import { DetailIcon, FinishIcon, LengthIcon, ShapeIcon } from './OptionIcons';
import { playCrystalClick } from '../utils/crystalSound';

interface ConfiguratorSectionProps {
  perNailConfigs: PerNailConfigs;
  onChangePerNail: (next: PerNailConfigs) => void;
  ambiance: AmbianceMode;
  onChangeAmbiance: (mode: AmbianceMode) => void;
  skinTone: SkinToneId;
  onChangeSkinTone: (tone: SkinToneId) => void;
  onReset: () => void;
  savedDesigns: SavedSignatureDesign[];
  onSaveDesign: (name: string) => void;
  onLoadDesign: (design: SavedSignatureDesign) => void;
  onDeleteDesign: (id: string) => void;
  onBookWithDesign: (designSummary: string) => void;
  onOfferLook: (lookTitle: string) => void;
}

type StepKey = 'shape' | 'length' | 'color' | 'finish' | 'details';

const STEPS: { id: StepKey; num: string; label: string }[] = [
  { id: 'shape', num: '01', label: 'Shape' },
  { id: 'length', num: '02', label: 'Length' },
  { id: 'color', num: '03', label: 'Color' },
  { id: 'finish', num: '04', label: 'Finish' },
  { id: 'details', num: '05', label: 'Details' },
];

export function ConfiguratorSection({
  perNailConfigs,
  onChangePerNail,
  ambiance,
  onChangeAmbiance,
  skinTone,
  onChangeSkinTone,
  onReset,
  savedDesigns,
  onSaveDesign,
  onLoadDesign,
  onDeleteDesign,
  onBookWithDesign,
  onOfferLook,
}: ConfiguratorSectionProps) {
  const [selectedFinger, setSelectedFinger] = useState<FingerId | 'all'>('all');
  const [activeStep, setActiveStep] = useState<StepKey>('shape');
  const [designTitle, setDesignTitle] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [rouletteOpen, setRouletteOpen] = useState(false);

  // Active target nail config being displayed in controls
  const activeConfig: NailDesignConfig =
    selectedFinger === 'all' ? perNailConfigs.middle : perNailConfigs[selectedFinger];

  const updateActiveConfig = (updater: (prev: NailDesignConfig) => NailDesignConfig) => {
    playCrystalClick();
    if (selectedFinger === 'all') {
      const nextBase = updater(perNailConfigs.middle);
      onChangePerNail(createUniformHand(nextBase));
    } else {
      onChangePerNail({
        ...perNailConfigs,
        [selectedFinger]: updater(perNailConfigs[selectedFinger]),
      });
    }
  };

  const applySelectedToAll = () => {
    if (selectedFinger === 'all') return;
    playCrystalClick();
    onChangePerNail(createUniformHand(perNailConfigs[selectedFinger]));
    setSelectedFinger('all');
  };

  const toggleDetail = (detailId: ArtisticDetailId) => {
    updateActiveConfig((prev) => {
      const exists = prev.details.includes(detailId);
      const nextDetails = exists
        ? prev.details.filter((d) => d !== detailId)
        : [...prev.details, detailId];
      return { ...prev, details: nextDetails };
    });
  };

  const handleSave = () => {
    playCrystalClick();
    const fallbackName = `Signature Study 0${savedDesigns.length + 1}`;
    onSaveDesign(designTitle.trim() || fallbackName);
    setDesignTitle('');
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2400);
  };

  const applyGeneratedLook = (config: NailDesignConfig, lookName: string) => {
    onChangePerNail(createUniformHand(config));
    setSelectedFinger('all');
    setDesignTitle(lookName);
  };

  const scrollToStep = (step: StepKey) => {
    playCrystalClick();
    setActiveStep(step);
    const el = document.getElementById(`step-${step}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeStepIndex = STEPS.findIndex((s) => s.id === activeStep);
  const progressPct = ((activeStepIndex + 1) / STEPS.length) * 100;

  const shapeObj = SHAPE_OPTIONS.find((s) => s.id === activeConfig.shape);
  const lengthObj = LENGTH_OPTIONS.find((l) => l.id === activeConfig.length);
  const finishObj = FINISH_OPTIONS.find((f) => f.id === activeConfig.finish);
  const colorLabel = resolveColorLabel(activeConfig);
  const detailLabels = DETAIL_OPTIONS.filter((d) =>
    activeConfig.details.includes(d.id)
  ).map((d) => d.label);

  const isUniform = areAllNailsIdentical(perNailConfigs);
  const estimatedMinutes = estimateHandMinutes(perNailConfigs);
  const summaryString = formatHandSummary(perNailConfigs);

  const selectedFingerLabel =
    selectedFinger === 'all'
      ? 'All 5 Nails'
      : FINGER_META.find((f) => f.id === selectedFinger)?.label ?? 'Nail';

  return (
    <section className="mx-auto max-w-[1360px] px-4 pt-6 pb-16 sm:px-10 lg:py-14">
      {/* Editorial Page Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#332522]/12 pb-6 lg:mb-10 lg:flex-row lg:items-end lg:pb-8">
        <div>
          <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/65">
            Interactive 3D Atelier
          </p>
          <h1 className="mt-2 font-editorial text-3xl font-normal tracking-tight text-[#332522] sm:text-5xl">
            Create Your Signature.
          </h1>
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          <p className="max-w-md text-xs leading-relaxed text-[#332522]/75 sm:text-sm lg:text-right">
            Rotate the 3D hand, tap any nail for bespoke per-finger styling, and sculpt shape, length, pigment, light-reactive finish, and layered artistry in real time.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                playCrystalClick();
                setRouletteOpen(true);
              }}
              className="inline-flex items-center gap-2 bg-[#332522] px-4 py-2 text-[11px] tracking-[0.15em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Disc3 className="h-3.5 w-3.5 text-[#DFCEB8]" />
              <span>Nail Roulette</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playCrystalClick();
                setQuizOpen(true);
              }}
              className="inline-flex items-center gap-2 border border-[#332522] bg-[#FAF7F2] px-4 py-2 text-[11px] tracking-[0.15em] uppercase text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#B7A184]" />
              <span>Find my style</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Architecture: Left Fixed 3D Stage + Summary (Desktop) / Top Pinned 3D Stage + Bottom Sheet (Mobile) */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {/* LEFT COLUMN (Desktop sticky) / TOP PINNED (Mobile sticky) */}
        <div className="sticky top-16 z-20 bg-[#F5F0E9] pb-2 lg:top-20 lg:z-10 lg:col-span-6 lg:bg-transparent lg:pb-0 space-y-4">
          <HandStage3D
            perNailConfigs={perNailConfigs}
            selectedFinger={selectedFinger}
            onSelectFinger={setSelectedFinger}
            ambiance={ambiance}
            onChangeAmbiance={onChangeAmbiance}
            skinTone={skinTone}
            onChangeSkinTone={onChangeSkinTone}
            showCompareToggle
          />

          {/* Always-Visible Design Summary Card (Desktop view sits directly under fixed 3D Hand) */}
          <div className="hidden lg:block border border-[#332522]/12 bg-[#FAF7F2] p-5">
            <div className="flex items-center justify-between border-b border-[#332522]/10 pb-3">
              <div>
                <h2 className="font-editorial text-2xl text-[#332522]">
                  {designTitle.trim() || 'Design Summary'}
                </h2>
                <p className="text-[11px] text-[#332522]/60">
                  {designTitle.trim()
                    ? 'Design Summary · Unified 5-nail look'
                    : isUniform
                      ? 'Unified 5-nail specification'
                      : 'Custom per-nail composition'}
                </p>
              </div>
              <span className="text-xs tabular-nums text-[#332522]/70">
                Est. {estimatedMinutes} min
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
              <div className="flex items-center justify-between border-b border-[#332522]/6 pb-1.5">
                <span className="text-[#332522]/60">
                  {selectedFinger === 'all' ? 'Shape' : `${selectedFingerLabel} Shape`}
                </span>
                <span className="font-medium text-[#332522]">{shapeObj?.label}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#332522]/6 pb-1.5">
                <span className="text-[#332522]/60">Length</span>
                <span className="font-medium tabular-nums text-[#332522]">
                  {lengthObj?.label}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[#332522]/6 pb-1.5">
                <span className="text-[#332522]/60">Color</span>
                <span className="flex items-center gap-1.5 font-medium text-[#332522]">
                  <span
                    className="inline-block h-2.5 w-2.5 border border-[#332522]/25"
                    style={{ backgroundColor: resolveColorHex(activeConfig, skinTone) }}
                    aria-hidden="true"
                  />
                  <span>{colorLabel}</span>
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[#332522]/6 pb-1.5">
                <span className="text-[#332522]/60">Finish</span>
                <span className="font-medium text-[#332522]">{finishObj?.label}</span>
              </div>
              <div className="col-span-2 flex items-center justify-between pt-0.5">
                <span className="text-[#332522]/60">Artistry</span>
                <span className="font-medium text-[#332522] text-right">
                  {detailLabels.length > 0 ? detailLabels.join(' · ') : 'Unadorned surface'}
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#332522]/10 pt-4">
              <input
                type="text"
                value={designTitle}
                onChange={(e) => setDesignTitle(e.target.value)}
                placeholder="Name this look (optional)"
                maxLength={40}
                aria-label="Name your signature design"
                className="min-w-[140px] flex-1 border border-[#332522]/20 bg-[#F5F0E9] px-3 py-2 text-xs text-[#332522] placeholder:text-[#332522]/45 focus:border-[#332522] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 border border-[#332522] bg-transparent px-4 py-2 text-[11px] tracking-[0.14em] uppercase text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {justSaved ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                <span>{justSaved ? 'Saved' : 'Save Design'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playCrystalClick();
                  onOfferLook(designTitle.trim());
                }}
                className="inline-flex items-center gap-1.5 border border-[#B7A184] bg-[#EFE7DC] px-4 py-2 text-[11px] tracking-[0.14em] uppercase text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Gift className="h-3.5 w-3.5" />
                <span>Offer this look</span>
              </button>
              <button
                type="button"
                onClick={() => onBookWithDesign(summaryString)}
                className="inline-flex flex-1 items-center justify-center gap-2 bg-[#332522] px-4 py-2 text-[11px] tracking-[0.14em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Request Appointment With This Look</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (Desktop scrolling options / Mobile swipeable bottom sheet) */}
        <div className="lg:col-span-6">
          {/* AI Look Generator + Match My Outfit above Step 01 */}
          <AiAtelierBar onApplyLook={applyGeneratedLook} />

          {/* Look of the Season Card */}
          <button
            type="button"
            onClick={() => {
              playCrystalClick();
              applyGeneratedLook(LOOK_OF_THE_MONTH.config, LOOK_OF_THE_MONTH.title);
            }}
            className="mb-8 flex w-full flex-col justify-between gap-4 border border-[#332522]/15 bg-[#EFE7DC] p-4 text-left transition-colors hover:border-[#332522] sm:flex-row sm:items-center sm:p-5 cursor-pointer"
          >
            <div className="flex items-start gap-3.5">
              <div className="mt-1 flex shrink-0 -space-x-1.5">
                <span
                  className="h-7 w-7 rounded-full border border-[#332522]/25"
                  style={{ backgroundColor: LOOK_OF_THE_MONTH.swatchHex }}
                  aria-hidden="true"
                />
                <span
                  className="h-7 w-7 rounded-full border border-[#332522]/25"
                  style={{ backgroundColor: LOOK_OF_THE_MONTH.accentHex }}
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="text-[10px] tracking-[0.18em] uppercase text-[#332522]/65">
                  Look of the month · {LOOK_OF_THE_MONTH.monthLabel} · {LOOK_OF_THE_MONTH.seasonLabel}
                </p>
                <p className="mt-0.5 font-editorial text-xl text-[#332522]">
                  {LOOK_OF_THE_MONTH.title}
                </p>
                <p className="mt-0.5 text-xs text-[#332522]/75">
                  {LOOK_OF_THE_MONTH.note}
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 border border-[#332522] bg-[#FAF7F2] px-3.5 py-2 text-[11px] tracking-[0.14em] uppercase text-[#332522] whitespace-nowrap shrink-0 self-start sm:self-center">
              <span>{designTitle === LOOK_OF_THE_MONTH.title ? 'Applied' : 'Try Look'}</span>
              <ArrowRight className="h-3 w-3" />
            </span>
          </button>

          {/* Mobile Bottom-Sheet Container */}
          <div className="border border-[#332522]/12 bg-[#FAF7F2] p-4 sm:p-6 lg:border-0 lg:bg-transparent lg:p-0">
            {/* Step Progress Header + Quick Jump Tabs */}
            <div className="mb-6 border-b border-[#332522]/12 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs tracking-[0.14em] uppercase text-[#332522]/65 tabular-nums">
                  Step {STEPS[activeStepIndex].num} of 05 · {STEPS[activeStepIndex].label}
                </span>

                <div className="flex items-center gap-3">
                  {selectedFinger !== 'all' && (
                    <button
                      type="button"
                      onClick={applySelectedToAll}
                      className="inline-flex items-center gap-1.5 border border-[#B7A184] bg-[#EFE7DC] px-3 py-1.5 text-[11px] font-medium tracking-wide text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CopyCheck className="h-3.5 w-3.5" />
                      <span>Apply to all nails</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      playCrystalClick();
                      onReset();
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[#332522]/65 transition-colors hover:text-[#332522] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-3 h-[2px] w-full bg-[#332522]/10">
                <div
                  className="h-full bg-[#332522] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {/* Numbered Step Tabs (Swipeable on mobile, clean row on desktop) */}
              <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
                {STEPS.map((st) => {
                  const active = activeStep === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => scrollToStep(st.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#332522] text-[#F5F0E9]'
                          : 'border border-[#332522]/15 bg-[#F5F0E9] text-[#332522]/75 hover:border-[#332522]'
                      }`}
                    >
                      <span className="tabular-nums opacity-70">{st.num}</span>
                      <span>{st.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-Nail Status Callout when single finger selected */}
            {selectedFinger !== 'all' && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-[#B7A184]/60 bg-[#EFE7DC] px-4 py-3 text-xs text-[#332522]">
                <span>
                  Editing <strong className="font-medium">{selectedFingerLabel}</strong> individually
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={applySelectedToAll}
                    className="underline underline-offset-4 decoration-[#332522]/40 hover:decoration-[#332522] cursor-pointer"
                  >
                    Apply to all nails
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedFinger('all')}
                    className="text-[#332522]/70 hover:text-[#332522] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

            {/* MOBILE: Shows active step with horizontal swipeable chips; DESKTOP: Shows all 5 numbered steps smoothly */}
            <div className="space-y-8">
              {/* 01 SHAPE */}
              <div
                id="step-shape"
                onClick={() => setActiveStep('shape')}
                className={`border-b border-[#332522]/12 pb-7 scroll-mt-24 ${
                  activeStep === 'shape' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-editorial text-2xl text-[#332522] sm:text-3xl">
                    01. Shape
                  </h2>
                  <span className="text-xs text-[#332522]/65">{shapeObj?.label}</span>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
                  {SHAPE_OPTIONS.map((shape) => {
                    const active = activeConfig.shape === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        onClick={() => {
                          setActiveStep('shape');
                          updateActiveConfig((prev) => ({ ...prev, shape: shape.id }));
                        }}
                        className={`snap-start flex min-w-[138px] lg:min-w-0 items-center gap-3 border p-3.5 text-left transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[#332522] bg-[#332522] text-[#F5F0E9]'
                            : 'border-[#332522]/15 bg-[#FAF7F2] text-[#332522] hover:border-[#332522]/45'
                        }`}
                      >
                        <ShapeIcon shape={shape.id} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium whitespace-nowrap">
                            {shape.label}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] leading-snug line-clamp-2 ${
                              active ? 'text-[#D8C8B8]' : 'text-[#332522]/60'
                            }`}
                          >
                            {shape.note}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 02 LENGTH */}
              <div
                id="step-length"
                onClick={() => setActiveStep('length')}
                className={`border-b border-[#332522]/12 pb-7 scroll-mt-24 ${
                  activeStep === 'length' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-editorial text-2xl text-[#332522] sm:text-3xl">
                    02. Length
                  </h2>
                  <span className="text-xs tabular-nums text-[#332522]/65">
                    {lengthObj?.extensionMm}
                  </span>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x lg:grid lg:grid-cols-2 lg:overflow-visible lg:pb-0">
                  {LENGTH_OPTIONS.map((len) => {
                    const active = activeConfig.length === len.id;
                    return (
                      <button
                        key={len.id}
                        type="button"
                        onClick={() => {
                          setActiveStep('length');
                          updateActiveConfig((prev) => ({ ...prev, length: len.id }));
                        }}
                        className={`snap-start flex min-w-[140px] lg:min-w-0 items-center gap-3 border px-4 py-3.5 text-left transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[#332522] bg-[#332522] text-[#F5F0E9]'
                            : 'border-[#332522]/15 bg-[#FAF7F2] text-[#332522] hover:border-[#332522]/45'
                        }`}
                      >
                        <LengthIcon length={len.id} />
                        <div>
                          <p className="text-sm font-medium whitespace-nowrap">{len.label}</p>
                          <p
                            className={`mt-0.5 text-xs tabular-nums ${
                              active ? 'text-[#D8C8B8]' : 'text-[#332522]/60'
                            }`}
                          >
                            {len.extensionMm}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 03 COLOR */}
              <div
                id="step-color"
                onClick={() => setActiveStep('color')}
                className={`border-b border-[#332522]/12 pb-7 scroll-mt-24 ${
                  activeStep === 'color' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-editorial text-2xl text-[#332522] sm:text-3xl">
                    03. Color
                  </h2>
                  <span className="text-xs text-[#332522]/65">{colorLabel}</span>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x lg:grid lg:grid-cols-2 lg:overflow-visible lg:pb-0">
                  {COLOR_OPTIONS.map((color) => {
                    const active = activeConfig.colorId === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => {
                          setActiveStep('color');
                          updateActiveConfig((prev) => ({ ...prev, colorId: color.id }));
                        }}
                        className={`snap-start flex min-w-[165px] lg:min-w-0 items-center gap-3 border p-3 text-left transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[#332522] bg-[#FAF7F2] ring-1 ring-[#332522]'
                            : 'border-[#332522]/15 bg-[#FAF7F2] hover:border-[#332522]/45'
                        }`}
                      >
                        <span
                          className="h-7 w-7 shrink-0 border border-[#332522]/20"
                          style={{
                            backgroundColor:
                              color.id === 'nude'
                                ? resolveColorHex({ ...activeConfig, colorId: 'nude' }, skinTone)
                                : color.hex,
                          }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#332522]">
                            {color.label}
                          </p>
                          <p className="truncate text-[11px] text-[#332522]/60">
                            {color.tone}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  {/* Custom Color Picker */}
                  <div
                    className={`snap-start flex min-w-[165px] lg:min-w-0 items-center gap-3 border p-3 transition-all duration-150 ${
                      activeConfig.colorId === 'custom'
                        ? 'border-[#332522] bg-[#FAF7F2] ring-1 ring-[#332522]'
                        : 'border-[#332522]/15 bg-[#FAF7F2] hover:border-[#332522]/45'
                    }`}
                  >
                    <label className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-[#332522]/25 overflow-hidden">
                      <span className="sr-only">Choose custom pigment color</span>
                      <input
                        type="color"
                        value={activeConfig.customColor}
                        onChange={(e) => {
                          setActiveStep('color');
                          updateActiveConfig((prev) => ({
                            ...prev,
                            colorId: 'custom',
                            customColor: e.target.value,
                          }));
                        }}
                        className="absolute -inset-2 h-12 w-12 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <Pipette className="pointer-events-none relative z-10 h-3.5 w-3.5 text-[#332522]/75 mix-blend-difference" />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStep('color');
                        updateActiveConfig((prev) => ({ ...prev, colorId: 'custom' }));
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="truncate text-sm font-medium text-[#332522]">
                        Custom Shade
                      </p>
                      <p className="truncate text-[11px] tabular-nums uppercase text-[#332522]/60">
                        {activeConfig.customColor}
                      </p>
                    </button>
                  </div>
                </div>
              </div>

              {/* 04 FINISH */}
              <div
                id="step-finish"
                onClick={() => setActiveStep('finish')}
                className={`border-b border-[#332522]/12 pb-7 scroll-mt-24 ${
                  activeStep === 'finish' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-editorial text-2xl text-[#332522] sm:text-3xl">
                    04. Finish
                  </h2>
                  <span className="text-xs text-[#332522]/65">
                    Move pointer across hand for light response
                  </span>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
                  {FINISH_OPTIONS.map((fin) => {
                    const active = activeConfig.finish === fin.id;
                    return (
                      <button
                        key={fin.id}
                        type="button"
                        onClick={() => {
                          setActiveStep('finish');
                          updateActiveConfig((prev) => ({ ...prev, finish: fin.id }));
                        }}
                        className={`snap-start flex min-w-[148px] lg:min-w-0 items-start gap-3 border p-3.5 text-left transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[#332522] bg-[#332522] text-[#F5F0E9]'
                            : 'border-[#332522]/15 bg-[#FAF7F2] text-[#332522] hover:border-[#332522]/45'
                        }`}
                      >
                        <FinishIcon finish={fin.id} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium whitespace-nowrap">
                            {fin.label}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] leading-snug ${
                              active ? 'text-[#D8C8B8]' : 'text-[#332522]/60'
                            }`}
                          >
                            {fin.note}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 05 DETAILS */}
              <div
                id="step-details"
                onClick={() => setActiveStep('details')}
                className={`pb-4 scroll-mt-24 ${
                  activeStep === 'details' ? 'block' : 'hidden lg:block'
                }`}
              >
                <div className="mb-4 flex items-baseline justify-between">
                  <h2 className="font-editorial text-2xl text-[#332522] sm:text-3xl">
                    05. Details
                  </h2>
                  <span className="text-xs text-[#332522]/65">
                    Layer one or multiple accents
                  </span>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-2 snap-x lg:grid lg:grid-cols-2 lg:overflow-visible lg:pb-0">
                  {DETAIL_OPTIONS.map((detail) => {
                    const active = activeConfig.details.includes(detail.id);
                    return (
                      <button
                        key={detail.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setActiveStep('details');
                          toggleDetail(detail.id);
                        }}
                        className={`snap-start flex min-w-[200px] lg:min-w-0 items-start justify-between gap-3 border p-3.5 text-left transition-all duration-150 cursor-pointer ${
                          active
                            ? 'border-[#332522] bg-[#EFE7DC]'
                            : 'border-[#332522]/15 bg-[#FAF7F2] hover:border-[#332522]/45'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <DetailIcon detail={detail.id} />
                          <div>
                            <p className="text-sm font-medium text-[#332522]">
                              {detail.label}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#332522]/65">
                              {detail.note}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors ${
                            active
                              ? 'border-[#332522] bg-[#332522] text-[#F5F0E9]'
                              : 'border-[#332522]/25'
                          }`}
                          aria-hidden="true"
                        >
                          {active && <Check className="h-2.5 w-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Mobile Step Footer + Always-Visible Mobile Summary Card */}
            <div className="mt-6 space-y-4 border-t border-[#332522]/12 pt-5 lg:hidden">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#332522]">
                  {designTitle.trim() ? `${designTitle.trim()} · Summary` : 'Design Summary'}
                </span>
                <span className="tabular-nums text-[#332522]/65">
                  Est. {estimatedMinutes} min
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#332522]/80">
                {summaryString}
              </p>

              <div className="flex flex-col gap-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={designTitle}
                    onChange={(e) => setDesignTitle(e.target.value)}
                    placeholder="Title look (optional)"
                    maxLength={40}
                    aria-label="Name your signature design"
                    className="flex-1 border border-[#332522]/20 bg-[#F5F0E9] px-3 py-2 text-xs text-[#332522] placeholder:text-[#332522]/45 focus:border-[#332522] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 border border-[#332522] px-4 py-2 text-xs tracking-[0.12em] uppercase text-[#332522] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {justSaved ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    <span>{justSaved ? 'Saved' : 'Save Design'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      playCrystalClick();
                      onOfferLook(designTitle.trim());
                    }}
                    className="inline-flex items-center justify-center gap-2 border border-[#B7A184] bg-[#EFE7DC] px-5 py-3 text-xs tracking-[0.14em] uppercase text-[#332522] cursor-pointer"
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>Offer this look</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onBookWithDesign(summaryString)}
                    className="inline-flex items-center justify-center gap-2 bg-[#332522] px-5 py-3 text-xs tracking-[0.15em] uppercase text-[#F5F0E9] cursor-pointer"
                  >
                    <span>Request Appointment</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* My Collection (Session Memory) */}
            <div className="mt-10 border-t border-[#332522]/15 pt-8">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-editorial text-2xl text-[#332522]">
                  My collection ({savedDesigns.length})
                </h3>
                <span className="text-[11px] text-[#332522]/55">
                  Session memory
                </span>
              </div>

              {savedDesigns.length === 0 ? (
                <p className="mt-3 border border-dashed border-[#332522]/18 bg-[#FAF7F2] px-4 py-4 text-xs text-[#332522]/65">
                  Click Save Design to collect your favorite looks here for this session.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {savedDesigns.map((saved) => {
                    const savedShapeLabel =
                      SHAPE_OPTIONS.find((s) => s.id === saved.config.shape)?.label ??
                      saved.config.shape;
                    const savedColorLabel = resolveColorLabel(saved.config);
                    const savedHex = resolveColorHex(saved.config, skinTone);

                    return (
                      <div
                        key={saved.id}
                        className="flex items-center justify-between gap-3 border border-[#332522]/15 bg-[#FAF7F2] p-3.5 transition-colors hover:border-[#332522]/45"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            playCrystalClick();
                            onLoadDesign(saved);
                            setSelectedFinger('all');
                            setDesignTitle(saved.name);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          <span
                            className="h-8 w-8 shrink-0 rounded-full border border-[#332522]/25"
                            style={{ backgroundColor: savedHex }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#332522]">
                              {saved.name}
                            </p>
                            <p className="truncate text-xs text-[#332522]/65">
                              {savedColorLabel} · {savedShapeLabel}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playCrystalClick();
                            onDeleteDesign(saved.id);
                          }}
                          aria-label={`Remove ${saved.name} from My collection`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center text-[#332522]/55 transition-colors hover:text-[#332522] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4-Question Style Quiz Overlay */}
      <StyleQuizModal
        isOpen={quizOpen}
        onClose={() => setQuizOpen(false)}
        onComplete={applyGeneratedLook}
      />

      {/* Random Nail Roulette Overlay */}
      <NailRouletteModal
        isOpen={rouletteOpen}
        onClose={() => setRouletteOpen(false)}
        skinTone={skinTone}
        onApplyLook={applyGeneratedLook}
      />
    </section>
  );
}
