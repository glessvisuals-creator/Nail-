import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { NailDesignConfig } from '../types/naile';
import {
  QuizColorFamily,
  QuizLengthPref,
  QuizMood,
  QuizOccasion,
  StyleQuizAnswers,
  resolveStyleQuizResult,
} from '../utils/styleQuiz';
import { playCrystalClick } from '../utils/crystalSound';

interface StyleQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (config: NailDesignConfig, lookName: string) => void;
}

const OCCASION_OPTIONS: { id: QuizOccasion; label: string; note: string }[] = [
  { id: 'everyday', label: 'Everyday', note: 'Effortless polish that elevates daily wear' },
  { id: 'office', label: 'Office', note: 'Tailored restraint and clean poise' },
  { id: 'wedding', label: 'Wedding', note: 'Luminous Silk & bridal elegance' },
  { id: 'party', label: 'Party', note: 'Evening drama and magnetic light play' },
];

const MOOD_OPTIONS: { id: QuizMood; label: string; note: string }[] = [
  { id: 'soft', label: 'Soft', note: 'Gentle translucency and curved warmth' },
  { id: 'bold', label: 'Bold', note: 'Architectural edges and rich depth' },
  { id: 'minimal', label: 'Minimal', note: 'Quiet precision and clean negative space' },
  { id: 'glamorous', label: 'Glamorous', note: 'Crystal accents and catching brilliance' },
];

const COLOR_FAMILY_OPTIONS: {
  id: QuizColorFamily;
  label: string;
  note: string;
  swatches: [string, string];
}[] = [
  { id: 'neutral', label: 'Neutral', note: 'Warm skin-veil nudes & sheer ivory', swatches: ['#E4B8AB', '#F3EFE9'] },
  { id: 'pink', label: 'Pink', note: 'Dusty rosewater and silk blush', swatches: ['#D8B7B4', '#C6A3A0'] },
  { id: 'dark', label: 'Dark', note: 'Deep Bordeaux, roasted cacao & noir', swatches: ['#5E2429', '#1E1A19'] },
  { id: 'metallic', label: 'Metallic', note: 'Architectural pewter & mirror chrome', swatches: ['#C8C5BF', '#9E9A93'] },
];

const LENGTH_PREF_OPTIONS: { id: QuizLengthPref; label: string; note: string }[] = [
  { id: 'short', label: 'Short', note: '1–2 mm extension · neat & natural' },
  { id: 'medium', label: 'Medium', note: '4–6 mm extension · balanced couture' },
  { id: 'long', label: 'Long', note: '8–10 mm extension · sculpted elongation' },
];

export function StyleQuizModal({ isOpen, onClose, onComplete }: StyleQuizModalProps) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<StyleQuizAnswers>>({});

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    setAnswers({});

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const progressPct = ((step + 1) / 4) * 100;

  const handleSelectOccasion = (occasion: QuizOccasion) => {
    playCrystalClick();
    setAnswers((prev) => ({ ...prev, occasion }));
    setStep(1);
  };

  const handleSelectMood = (mood: QuizMood) => {
    playCrystalClick();
    setAnswers((prev) => ({ ...prev, mood }));
    setStep(2);
  };

  const handleSelectColorFamily = (colorFamily: QuizColorFamily) => {
    playCrystalClick();
    setAnswers((prev) => ({ ...prev, colorFamily }));
    setStep(3);
  };

  const handleSelectLength = (lengthPref: QuizLengthPref) => {
    playCrystalClick();
    const finalAnswers: StyleQuizAnswers = {
      occasion: answers.occasion ?? 'everyday',
      mood: answers.mood ?? 'minimal',
      colorFamily: answers.colorFamily ?? 'neutral',
      lengthPref,
    };
    const result = resolveStyleQuizResult(finalAnswers);
    onComplete(result.config, result.lookName);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NAILÉ Style Quiz"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231D1B]/72 p-4 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl border border-[#332522]/15 bg-[#F5F0E9] p-6 shadow-2xl sm:p-10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar: Step Count + Close */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[11px] tracking-[0.18em] uppercase text-[#332522]/65">
            <Sparkles className="h-3.5 w-3.5 text-[#B7A184]" aria-hidden="true" />
            <span className="tabular-nums">Question 0{step + 1} of 04</span>
          </div>
          <button
            type="button"
            onClick={() => {
              playCrystalClick();
              onClose();
            }}
            aria-label="Close style quiz"
            className="inline-flex h-9 w-9 items-center justify-center border border-[#332522]/15 text-[#332522]/75 transition-colors hover:border-[#332522] hover:text-[#332522] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-[2px] w-full bg-[#332522]/12">
          <div
            className="h-full bg-[#332522] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Step 1: Occasion */}
        {step === 0 && (
          <div className="mt-7">
            <h2 className="font-editorial text-3xl text-[#332522] sm:text-4xl">
              What is the occasion?
            </h2>
            <p className="mt-2 text-xs text-[#332522]/65 sm:text-sm">
              Select the setting this manicure is crafted for.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {OCCASION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOccasion(opt.id)}
                  className="group flex flex-col justify-between border border-[#332522]/18 bg-[#FAF7F2] p-5 text-left transition-all hover:border-[#332522] hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial text-2xl">{opt.label}</span>
                    <ArrowRight className="h-4 w-4 opacity-50 transition-transform group-hover:translate-x-1 group-hover:opacity-100" />
                  </div>
                  <p className="mt-2 text-xs opacity-70">{opt.note}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Mood */}
        {step === 1 && (
          <div className="mt-7">
            <h2 className="font-editorial text-3xl text-[#332522] sm:text-4xl">
              Which mood resonates with you?
            </h2>
            <p className="mt-2 text-xs text-[#332522]/65 sm:text-sm">
              Your answer shapes silhouette, shine, and detail.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectMood(opt.id)}
                  className="group flex flex-col justify-between border border-[#332522]/18 bg-[#FAF7F2] p-5 text-left transition-all hover:border-[#332522] hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial text-2xl">{opt.label}</span>
                    <ArrowRight className="h-4 w-4 opacity-50 transition-transform group-hover:translate-x-1 group-hover:opacity-100" />
                  </div>
                  <p className="mt-2 text-xs opacity-70">{opt.note}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Color Family */}
        {step === 2 && (
          <div className="mt-7">
            <h2 className="font-editorial text-3xl text-[#332522] sm:text-4xl">
              Choose a color family
            </h2>
            <p className="mt-2 text-xs text-[#332522]/65 sm:text-sm">
              Select the palette direction closest to your style.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {COLOR_FAMILY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectColorFamily(opt.id)}
                  className="group flex flex-col justify-between border border-[#332522]/18 bg-[#FAF7F2] p-5 text-left transition-all hover:border-[#332522] hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial text-2xl">{opt.label}</span>
                    <div className="flex items-center gap-1.5">
                      {opt.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-4 w-4 rounded-full border border-black/20"
                          style={{ backgroundColor: hex }}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 text-xs opacity-70">{opt.note}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 4: Preferred Length */}
        {step === 3 && (
          <div className="mt-7">
            <h2 className="font-editorial text-3xl text-[#332522] sm:text-4xl">
              Preferred nail length?
            </h2>
            <p className="mt-2 text-xs text-[#332522]/65 sm:text-sm">
              Tap one to reveal and sculpt your bespoke 3D look.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3">
              {LENGTH_PREF_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectLength(opt.id)}
                  className="group flex items-center justify-between border border-[#332522]/18 bg-[#FAF7F2] px-5 py-4 text-left transition-all hover:border-[#332522] hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
                >
                  <div>
                    <p className="font-editorial text-2xl">{opt.label}</p>
                    <p className="mt-0.5 text-xs opacity-70">{opt.note}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 opacity-50 transition-transform group-hover:translate-x-1 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="mt-7 flex items-center justify-between border-t border-[#332522]/10 pt-4">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => {
                playCrystalClick();
                setStep((s) => Math.max(0, s - 1));
              }}
              className="inline-flex items-center gap-1.5 text-xs tracking-[0.12em] uppercase text-[#332522]/75 transition-colors hover:text-[#332522] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
          ) : (
            <span className="text-[11px] text-[#332522]/55">
              4 quick selections · Bespoke result
            </span>
          )}

          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((dot) => (
              <span
                key={dot}
                className={`h-1.5 w-4 transition-colors ${
                  dot <= step ? 'bg-[#332522]' : 'bg-[#332522]/20'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
