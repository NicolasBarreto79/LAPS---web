import { useId } from 'react';
import { cn } from '@/lib/utils';

interface BrandIconProps {
  className?: string;
}

export function InstagramBrandIcon({ className }: BrandIconProps) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-5 w-5 shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
          <stop offset="0%" stopColor="#FEDA75" />
          <stop offset="22%" stopColor="#FA7E1E" />
          <stop offset="52%" stopColor="#D62976" />
          <stop offset="78%" stopColor="#962FBF" />
          <stop offset="100%" stopColor="#4F5BD5" />
        </radialGradient>
      </defs>
      <rect width="24" height="24" rx="6" fill={`url(#${gradId})`} />
      <rect x="4.5" y="4.5" width="15" height="15" rx="4.2" stroke="#FFFFFF" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.4" stroke="#FFFFFF" strokeWidth="1.7" />
      <circle cx="16.4" cy="7.6" r="1.05" fill="#FFFFFF" />
    </svg>
  );
}

export function YouTubeBrandIcon({ className }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-5 w-5 shrink-0', className)}
      aria-hidden="true"
    >
      <rect x="1" y="4" width="22" height="16" rx="5" fill="#FF0000" />
      <path d="M10 8.8L16 12L10 15.2V8.8Z" fill="#FFFFFF" />
    </svg>
  );
}

export function FacebookBrandIcon({ className }: BrandIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-5 w-5 shrink-0', className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="11" fill="#1877F2" />
      <path
        d="M15.15 15.32L15.63 12.16H12.6V10.11C12.6 9.25 13.02 8.4 14.38 8.4H15.76V5.71C15.76 5.71 14.51 5.5 13.31 5.5C10.81 5.5 9.18 7.01 9.18 9.75V12.16H6.4V15.32H9.18V22.97C9.74 23.06 10.31 23.1 10.89 23.1C11.47 23.1 12.04 23.06 12.6 22.97V15.32H15.15Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function WhatsAppBrandIcon({
  className,
  inverted = false,
}: BrandIconProps & { inverted?: boolean }) {
  if (inverted) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('h-5 w-5 shrink-0', className)}
        aria-hidden="true"
      >
        <path
          d="M12 1.5C6.21 1.5 1.5 6.21 1.5 12C1.5 13.97 2.05 15.88 3.09 17.53L1.72 22.5L6.83 21.16C8.4 22.02 10.18 22.48 12 22.48C17.79 22.48 22.5 17.77 22.5 11.98C22.5 6.21 17.79 1.5 12 1.5Z"
          fill="#FFFFFF"
        />
        <path
          d="M17.36 14.69C17.07 14.54 15.63 13.84 15.36 13.74C15.1 13.64 14.9 13.59 14.71 13.88C14.51 14.17 13.96 14.84 13.79 15.03C13.62 15.22 13.45 15.25 13.16 15.1C12.87 14.95 11.93 14.65 10.82 13.66C9.96 12.89 9.37 11.94 9.2 11.65C9.03 11.36 9.18 11.2 9.33 11.06C9.46 10.93 9.62 10.72 9.77 10.55C9.91 10.38 9.96 10.26 10.06 10.06C10.16 9.87 10.11 9.7 10.04 9.55C9.96 9.4 9.38 7.97 9.14 7.39C8.9 6.82 8.66 6.9 8.48 6.89C8.31 6.88 8.11 6.88 7.92 6.88C7.72 6.88 7.41 6.95 7.14 7.24C6.87 7.53 6.12 8.24 6.12 9.68C6.12 11.12 7.17 12.51 7.31 12.7C7.46 12.89 9.38 15.86 12.32 17.13C13.02 17.43 13.56 17.61 13.99 17.75C14.69 17.97 15.33 17.94 15.83 17.87C16.39 17.79 17.56 17.16 17.8 16.48C18.04 15.8 18.04 15.22 17.97 15.1C17.9 14.98 17.65 14.84 17.36 14.69Z"
          fill="#25D366"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('h-5 w-5 shrink-0', className)}
      aria-hidden="true"
    >
      <path
        d="M12 1.5C6.21 1.5 1.5 6.21 1.5 12C1.5 13.97 2.05 15.88 3.09 17.53L1.72 22.5L6.83 21.16C8.4 22.02 10.18 22.48 12 22.48C17.79 22.48 22.5 17.77 22.5 11.98C22.5 6.21 17.79 1.5 12 1.5Z"
        fill="#25D366"
      />
      <path
        d="M17.36 14.69C17.07 14.54 15.63 13.84 15.36 13.74C15.1 13.64 14.9 13.59 14.71 13.88C14.51 14.17 13.96 14.84 13.79 15.03C13.62 15.22 13.45 15.25 13.16 15.1C12.87 14.95 11.93 14.65 10.82 13.66C9.96 12.89 9.37 11.94 9.2 11.65C9.03 11.36 9.18 11.2 9.33 11.06C9.46 10.93 9.62 10.72 9.77 10.55C9.91 10.38 9.96 10.26 10.06 10.06C10.16 9.87 10.11 9.7 10.04 9.55C9.96 9.4 9.38 7.97 9.14 7.39C8.9 6.82 8.66 6.9 8.48 6.89C8.31 6.88 8.11 6.88 7.92 6.88C7.72 6.88 7.41 6.95 7.14 7.24C6.87 7.53 6.12 8.24 6.12 9.68C6.12 11.12 7.17 12.51 7.31 12.7C7.46 12.89 9.38 15.86 12.32 17.13C13.02 17.43 13.56 17.61 13.99 17.75C14.69 17.97 15.33 17.94 15.83 17.87C16.39 17.79 17.56 17.16 17.8 16.48C18.04 15.8 18.04 15.22 17.97 15.1C17.9 14.98 17.65 14.84 17.36 14.69Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
