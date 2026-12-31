'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { YouTubeBrandIcon } from '@/components/branding/SocialIcons';
import { LEAGUE_CONFIG } from '@/config/league';
import { saveHomeBanners, updateFeaturedYoutubeUrl } from '@/lib/repository';
import { cn, compressImageToDataUrl } from '@/lib/utils';
import type { HomeBannerSlide } from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-500/60 bg-[#0d1422] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm';

const LINK_OPTIONS = [
  { href: '/campeonatos', label: 'Ver campeonatos', optionLabel: 'Campeonatos (/campeonatos)' },
  { href: '/calendario', label: 'Ver calendario', optionLabel: 'Calendario (/calendario)' },
  { href: '/live-timing', label: 'Ver Live Timing', optionLabel: 'Live Timing (/live-timing)' },
  { href: '/inscripcion', label: 'Inscribirme ahora', optionLabel: 'Inscripción (/inscripcion)' },
  { href: '/estadisticas', label: 'Ver estadísticas', optionLabel: 'Estadísticas (/estadisticas)' },
  { href: '', label: '', optionLabel: 'Sin botón' },
] as const;

interface AdminHomeBannersManagerProps {
  onFlash: (message: string) => void;
}

export function AdminHomeBannersManager({ onFlash }: AdminHomeBannersManagerProps) {
  const { data, refresh } = useLapsStore();

  const [draftBanners, setDraftBanners] = useState<HomeBannerSlide[]>(() =>
    structuredClone(data.homeBanners)
  );
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // YouTube
  const [ytInput, setYtInput] = useState(data.featuredYoutubeUrl || '');

  useEffect(() => {
    if (!isDirty) {
      setDraftBanners(structuredClone(data.homeBanners));
    }
  }, [data.homeBanners, isDirty]);

  useEffect(() => {
    setYtInput(data.featuredYoutubeUrl || '');
  }, [data.featuredYoutubeUrl]);

  const updateSlide = (id: string, patch: Partial<HomeBannerSlide>) => {
    setDraftBanners((prev) =>
      prev.map((slide) => (slide.id === id ? { ...slide, ...patch } : slide))
    );
    setIsDirty(true);
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftBanners.length) return;
    setDraftBanners((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
    setIsDirty(true);
  };

  const removeSlide = (id: string) => {
    setDraftBanners((prev) => prev.filter((slide) => slide.id !== id));
    setIsDirty(true);
  };

  const handleReplaceImage = async (id: string, file: File) => {
    setUploadingId(id);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (!dataUrl) return;
      updateSlide(id, { imageUrl: dataUrl });
      onFlash('Imagen reemplazada. Recordá tocar "Guardar banners".');
    } finally {
      setUploadingId(null);
    }
  };

  const handleAddBannerFile = async (file: File) => {
    setUploadingId('new');
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (!dataUrl) return;
      const label = newTitle.trim() || `Banner ${draftBanners.length + 1}`;
      const newSlide: HomeBannerSlide = {
        id: `banner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: label,
        imageUrl: dataUrl,
        alt: label,
        linkHref: '/campeonatos',
        linkLabel: 'Ver campeonatos',
      };
      setDraftBanners((prev) => [...prev, newSlide]);
      setNewTitle('');
      setIsDirty(true);
      onFlash('Banner agregado. Tocá "Guardar banners" para publicarlo en Inicio.');
    } finally {
      setUploadingId(null);
    }
  };

  const handleAddBannerUrl = () => {
    const clean = newUrl.trim();
    if (!clean) return;
    const label = newTitle.trim() || `Banner ${draftBanners.length + 1}`;
    const newSlide: HomeBannerSlide = {
      id: `banner-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: label,
      imageUrl: clean,
      alt: label,
      linkHref: '/campeonatos',
      linkLabel: 'Ver campeonatos',
    };
    setDraftBanners((prev) => [...prev, newSlide]);
    setNewTitle('');
    setNewUrl('');
    setIsDirty(true);
    onFlash('Banner agregado. Tocá "Guardar banners" para publicarlo en Inicio.');
  };

  const handleSaveBanners = async () => {
    const { saved } = saveHomeBanners(draftBanners);
    await refresh();
    setIsDirty(false);
    onFlash(
      saved
        ? 'Banners de Inicio guardados y actualizados en portada.'
        : 'Almacenamiento local lleno. Probá imágenes más livianas o URLs.'
    );
  };

  const handleRestoreDefaults = async () => {
    const defaults = structuredClone(LEAGUE_CONFIG.homeBanners);
    setDraftBanners(defaults);
    const { saved } = saveHomeBanners(defaults);
    await refresh();
    setIsDirty(false);
    onFlash(
      saved
        ? 'Se restauraron los banners originales.'
        : 'No se pudo restaurar los banners.'
    );
  };

  const handleSaveYouTube = async (e: FormEvent) => {
    e.preventDefault();
    updateFeaturedYoutubeUrl(ytInput);
    await refresh();
    onFlash(
      ytInput.trim()
        ? 'Video de YouTube actualizado en Inicio.'
        : 'Se quitó el video destacado.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Sección A: Carrusel principal de Inicio */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-50">
              Carrusel principal de Inicio
            </h3>
            <p className="text-xs text-slate-400">
              Formatos panorámicos (16:9). Cambiá imágenes, títulos, orden o botón.
            </p>
          </div>
          {isDirty && (
            <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
              Cambios sin guardar
            </span>
          )}
        </div>

        {draftBanners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-500/60 bg-[#1a253a] p-6 text-center text-xs text-slate-400">
            No hay banners configurados. Agregá una imagen abajo o restaurá los originales.
          </div>
        ) : (
          <div className="space-y-3">
            {draftBanners.map((slide, idx) => (
              <div
                key={slide.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-3.5 sm:flex-row sm:items-center"
              >
                <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl border border-slate-600/50 bg-[#0d1422] sm:w-44">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.imageUrl}
                    alt={slide.alt || slide.title}
                    className="h-full w-full object-cover object-center"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={slide.title}
                      onChange={(e) =>
                        updateSlide(slide.id, {
                          title: e.target.value,
                          alt: e.target.value,
                        })
                      }
                      placeholder="Título del banner"
                      className={INPUT_CLASS}
                    />
                    <select
                      aria-label={`Destino del botón para ${slide.title}`}
                      value={slide.linkHref ?? ''}
                      onChange={(e) => {
                        const chosen = LINK_OPTIONS.find(
                          (o) => o.href === e.target.value
                        );
                        updateSlide(slide.id, {
                          linkHref: chosen?.href ?? '',
                          linkLabel: chosen?.label ?? '',
                        });
                      }}
                      className={INPUT_CLASS}
                    >
                      {LINK_OPTIONS.map((opt) => (
                        <option key={opt.optionLabel} value={opt.href}>
                          {opt.optionLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-3 py-1.5 text-xs font-bold text-sky-200 transition-colors hover:bg-[#38bdf8]/30 hover:text-white">
                      <span>
                        {uploadingId === slide.id ? 'Procesando...' : 'Cambiar imagen'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingId === slide.id}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleReplaceImage(slide.id, file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSlide(idx, -1)}
                      className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58] disabled:opacity-40"
                    >
                      Subir
                    </button>
                    <button
                      type="button"
                      disabled={idx === draftBanners.length - 1}
                      onClick={() => moveSlide(idx, 1)}
                      className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58] disabled:opacity-40"
                    >
                      Bajar
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar banner ${slide.title}`}
                      onClick={() => removeSlide(slide.id)}
                      className="ml-auto rounded-xl border border-red-400/40 bg-red-500/15 p-1.5 text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Agregar nuevo banner */}
        <div className="space-y-2.5 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
            Agregar nuevo banner
          </p>
          <div className="grid gap-2 sm:grid-cols-12">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Título opcional"
              className={cn(INPUT_CLASS, 'sm:col-span-4')}
            />
            <input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="URL de imagen (/images/...)"
              className={cn(INPUT_CLASS, 'sm:col-span-5')}
            />
            <div className="flex gap-2 sm:col-span-3">
              <button
                type="button"
                onClick={handleAddBannerUrl}
                className="flex-1 rounded-xl border border-[#38bdf8]/35 bg-[#1e3a5f] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#254975]"
              >
                Agregar
              </button>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:brightness-110">
            <span>{uploadingId === 'new' ? 'Procesando...' : 'Subir imagen'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploadingId === 'new'}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleAddBannerFile(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {/* Acciones de guardado del carrusel */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleRestoreDefaults()}
            className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
          >
            Restaurar originales
          </button>
          <button
            type="button"
            onClick={() => void handleSaveBanners()}
            className="rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110"
          >
            Guardar banners
          </button>
        </div>
      </div>

      {/* Divisor limpio */}
      <div className="border-t border-slate-600/50 pt-5">
        <h3 className="text-sm font-bold text-slate-50">
          Video destacado de YouTube
        </h3>
        <p className="mt-0.5 text-xs text-slate-400">
          Pegá el link de transmisión o carrera destacada para mostrar en Inicio.
        </p>

        <form
          onSubmit={handleSaveYouTube}
          className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <YouTubeBrandIcon className="h-6 w-6 shrink-0" />
          <input
            type="text"
            value={ytInput}
            onChange={(e) => setYtInput(e.target.value)}
            placeholder="Pegá el link de YouTube (ej. https://www.youtube.com/watch?v=...)"
            className={cn(INPUT_CLASS, 'flex-1')}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2.5 text-xs font-bold text-white sm:flex-none"
            >
              Guardar
            </button>
            {ytInput && (
              <button
                type="button"
                onClick={async () => {
                  setYtInput('');
                  updateFeaturedYoutubeUrl('');
                  await refresh();
                  onFlash('Se limpió el link de YouTube.');
                }}
                className="flex-1 rounded-xl border border-slate-500/50 bg-[#1f2d45] px-3.5 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58] sm:flex-none"
              >
                Limpiar
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
