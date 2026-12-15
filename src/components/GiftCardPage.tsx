import { useState } from 'react';
import { ArrowLeft, Check, Copy, Gift, Sparkles } from 'lucide-react';
import { AmbianceMode, PerNailConfigs, SkinToneId } from '../types/naile';
import {
  DETAIL_OPTIONS,
  FINISH_OPTIONS,
  LENGTH_OPTIONS,
  SHAPE_OPTIONS,
  resolveColorHex,
  resolveColorLabel,
} from '../data/naileData';
import { HandStage3D } from './HandStage3D';
import { buildGiftShareUrl } from '../utils/giftLink';
import { playCrystalClick } from '../utils/crystalSound';

interface GiftCardPageProps {
  perNailConfigs: PerNailConfigs;
  ambiance: AmbianceMode;
  skinTone: SkinToneId;
  initialTitle: string;
  initialMessage: string;
  onChangeTitle: (title: string) => void;
  onChangeMessage: (message: string) => void;
  onBackToStudio: () => void;
}

export function GiftCardPage({
  perNailConfigs,
  ambiance,
  skinTone,
  initialTitle,
  initialMessage,
  onChangeTitle,
  onChangeMessage,
  onBackToStudio,
}: GiftCardPageProps) {
  const [copied, setCopied] = useState(false);

  const primaryConfig = perNailConfigs.middle;
  const shapeLabel =
    SHAPE_OPTIONS.find((s) => s.id === primaryConfig.shape)?.label ?? primaryConfig.shape;
  const lengthLabel =
    LENGTH_OPTIONS.find((l) => l.id === primaryConfig.length)?.label ?? primaryConfig.length;
  const finishLabel =
    FINISH_OPTIONS.find((f) => f.id === primaryConfig.finish)?.label ?? primaryConfig.finish;
  const colorLabel = resolveColorLabel(primaryConfig);
  const colorHex = resolveColorHex(primaryConfig, skinTone);
  const detailLabels = DETAIL_OPTIONS.filter((d) =>
    primaryConfig.details.includes(d.id)
  ).map((d) => d.label);

  const displayTitle = initialTitle.trim() || `${colorLabel} ${shapeLabel}`;

  const handleCopyLink = async () => {
    playCrystalClick();
    const shareUrl = buildGiftShareUrl({
      title: displayTitle,
      message: initialMessage,
      ambiance,
      skinTone,
      config: primaryConfig,
    });

    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 2600);
  };

  return (
    <section className="mx-auto max-w-[1200px] px-6 py-10 sm:px-10 lg:py-16">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#332522]/12 pb-6">
        <button
          type="button"
          onClick={() => {
            playCrystalClick();
            onBackToStudio();
          }}
          className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#332522]/75 transition-colors hover:text-[#332522] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Studio</span>
        </button>

        <div className="inline-flex items-center gap-2 text-xs tracking-[0.18em] uppercase text-[#332522]/65">
          <Gift className="h-3.5 w-3.5 text-[#B7A184]" aria-hidden="true" />
          <span>NAILÉ Couture Gift Card</span>
        </div>
      </div>

      {/* Elevated Gift Card Showcase */}
      <div className="border border-[#332522]/18 bg-[#FAF7F2] shadow-[0_24px_60px_-28px_rgba(51,37,34,0.18)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live 3D Look on the Gift Card */}
          <div className="lg:col-span-6">
            <HandStage3D
              perNailConfigs={perNailConfigs}
              selectedFinger="all"
              ambiance={ambiance}
              skinTone={skinTone}
              compact
              className="h-full border-0"
            />
          </div>

          {/* Right: Editorial Gift Card Face + Personal Note Controls */}
          <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between border-b border-[#332522]/10 pb-4">
                <span className="font-editorial text-lg tracking-[0.18em] text-[#332522]">
                  NAILÉ
                </span>
                <span className="text-[11px] tracking-[0.16em] uppercase text-[#B7A184]">
                  Bespoke Gift Edition
                </span>
              </div>

              <div className="mt-6">
                <p className="text-[11px] tracking-[0.18em] uppercase text-[#332522]/60">
                  Selected Signature Set
                </p>
                <h1 className="mt-1.5 font-editorial text-3xl text-[#332522] sm:text-4xl">
                  {displayTitle}
                </h1>
              </div>

              {/* Look Specification Pill Strip (plain editorial borders, no rounded pills) */}
              <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#332522]/10 py-4 text-xs">
                <div>
                  <span className="text-[#332522]/55">Shape &amp; Length</span>
                  <p className="mt-0.5 font-medium text-[#332522]">
                    {shapeLabel} · {lengthLabel}
                  </p>
                </div>
                <div>
                  <span className="text-[#332522]/55">Shade &amp; Finish</span>
                  <p className="mt-0.5 flex items-center gap-1.5 font-medium text-[#332522]">
                    <span
                      className="inline-block h-3 w-3 shrink-0 border border-[#332522]/25"
                      style={{ backgroundColor: colorHex }}
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {colorLabel} · {finishLabel}
                    </span>
                  </p>
                </div>
                {detailLabels.length > 0 && (
                  <div className="col-span-2">
                    <span className="text-[#332522]/55">Artistry</span>
                    <p className="mt-0.5 font-medium text-[#332522]">
                      {detailLabels.join(' · ')}
                    </p>
                  </div>
                )}
              </div>

              {/* Live Card Message Preview */}
              {initialMessage.trim() && (
                <div className="mt-5 border-l-2 border-[#B7A184] bg-[#F5F0E9] px-4 py-3">
                  <p className="font-editorial text-lg italic leading-relaxed text-[#332522] whitespace-pre-wrap">
                    “{initialMessage.trim()}”
                  </p>
                </div>
              )}

              {/* Message & Title Inputs */}
              <div className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="gift-look-title"
                    className="block text-[11px] tracking-[0.14em] uppercase text-[#332522]/65"
                  >
                    Gift Title
                  </label>
                  <input
                    id="gift-look-title"
                    type="text"
                    value={initialTitle}
                    onChange={(e) => onChangeTitle(e.target.value)}
                    maxLength={50}
                    placeholder={displayTitle}
                    className="mt-1.5 w-full border border-[#332522]/20 bg-[#F5F0E9] px-3.5 py-2 text-sm text-[#332522] placeholder:text-[#332522]/40 focus:border-[#332522] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="gift-personal-message"
                      className="block text-[11px] tracking-[0.14em] uppercase text-[#332522]/65"
                    >
                      Personal Message
                    </label>
                    <span className="text-[11px] tabular-nums text-[#332522]/45">
                      {initialMessage.length}/220
                    </span>
                  </div>
                  <textarea
                    id="gift-personal-message"
                    rows={3}
                    value={initialMessage}
                    onChange={(e) => onChangeMessage(e.target.value)}
                    maxLength={220}
                    placeholder="Write a personal note to accompany this nail look..."
                    className="mt-1.5 w-full resize-none border border-[#332522]/20 bg-[#F5F0E9] px-3.5 py-2.5 text-sm text-[#332522] placeholder:text-[#332522]/45 focus:border-[#332522] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Actions: Copy Link + Customize */}
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#332522]/10 pt-5">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex flex-1 items-center justify-center gap-2 bg-[#332522] px-6 py-3 text-xs tracking-[0.16em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Link copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>Copy link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  playCrystalClick();
                  onBackToStudio();
                }}
                className="inline-flex items-center gap-2 border border-[#332522]/25 px-5 py-3 text-xs tracking-[0.14em] uppercase text-[#332522] transition-colors hover:border-[#332522] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Edit Look</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
