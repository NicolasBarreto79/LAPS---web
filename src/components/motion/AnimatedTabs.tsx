'use client';

import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface AnimatedTabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface AnimatedTabsProps<T extends string> {
  options: Array<AnimatedTabOption<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function AnimatedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  className,
  size = 'md',
}: AnimatedTabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-slate-200/90 bg-slate-100 p-1.5 shadow-sm',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative inline-flex items-center gap-2 rounded-xl font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40',
              size === 'sm' ? 'px-2.5 py-1.5 text-[11px] sm:px-3 sm:text-xs' : 'px-3 py-1.5 text-xs sm:px-4 sm:py-2 sm:text-sm',
              active ? 'text-white' : 'text-slate-600 hover:text-slate-950'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] shadow-sm"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
            {typeof opt.count === 'number' && (
              <span
                className={cn(
                  'relative z-10 rounded-md px-1.5 py-0.5 text-[11px] tabular-nums',
                  active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                )}
              >
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
