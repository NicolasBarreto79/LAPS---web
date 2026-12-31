'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { resetSiteContent, saveSiteContent } from '@/lib/repository';
import { cn } from '@/lib/utils';
import type { SiteContentSettings } from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-500/60 bg-[#0d1422] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm';

const LABEL_CLASS =
  'mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-300';

interface AdminSiteContentManagerProps {
  onFlash: (message: string) => void;
}

export function AdminSiteContentManager({ onFlash }: AdminSiteContentManagerProps) {
  const { data, refresh } = useLapsStore();
  const [draft, setDraft] = useState<SiteContentSettings>(() => ({
    ...data.siteContent,
  }));
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    if (!isDirty) {
      setDraft({ ...data.siteContent });
    }
  }, [data.siteContent, isDirty]);

  const updateField = <K extends keyof SiteContentSettings>(
    key: K,
    value: SiteContentSettings[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setIsDirty(true);
  };

  const handleApplySeasonToTexts = () => {
    const clean = draft.currentSeason.trim().toUpperCase();
    if (!clean) return;
    const seasonDigits = clean.replace(/\D/g, '');
    setDraft((prev) => ({
      ...prev,
      currentSeason: clean,
      tickerSeasonText: seasonDigits
        ? `Temporada ${seasonDigits} en curso · rFactor y Automobilista`
        : `${clean} en curso · rFactor y Automobilista`,
      registrationBadge: `Temporada ${clean} · Inscripciones abiertas`,
    }));
    setIsDirty(true);
    onFlash(`Temporada ${clean} aplicada en la cinta y etiqueta de inscripción. Tocá "Guardar textos".`);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const { saved } = saveSiteContent({
      ...draft,
      currentSeason: draft.currentSeason.trim().toUpperCase() || data.siteContent.currentSeason,
    });
    await refresh();
    setIsDirty(false);
    onFlash(
      saved
        ? 'Textos y temporada actualizados en la web.'
        : 'No se pudo guardar en el almacenamiento local.'
    );
  };

  const handleRestore = async () => {
    const defaults = resetSiteContent();
    setDraft({ ...defaults });
    await refresh();
    setIsDirty(false);
    onFlash('Se restauraron los textos originales de la web.');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-300">
          Actualizá estos textos cada vez que arranca una temporada nueva.
        </p>
        {isDirty && (
          <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
            Cambios sin guardar
          </span>
        )}
      </div>

      {/* Bloque 1: Temporada y barra superior */}
      <div className="space-y-3 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4">
        <h3 className="text-sm font-bold text-slate-50">
          Temporada y barra superior
        </h3>

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label htmlFor="sc-current-season" className={LABEL_CLASS}>
              Temporada actual
            </label>
            <div className="flex gap-2">
              <input
                id="sc-current-season"
                value={draft.currentSeason}
                onChange={(e) =>
                  updateField('currentSeason', e.target.value.toUpperCase())
                }
                placeholder="Ej. T58"
                className={cn(INPUT_CLASS, 'flex-1')}
              />
              <button
                type="button"
                onClick={handleApplySeasonToTexts}
                className="shrink-0 rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-3 py-2 text-xs font-bold text-sky-200 transition-colors hover:bg-[#38bdf8]/30 hover:text-white"
              >
                Aplicar
              </button>
            </div>
          </div>

          <div className="sm:col-span-8">
            <label htmlFor="sc-ticker-text" className={LABEL_CLASS}>
              Texto cinta superior (EN VIVO)
            </label>
            <input
              id="sc-ticker-text"
              value={draft.tickerSeasonText}
              onChange={(e) => updateField('tickerSeasonText', e.target.value)}
              placeholder="Ej. Temporada 58 en curso · rFactor y Automobilista"
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-12">
            <label htmlFor="sc-livetiming-url" className={LABEL_CLASS}>
              Link de Live Timing
            </label>
            <input
              id="sc-livetiming-url"
              type="text"
              value={draft.liveTimingUrl}
              onChange={(e) => updateField('liveTimingUrl', e.target.value)}
              placeholder="http://..."
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </div>

      {/* Bloque 2: Títulos y textos de la portada (Inicio) */}
      <div className="space-y-4 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-4">
        <h3 className="text-sm font-bold text-slate-50">
          Títulos y textos de la portada (Inicio)
        </h3>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="sc-hero-title" className={LABEL_CLASS}>
              Título carrusel
            </label>
            <input
              id="sc-hero-title"
              value={draft.heroTitle}
              onChange={(e) => updateField('heroTitle', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="sc-hero-subtitle" className={LABEL_CLASS}>
              Subtítulo carrusel
            </label>
            <input
              id="sc-hero-subtitle"
              value={draft.heroSubtitle}
              onChange={(e) => updateField('heroSubtitle', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="sc-reg-section-title" className={LABEL_CLASS}>
              Título sección inscripciones
            </label>
            <input
              id="sc-reg-section-title"
              value={draft.registrationSectionTitle}
              onChange={(e) =>
                updateField('registrationSectionTitle', e.target.value)
              }
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="sc-reg-section-subtitle" className={LABEL_CLASS}>
              Subtítulo sección inscripciones
            </label>
            <input
              id="sc-reg-section-subtitle"
              value={draft.registrationSectionSubtitle}
              onChange={(e) =>
                updateField('registrationSectionSubtitle', e.target.value)
              }
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="sc-reg-badge" className={LABEL_CLASS}>
              Etiqueta card inscripción
            </label>
            <input
              id="sc-reg-badge"
              value={draft.registrationBadge}
              onChange={(e) => updateField('registrationBadge', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="sc-reg-card-title" className={LABEL_CLASS}>
              Título card inscripción
            </label>
            <input
              id="sc-reg-card-title"
              value={draft.registrationCardTitle}
              onChange={(e) =>
                updateField('registrationCardTitle', e.target.value)
              }
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="sc-reg-card-desc" className={LABEL_CLASS}>
              Texto card inscripción
            </label>
            <input
              id="sc-reg-card-desc"
              value={draft.registrationCardDescription}
              onChange={(e) =>
                updateField('registrationCardDescription', e.target.value)
              }
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="sc-reg-cta" className={LABEL_CLASS}>
              Texto botón principal
            </label>
            <input
              id="sc-reg-cta"
              value={draft.registrationCtaLabel}
              onChange={(e) =>
                updateField('registrationCtaLabel', e.target.value)
              }
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="sc-yt-title" className={LABEL_CLASS}>
              Título sección YouTube
            </label>
            <input
              id="sc-yt-title"
              value={draft.youtubeTitle}
              onChange={(e) => updateField('youtubeTitle', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="sc-yt-subtitle" className={LABEL_CLASS}>
              Subtítulo sección YouTube
            </label>
            <input
              id="sc-yt-subtitle"
              value={draft.youtubeSubtitle}
              onChange={(e) => updateField('youtubeSubtitle', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="sc-lt-title" className={LABEL_CLASS}>
              Título Tiempos en vivo
            </label>
            <input
              id="sc-lt-title"
              value={draft.liveTimingTitle}
              onChange={(e) => updateField('liveTimingTitle', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="sc-lt-subtitle" className={LABEL_CLASS}>
              Subtítulo Tiempos en vivo
            </label>
            <input
              id="sc-lt-subtitle"
              value={draft.liveTimingSubtitle}
              onChange={(e) => updateField('liveTimingSubtitle', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="sc-lt-headline" className={LABEL_CLASS}>
              Frase destacada Tiempos en vivo
            </label>
            <input
              id="sc-lt-headline"
              value={draft.liveTimingHeadline}
              onChange={(e) => updateField('liveTimingHeadline', e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </div>

      {/* Barra inferior */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => void handleRestore()}
          className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
        >
          Restaurar originales
        </button>
        <button
          type="submit"
          className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110"
        >
          Guardar textos
        </button>
      </div>
    </form>
  );
}
