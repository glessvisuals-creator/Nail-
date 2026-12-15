import { useState } from 'react';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  fallbackTitle?: string;
  priority?: boolean;
}

export function EditorialImage({
  src,
  alt,
  className = '',
  aspectClassName = '',
  fallbackTitle = 'NAILÉ Atelier Study',
  priority = false,
}: EditorialImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#EFE7DC] via-[#D8C8B8]/70 to-[#C6A3A0]/40 border border-[#332522]/10 ${aspectClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex flex-col items-center gap-3 px-6 text-center">
          <svg
            width="44"
            height="64"
            viewBox="0 0 44 64"
            fill="none"
            aria-hidden="true"
            className="text-[#332522]/50"
          >
            <path
              d="M22 4C12 4 8 18 8 36C8 50 14 60 22 60C30 60 36 50 36 36C36 18 32 4 22 4Z"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <path
              d="M12 24C15 21 29 21 32 24"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.6"
            />
          </svg>
          <span className="font-editorial text-lg tracking-wide text-[#332522]/80">
            {fallbackTitle}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#EAE2D7] ${aspectClassName}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setHasError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    </div>
  );
}
