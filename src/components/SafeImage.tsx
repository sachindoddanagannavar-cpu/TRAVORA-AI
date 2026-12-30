import { useState } from 'react';
import { Compass } from 'lucide-react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({ src, alt, className = '', fallbackTitle }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#161F33] via-[#111827] to-[#0B1120] text-[#94A3B8] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Compass className="h-8 w-8 text-[#3B82F6]/60 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide text-[#CBD5E1] px-4 text-center truncate max-w-full">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
