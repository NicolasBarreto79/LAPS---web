'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'blue' | 'amber' | 'emerald' | 'slate';

const BADGE_STYLES: Record<BadgeTone, string> = {
  blue: 'border border-[#38bdf8]/35 bg-[#38bdf8]/15 text-sky-200',
  amber: 'border border-amber-400/35 bg-amber-500/15 text-amber-200',
  emerald: 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  slate: 'border border-slate-500/40 bg-slate-700/60 text-slate-200',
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
        'overflow-hidden rounded-3xl border bg-[#162033] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)] transition-colors',
        open
          ? 'border-[#38bdf8]/60'
          : 'border-slate-500/45 hover:border-slate-400/60'
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#1a263d] sm:px-6 sm:py-5"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-slate-50 sm:text-xl">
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
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">{subtitle}</p>
        </div>

        <span
          className={cn(
            'shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors',
            open
              ? 'bg-[#1d4ed8] text-white'
              : 'border border-slate-500/50 bg-[#1f2d45] text-slate-100'
          )}
        >
          {open ? 'Minimizar' : 'Abrir'}
        </span>
      </button>

      {open && (
        <div className="border-t border-slate-600/50 bg-[#111928] p-4 sm:p-6">
          {children}
        </div>
      )}
    </section>
  );
}
