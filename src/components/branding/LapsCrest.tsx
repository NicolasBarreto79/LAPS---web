import { cn } from '@/lib/utils';

interface LapsCrestProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  className?: string;
}

const IMG_CLASSES: Record<NonNullable<LapsCrestProps['size']>, string> = {
  sm: 'h-8 sm:h-9',
  md: 'h-10 sm:h-12',
  lg: 'h-16 sm:h-20',
  hero: 'h-24 sm:h-32 md:h-36',
};

export function LapsCrest({ size = 'md', className }: LapsCrestProps) {
  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center select-none', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/laps-logo.png"
        alt="L.A.P.S. - Liga Argentina de Pilotos de Simuladores"
        className={cn(
          'w-auto object-contain drop-shadow-[0_4px_10px_rgba(15,23,42,0.14)]',
          IMG_CLASSES[size]
        )}
        decoding="async"
      />
    </span>
  );
}
