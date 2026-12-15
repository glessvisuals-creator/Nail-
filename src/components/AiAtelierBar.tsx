import { FormEvent, useRef, useState } from 'react';
import { Camera, Check, Loader2, Sparkles, X } from 'lucide-react';
import { NailDesignConfig } from '../types/naile';
import { DETAIL_OPTIONS, FINISH_OPTIONS, SHAPE_OPTIONS, LENGTH_OPTIONS } from '../data/naileData';
import {
  OutfitLookSuggestion,
  buildOutfitNailSuggestions,
  extractDominantColorsFromFile,
} from '../utils/photoPalette';
import { playCrystalClick } from '../utils/crystalSound';

interface AiAtelierBarProps {
  onApplyLook: (config: NailDesignConfig, lookName: string) => void;
}

const EXAMPLE_PROMPTS = [
  'chrome french for a wedding',
  'soft pink for the office',
  'dark burgundy for a winter evening',
  'minimal nude with tiny crystals',
];

export function AiAtelierBar({ onApplyLook }: AiAtelierBarProps) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastAiTitle, setLastAiTitle] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [palette, setPalette] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<OutfitLookSuggestion[]>([]);
  const [activeSuggestionId, setActiveSuggestionId] = useState<string | null>(null);

  const requestAiLook = async (descriptionText: string) => {
    const trimmed = descriptionText.trim();
    if (!trimmed || isGenerating) {
      if (!trimmed) {
        setAiError('Describe the mood, shade, or occasion for your nails first.');
      }
      return;
    }

    setAiError(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/ai-look', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: trimmed }),
      });
      const data = (await response.json()) as {
        lookName?: string;
        config?: NailDesignConfig;
        error?: string;
      };

      if (!response.ok || !data.config) {
        setAiError(
          data.error || 'We could not compose that look right now. Please try again.'
        );
        return;
      }

      const title = data.lookName || 'Atelier Bespoke';
      setLastAiTitle(title);
      setActiveSuggestionId(null);
      playCrystalClick();
      onApplyLook(data.config, title);
    } catch {
      setAiError(
        'Unable to reach the atelier stylist right now. Please check your connection and try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    playCrystalClick();
    void requestAiLook(prompt);
  };

  const handleExampleClick = (example: string) => {
    playCrystalClick();
    setPrompt(example);
    void requestAiLook(example);
  };

  const handlePhotoSelected = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setIsExtracting(true);
    try {
      const colors = await extractDominantColorsFromFile(file);
      const looks = buildOutfitNailSuggestions(colors);
      setPalette(colors);
      setSuggestions(looks);
      setActiveSuggestionId(null);
      playCrystalClick();
    } catch (err: unknown) {
      setPhotoError(
        err instanceof Error
          ? err.message
          : 'Could not read colors from that image. Please try another photo.'
      );
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const clearPalette = () => {
    playCrystalClick();
    setPalette([]);
    setSuggestions([]);
    setActiveSuggestionId(null);
    setPhotoError(null);
  };

  return (
    <div className="mb-8 space-y-5 border border-[#332522]/15 bg-[#FAF7F2] p-4 sm:p-6">
      {/* 1. AI LOOK GENERATOR */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[#B7A184]" aria-hidden="true" />
            <h2 className="font-editorial text-2xl text-[#332522] sm:text-[1.65rem]">
              Describe your dream nails
            </h2>
          </div>
          {lastAiTitle && !isGenerating && (
            <span className="text-[11px] tracking-[0.12em] uppercase text-[#332522]/65">
              Active: {lastAiTitle}
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (aiError) setAiError(null);
            }}
            maxLength={400}
            placeholder="e.g. sheer rose glaze for a sunlit gallery dinner..."
            aria-label="Describe your dream nails"
            className="min-w-0 flex-1 border border-[#332522]/20 bg-[#F5F0E9] px-3.5 py-2.5 text-sm text-[#332522] placeholder:text-[#332522]/45 focus:border-[#332522] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isGenerating}
            className="inline-flex items-center justify-center gap-2 bg-[#332522] px-5 py-2.5 text-xs tracking-[0.15em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] disabled:opacity-65 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Composing...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Create my look</span>
              </>
            )}
          </button>
        </form>

        {/* 4 Clickable Example Prompts */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              key={example}
              type="button"
              disabled={isGenerating}
              onClick={() => handleExampleClick(example)}
              className="border border-[#332522]/15 bg-[#F5F0E9] px-2.5 py-1 text-[11px] text-[#332522]/80 transition-colors hover:border-[#332522] hover:text-[#332522] disabled:opacity-50 cursor-pointer"
            >
              “{example}”
            </button>
          ))}
        </div>

        {aiError && (
          <p
            role="alert"
            className="mt-3 border border-[#5E2429]/25 bg-[#5E2429]/8 px-3 py-2 text-xs text-[#5E2429]"
          >
            {aiError}
          </p>
        )}
      </div>

      {/* 2. PALETTE FROM A PHOTO */}
      <div className="border-t border-[#332522]/12 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#332522]">
              Palette From a Photo
            </p>
            <p className="mt-0.5 text-[11px] text-[#332522]/65">
              Upload a dress, bag, or landscape — analyzed privately on your device, never saved.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Upload outfit or inspiration photo"
              onChange={(e) => void handlePhotoSelected(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={isExtracting}
              onClick={() => {
                playCrystalClick();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 border border-[#332522] bg-[#F5F0E9] px-4 py-2 text-[11px] tracking-[0.14em] uppercase text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExtracting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              <span>Match my outfit</span>
            </button>

            {palette.length > 0 && (
              <button
                type="button"
                onClick={clearPalette}
                aria-label="Clear extracted palette"
                className="inline-flex h-8 w-8 items-center justify-center border border-[#332522]/15 text-[#332522]/65 transition-colors hover:border-[#332522] hover:text-[#332522] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {photoError && (
          <p
            role="alert"
            className="mt-3 border border-[#5E2429]/25 bg-[#5E2429]/8 px-3 py-2 text-xs text-[#5E2429]"
          >
            {photoError}
          </p>
        )}

        {palette.length > 0 && (
          <div className="mt-4 space-y-3">
            {/* Extracted 3-5 Dominant Colors Strip */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] tracking-[0.1em] uppercase text-[#332522]/60 mr-1">
                Extracted Shades
              </span>
              {palette.map((hex) => (
                <div
                  key={hex}
                  className="inline-flex items-center gap-1.5 border border-[#332522]/15 bg-[#F5F0E9] px-2 py-1"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: hex }}
                    aria-hidden="true"
                  />
                  <span className="text-[10px] tabular-nums text-[#332522]/80">{hex}</span>
                </div>
              ))}
            </div>

            {/* 3 Matching Nail Look Cards */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {suggestions.map((item) => {
                const active = activeSuggestionId === item.id;
                const shapeLabel =
                  SHAPE_OPTIONS.find((s) => s.id === item.config.shape)?.label ?? item.config.shape;
                const lengthLabel =
                  LENGTH_OPTIONS.find((l) => l.id === item.config.length)?.label ??
                  item.config.length;
                const finishLabel =
                  FINISH_OPTIONS.find((f) => f.id === item.config.finish)?.label ??
                  item.config.finish;
                const detailText =
                  DETAIL_OPTIONS.filter((d) => item.config.details.includes(d.id))
                    .map((d) => d.label)
                    .join(', ') || 'Clean surface';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playCrystalClick();
                      setActiveSuggestionId(item.id);
                      setLastAiTitle(null);
                      onApplyLook(item.config, item.title);
                    }}
                    className={`flex flex-col justify-between border p-3 text-left transition-all cursor-pointer ${
                      active
                        ? 'border-[#332522] bg-[#332522] text-[#F5F0E9]'
                        : 'border-[#332522]/15 bg-[#F5F0E9] text-[#332522] hover:border-[#332522]/55'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {item.swatchColors.map((sw, idx) => (
                            <span
                              key={`${item.id}-${idx}`}
                              className="h-4 w-4 rounded-full border border-black/20"
                              style={{ backgroundColor: sw }}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </div>

                      <p className="mt-2 font-editorial text-base leading-snug">
                        {item.title}
                      </p>
                      <p
                        className={`mt-1 text-[11px] leading-snug ${
                          active ? 'text-[#D8C8B8]' : 'text-[#332522]/70'
                        }`}
                      >
                        {shapeLabel} · {lengthLabel} · {finishLabel}
                      </p>
                    </div>

                    <p
                      className={`mt-2 border-t pt-1.5 text-[10px] tracking-wide ${
                        active
                          ? 'border-[#F5F0E9]/15 text-[#F5F0E9]/85'
                          : 'border-[#332522]/10 text-[#332522]/65'
                      }`}
                    >
                      {detailText}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
