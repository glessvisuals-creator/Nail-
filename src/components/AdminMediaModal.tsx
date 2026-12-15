import { useEffect, useRef, useState } from 'react';
import { Film, RotateCcw, Upload, X } from 'lucide-react';
import { HeroVideoMeta } from '../utils/heroVideoStore';
import { CAMPAIGN_IMAGES } from '../data/naileData';
import { playCrystalClick } from '../utils/crystalSound';

interface AdminMediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  heroVideoUrl: string | null;
  heroVideoMeta: HeroVideoMeta | null;
  onUploadVideo: (file: File) => Promise<void>;
  onClearVideo: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AdminMediaModal({
  isOpen,
  onClose,
  heroVideoUrl,
  heroVideoMeta,
  onUploadVideo,
  onClearVideo,
}: AdminMediaModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setErrorMessage('Please select a video file (MP4, WebM, or MOV).');
      return;
    }

    setErrorMessage('');
    setIsSaving(true);
    try {
      await onUploadVideo(file);
      playCrystalClick();
    } catch {
      setErrorMessage('Unable to store this video in the browser. Please try a smaller MP4 or WebM clip.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    setErrorMessage('');
    setIsSaving(true);
    try {
      await onClearVideo();
      playCrystalClick();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231916]/72 p-4 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Atelier Admin — Hero Background Video"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl border border-oak surface-linen p-6 text-[#332522] shadow-2xl sm:p-9"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close admin panel"
          className="absolute top-4 right-4 inline-flex h-10 w-10 items-center justify-center border border-oak bg-[#FAF6F0] text-[#332522] transition-colors hover:bg-[#332522] hover:text-[#F5F0E9] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="text-xs tracking-[0.2em] uppercase text-[#332522]/60">
          Atelier Admin · Hero Media
        </p>
        <h2 className="mt-2 font-editorial text-3xl text-[#332522] sm:text-4xl">
          Home Background Video
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#332522]/75">
          Upload a slow-moving video of hands for the full-screen Home hero. Until a custom clip is added, NAILÉ plays a soft cinematic placeholder automatically.
        </p>

        {/* Live Preview */}
        <div className="mt-6 border border-oak bg-[#241A17]">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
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
              <div className="relative h-full w-full overflow-hidden">
                <img
                  src={CAMPAIGN_IMAGES.heroHands}
                  alt="Soft cinematic placeholder showing sculptural hands"
                  className="h-full w-full object-cover animate-cinematic-drift opacity-85"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1E1411]/75 via-[#1E1411]/25 to-transparent" />
              </div>
            )}

            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 bg-[#1E1411]/72 px-3.5 py-2 text-xs text-[#F5F0E9]">
              <span className="inline-flex items-center gap-2 truncate">
                <Film className="h-3.5 w-3.5 shrink-0 text-[#D7C0A3]" />
                {heroVideoUrl && heroVideoMeta
                  ? `${heroVideoMeta.fileName} · ${formatBytes(heroVideoMeta.sizeBytes)}`
                  : 'Cinematic Placeholder Active (Slow-Motion Hands Study)'}
              </span>
              <span className="shrink-0 text-[11px] tracking-[0.14em] uppercase text-[#D7C0A3]">
                {heroVideoUrl ? 'Custom Loop' : 'Default'}
              </span>
            </div>
          </div>
        </div>

        {/* Upload Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`mt-5 border border-dashed p-6 text-center transition-colors ${
            isDragging
              ? 'border-[#332522] surface-travertine'
              : 'border-oak bg-[#FAF6F0]/80'
          }`}
        >
          <input
            ref={inputRef}
            id="naile-hero-video-upload"
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="sr-only"
          />

          <label
            htmlFor="naile-hero-video-upload"
            className="flex flex-col items-center gap-2.5 cursor-pointer"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center border border-oak surface-oak text-[#332522]">
              <Upload className="h-4 w-4" />
            </span>
            <span className="text-sm font-medium text-[#332522]">
              {isSaving ? 'Preparing looping video…' : 'Upload Hero Video (MP4, WebM, MOV)'}
            </span>
            <span className="text-xs text-[#332522]/65">
              Drag a clip here or click to choose a file — plays muted, looped, and full-screen
            </span>
          </label>
        </div>

        {errorMessage && (
          <p className="mt-3 text-xs text-[#7B2E2E]" role="alert">
            {errorMessage}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-oak pt-5">
          {heroVideoUrl ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleReset}
              className="inline-flex items-center gap-2 border border-oak px-4 py-2.5 text-xs tracking-[0.14em] uppercase text-[#332522] transition-colors hover:bg-[#EFE7DC] disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restore Cinematic Placeholder</span>
            </button>
          ) : (
            <span className="text-xs text-[#332522]/60">
              Stored locally in your browser session &amp; reloads
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="bg-[#332522] px-6 py-2.5 text-xs tracking-[0.16em] uppercase text-[#F5F0E9] transition-colors hover:bg-[#493632] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
