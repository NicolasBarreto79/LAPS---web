'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { YouTubeBrandIcon } from '@/components/branding/SocialIcons';
import { LEAGUE_CONFIG } from '@/config/league';
import { saveHomeBanners, saveSponsors, updateFeaturedYoutubeUrl } from '@/lib/repository';
import { cn, compressImageToDataUrl } from '@/lib/utils';
import type { HomeBannerSlide, SponsorItem } from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 sm:text-sm';

const LINK_OPTIONS = [
  { href: '/campeonatos', label: 'Ver campeonatos', optionLabel: 'Campeonatos (/campeonatos)' },
  { href: '/resultados', label: 'Ver resultados', optionLabel: 'Resultados (/resultados)' },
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

  // Sponsors
  const [draftSponsors, setDraftSponsors] = useState<SponsorItem[]>(() =>
    structuredClone(data.sponsors)
  );
  const [sponsorsDirty, setSponsorsDirty] = useState(false);
  const [newSponsorName, setNewSponsorName] = useState('');
  const [newSponsorUrl, setNewSponsorUrl] = useState('');
  const [newSponsorHref, setNewSponsorHref] = useState('');

  useEffect(() => {
    if (!isDirty) {
      setDraftBanners(structuredClone(data.homeBanners));
    }
  }, [data.homeBanners, isDirty]);

  useEffect(() => {
    if (!sponsorsDirty) {
      setDraftSponsors(structuredClone(data.sponsors));
    }
  }, [data.sponsors, sponsorsDirty]);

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

  const handleAddSponsorFile = async (file: File) => {
    setUploadingId('sponsor-new');
    try {
      const dataUrl = await compressImageToDataUrl(file, 640, 0.85);
      if (!dataUrl) return;
      const item: SponsorItem = {
        id: `sponsor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: newSponsorName.trim() || `Sponsor ${draftSponsors.length + 1}`,
        imageUrl: dataUrl,
        href: newSponsorHref.trim() || undefined,
      };
      setDraftSponsors((prev) => [...prev, item]);
      setNewSponsorName('');
      setNewSponsorHref('');
      setSponsorsDirty(true);
      onFlash('Sponsor agregado. Tocá "Guardar sponsors" para aplicarlo en Inicio.');
    } finally {
      setUploadingId(null);
    }
  };

  const handleAddSponsorUrl = () => {
    const cleanUrl = newSponsorUrl.trim();
    if (!cleanUrl) return;
    const item: SponsorItem = {
      id: `sponsor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: newSponsorName.trim() || `Sponsor ${draftSponsors.length + 1}`,
      imageUrl: cleanUrl,
      href: newSponsorHref.trim() || undefined,
    };
    setDraftSponsors((prev) => [...prev, item]);
    setNewSponsorName('');
    setNewSponsorUrl('');
    setNewSponsorHref('');
    setSponsorsDirty(true);
    onFlash('Sponsor agregado. Tocá "Guardar sponsors" para aplicarlo en Inicio.');
  };

  const handleSaveSponsors = async () => {
    const { saved } = saveSponsors(draftSponsors);
    await refresh();
    setSponsorsDirty(false);
    onFlash(
      saved
        ? 'Sponsors actualizados en la portada.'
        : 'Almacenamiento local lleno. Probá imágenes más livianas o URLs.'
    );
  };

  const handleRestoreSponsors = async () => {
    const defaults = structuredClone(LEAGUE_CONFIG.sponsors);
    setDraftSponsors(defaults);
    const { saved } = saveSponsors(defaults);
    await refresh();
    setSponsorsDirty(false);
    onFlash(saved ? 'Se restauraron los sponsors originales.' : 'No se pudo restaurar.');
  };

  return (
    <div className="space-y-6">
      {/* Sección A: Carrusel principal de Inicio */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Carrusel principal de Inicio
            </h3>
            <p className="text-xs text-slate-500">
              Formatos panorámicos (16:9). Cambiá imágenes, títulos, orden o botón.
            </p>
          </div>
          {isDirty && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              Cambios sin guardar
            </span>
          )}
        </div>

        {draftBanners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
            No hay banners configurados. Agregá una imagen abajo o restaurá los originales.
          </div>
        ) : (
          <div className="space-y-3">
            {draftBanners.map((slide, idx) => (
              <div
                key={slide.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center"
              >
                <div className="aspect-[16/9] w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:w-44">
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
                    <label className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#1d4ed8]/25 bg-sky-50 px-3 py-1.5 text-xs font-bold text-[#0c2348] hover:bg-[#0c2348] hover:text-white">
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
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      Subir
                    </button>
                    <button
                      type="button"
                      disabled={idx === draftBanners.length - 1}
                      onClick={() => moveSlide(idx, 1)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      Bajar
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar banner ${slide.title}`}
                      onClick={() => removeSlide(slide.id)}
                      className="ml-auto rounded-xl border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-600 hover:text-white"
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
        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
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
                className="flex-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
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
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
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
      <div className="border-t border-slate-200 pt-5">
        <h3 className="text-sm font-bold text-slate-900">
          Video destacado de YouTube
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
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
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 sm:flex-none"
              >
                Limpiar
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Sección C: Sponsors de la liga */}
      <div className="space-y-3.5 border-t border-slate-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Sponsors de la liga ({draftSponsors.length})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Logos del carrusel inferior de ancho completo en Inicio.
            </p>
          </div>
          {sponsorsDirty && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              Cambios sin guardar
            </span>
          )}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {draftSponsors.map((sponsor) => (
            <div
              key={sponsor.id}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-2.5"
            >
              <div className="flex h-12 w-20 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sponsor.imageUrl}
                  alt={sponsor.name}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <input
                  value={sponsor.name}
                  onChange={(e) => {
                    setDraftSponsors((prev) =>
                      prev.map((item) =>
                        item.id === sponsor.id ? { ...item, name: e.target.value } : item
                      )
                    );
                    setSponsorsDirty(true);
                  }}
                  placeholder="Nombre"
                  className={cn(INPUT_CLASS, 'px-2.5 py-1.5 text-xs')}
                />
              </div>
              <button
                type="button"
                aria-label={`Eliminar sponsor ${sponsor.name}`}
                onClick={() => {
                  setDraftSponsors((prev) => prev.filter((item) => item.id !== sponsor.id));
                  setSponsorsDirty(true);
                }}
                className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-600 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Agregar sponsor
          </p>
          <div className="grid gap-2 sm:grid-cols-12">
            <input
              value={newSponsorName}
              onChange={(e) => setNewSponsorName(e.target.value)}
              placeholder="Nombre del sponsor"
              className={cn(INPUT_CLASS, 'sm:col-span-4')}
            />
            <input
              value={newSponsorUrl}
              onChange={(e) => setNewSponsorUrl(e.target.value)}
              placeholder="URL de logo (/images/sponsors/...)"
              className={cn(INPUT_CLASS, 'sm:col-span-4')}
            />
            <input
              value={newSponsorHref}
              onChange={(e) => setNewSponsorHref(e.target.value)}
              placeholder="Link opcional (https://...)"
              className={cn(INPUT_CLASS, 'sm:col-span-4')}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex cursor-pointer items-center justify-center rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:brightness-110">
              <span>{uploadingId === 'sponsor-new' ? 'Procesando...' : 'Subir logo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingId === 'sponsor-new'}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleAddSponsorFile(file);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={handleAddSponsorUrl}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Agregar URL
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleRestoreSponsors()}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Restaurar originales
          </button>
          <button
            type="button"
            onClick={() => void handleSaveSponsors()}
            className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110"
          >
            Guardar sponsors
          </button>
        </div>
      </div>
    </div>
  );
}
