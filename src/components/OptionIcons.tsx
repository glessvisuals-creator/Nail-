import {
  ArtisticDetailId,
  NailFinish,
  NailLength,
  NailShape,
} from '../types/naile';

export function ShapeIcon({ shape }: { shape: NailShape }) {
  const paths: Record<NailShape, string> = {
    almond: 'M9 28 L9 17 C9 9, 13 4, 16 4 C19 4, 23 9, 23 17 L23 28 Z',
    oval: 'M9 28 L9 14 C9 7, 11.5 4, 16 4 C20.5 4, 23 7, 23 14 L23 28 Z',
    square: 'M9 28 L9 6 Q9 5, 10 5 L22 5 Q23 5, 23 6 L23 28 Z',
    coffin: 'M9 28 L9 18 L12.5 5 L19.5 5 L23 18 L23 28 Z',
    stiletto: 'M9 28 L9 19 Q12 10, 16 3 Q20 10, 23 19 L23 28 Z',
  };

  return (
    <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" fill="none" aria-hidden="true">
      <path d={paths[shape]} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path
        d="M11 23 C13 21, 19 21, 21 23"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.45"
      />
    </svg>
  );
}

export function LengthIcon({ length }: { length: NailLength }) {
  const topY: Record<NailLength, number> = {
    short: 14,
    medium: 10,
    long: 6,
    'extra-long': 3,
  };
  const y = topY[length];

  return (
    <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" fill="none" aria-hidden="true">
      {/* Finger bed baseline */}
      <line x1="6" y1="20" x2="26" y2="20" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
      <path
        d={`M11 27 L11 ${y + 5} C11 ${y + 1}, 13.5 ${y}, 16 ${y} C18.5 ${y}, 21 ${y + 1}, 21 ${y + 5} L21 27`}
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <line x1="25" y1={y} x2="25" y2="20" stroke="currentColor" strokeWidth="1.2" strokeDasharray="1.5 1.5" />
    </svg>
  );
}

export function FinishIcon({ finish }: { finish: NailFinish }) {
  switch (finish) {
    case 'glossy':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <path d="M9.5 10.5 C10.8 8.3, 13.2 7.5, 15.5 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="18.2" cy="10.2" r="1" fill="currentColor" />
        </svg>
      );
    case 'matte':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" fill="currentColor" fillOpacity="0.12" />
          <path d="M8 14 H20" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="2 2" />
        </svg>
      );
    case 'chrome':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <path d="M7 18 L18 7" stroke="currentColor" strokeWidth="1.6" />
          <path d="M11 21 L21 11" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.65" />
        </svg>
      );
    case 'pearl':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="14" cy="14" r="5" stroke="currentColor" strokeWidth="1" strokeOpacity="0.6" />
          <circle cx="11.5" cy="11.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'glazed':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <path d="M14 5 V23 M5 14 H23" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.35" />
          <path d="M9.5 9.5 C12 7.5, 16 7.5, 18.5 9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'cat-eye':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <ellipse cx="14" cy="14" rx="2.5" ry="8.5" transform="rotate(30 14 14)" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'glitter':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <path d="M14 7.5 L15.2 12 L19.5 13.2 L15.2 14.4 L14 18.8 L12.8 14.4 L8.5 13.2 L12.8 12 Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="18.5" cy="9.5" r="0.9" fill="currentColor" />
          <circle cx="9.5" cy="18.5" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'liquid':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <path d="M6.5 13 C9 10.5, 12 15.5, 14.5 13 C17 10.5, 19.5 14.5, 21.5 12.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M7.5 17 C10 15, 12.5 18.5, 15 16.5 C17.5 14.5, 19.5 17.5, 21 16" stroke="currentColor" strokeWidth="1.1" strokeOpacity="0.55" strokeLinecap="round" />
        </svg>
      );
    case 'holographic-chrome':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <circle cx="14" cy="14" r="10" stroke="currentColor" strokeWidth="1.3" />
          <path d="M7.5 17.5 C11 12, 16.5 15, 20.5 10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="14" cy="14" r="5" stroke="currentColor" strokeWidth="1" strokeDasharray="2.5 2" strokeOpacity="0.65" />
        </svg>
      );
  }
}

export function DetailIcon({ detail }: { detail: ArtisticDetailId }) {
  switch (detail) {
    case 'minimal-french':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <path d="M8 24 L8 12 C8 6, 11 4, 14 4 C17 4, 20 6, 20 12 L20 24 Z" stroke="currentColor" strokeWidth="1.3" />
          <path d="M8.5 10 Q14 13, 19.5 10" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'chrome-lines':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <path d="M8 24 L8 12 C8 6, 11 4, 14 4 C17 4, 20 6, 20 12 L20 24 Z" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.45" />
          <path d="M10.5 21 L10.5 11 C10.5 7.8, 12.2 6.4, 14 6.4 C15.8 6.4, 17.5 7.8, 17.5 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'small-crystals':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <polygon points="14,5 18.5,14 14,23 9.5,14" stroke="currentColor" strokeWidth="1.3" />
          <line x1="9.5" y1="14" x2="18.5" y2="14" stroke="currentColor" strokeWidth="1" />
          <circle cx="7" cy="20" r="1.2" fill="currentColor" />
          <circle cx="21" cy="20" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'abstract-patterns':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <path d="M6 21 C10 13, 18 16, 22 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M7 10 C12 8, 16 20, 22 18" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6" strokeLinecap="round" />
        </svg>
      );
    case '3d-details':
      return (
        <svg viewBox="0 0 28 28" className="h-5 w-5 shrink-0" fill="none" aria-hidden="true">
          <ellipse cx="14" cy="14" rx="5.5" ry="8.5" stroke="currentColor" strokeWidth="1.3" />
          <path d="M11.5 11 C12 9, 14 8.5, 15.5 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="19" cy="19" r="2" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
  }
}
