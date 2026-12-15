import { useEffect, useState } from 'react';
import { EditorialImage } from './EditorialImage';

interface OpeningExperienceProps {
  onEnter: () => void;
}

export function OpeningExperience({ onEnter }: OpeningExperienceProps) {
  const [exiting, setExiting] = useState(false);

  const handleEnter = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onEnter();
    }, 450);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exiting) {
        setExiting(true);
        window.setTimeout(() => {
          onEnter();
        }, 450);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exiting, onEnter]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#2A201B] text-[#F5F0E9] transition-opacity duration-500 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="NAILÉ Opening Campaign"
    >
      {/* Background Campaign Key Visual */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="h-full w-full animate-slow-zoom">
          <EditorialImage
            src="/assets/aistudio/IMG_7791_clean_v2.JPG"
            alt="NAILÉ — The Art of Nails campaign visual"
            aspectClassName="h-full w-full bg-[#2A201B]"
            className="object-contain md:object-cover object-center"
            fallbackTitle="NAILÉ — The Art of Nails"
            priority
          />
        </div>
      </div>

      {/* Interactive Enter Overlay aligned with visual affordance */}
      <button
        type="button"
        onClick={handleEnter}
        aria-label="Enter NAILÉ Experience"
        className="relative z-10 h-full w-full cursor-pointer bg-transparent focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-[#F5F0E9]"
      >
        <span className="sr-only">Enter Experience</span>
      </button>
    </div>
  );
}
