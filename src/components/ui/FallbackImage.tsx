import { useState } from 'react';
import { Package } from 'lucide-react';

interface FallbackImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  eager?: boolean;
}

export function FallbackImage({
  src,
  alt,
  className = '',
  fallbackLabel,
  eager = false,
}: FallbackImageProps) {
  const [failed, setFailed] = useState(false);

  const isSafeSrc =
    src &&
    (src.startsWith('/') ||
      src.startsWith('https://') ||
      src.startsWith('http://') ||
      src.startsWith('blob:'));

  if (!isSafeSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-stone-100 via-slate-100 to-stone-200 text-slate-500 ${className}`}
      >
        <Package className="h-8 w-8 text-slate-400" aria-hidden="true" />
        {fallbackLabel && (
          <span className="mt-2 max-w-[80%] truncate px-3 text-xs font-medium text-slate-500">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
