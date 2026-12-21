'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'blue' | 'amber' | 'emerald' | 'slate';

const BADGE_STYLES: Record<BadgeTone, string> = {
  blue: 'bg-[#1d4ed8]/10 text-[#0c2348]',
  amber: 'bg-amber-100 text-amber-800',
  emerald: 'bg-emerald-100 text-emerald-800',
  slate: 'bg-slate-100 text-slate-600',
};

interface AdminSectionAccordionProps {
  title: string;
  subtitle: string;
  badge?: string;
  badgeTone?: BadgeTone;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

export function AdminSectionAccordion({
  title,
  subtitle,
  badge,
  badgeTone = 'blue',
  open,
  onToggle,
  children,
}: AdminSectionAccordionProps) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-3xl border bg-white transition-shadow',
        open
          ? 'border-[#1d4ed8]/30 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.14)]'
          : 'border-slate-200 shadow-sm hover:border-slate-300'
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50/70 sm:px-6 sm:py-5"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {title}
            </h2>
            {badge && (
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                  BADGE_STYLES[badgeTone]
                )}
              >
                {badge}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">{subtitle}</p>
        </div>

        <span
          className={cn(
            'shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors',
            open
              ? 'bg-[#0c2348] text-white'
              : 'border border-slate-200 bg-slate-50 text-slate-700'
          )}
        >
          {open ? 'Minimizar' : 'Abrir'}
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-200 bg-slate-50/50 p-4 sm:p-6">
          {children}
        </div>
      )}
    </section>
  );
}
