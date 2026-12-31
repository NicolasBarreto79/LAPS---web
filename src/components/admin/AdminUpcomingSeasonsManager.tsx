'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { saveUpcomingSeasons } from '@/lib/repository';
import { cn, compressImageToDataUrl } from '@/lib/utils';
import type {
  RaceClass,
  Simulator,
  UpcomingSeasonCard,
  UpcomingSeasonRound,
} from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-500/60 bg-[#0d1422] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm';

const LABEL_CLASS =
  'mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-300';

function createEmptySeason(defaultSeason: string): UpcomingSeasonCard {
  return {
    id: `upcoming-${Date.now()}`,
    title: '',
    seasonCode: defaultSeason || 'T58',
    simulator: 'rFactor',
    raceClass: 'C1',
    modName: '',
    imageUrl: '',
    scheduleText: 'Lunes · 22:00 a 00:00 hs (ARG)',
    startDateLabel: '',
    description: '',
    ctaLabel: 'INSCRIBITE A LA NUEVA TEMPORADA',
    ctaHref: '/inscripcion',
    rounds: [
      { roundNumber: 1, dateLabel: '', circuit: '' },
      { roundNumber: 2, dateLabel: '', circuit: '' },
      { roundNumber: 3, dateLabel: '', circuit: '' },
      { roundNumber: 4, dateLabel: '', circuit: '' },
    ],
    isPublished: true,
  };
}

interface AdminUpcomingSeasonsManagerProps {
  onFlash: (message: string) => void;
}

export function AdminUpcomingSeasonsManager({
  onFlash,
}: AdminUpcomingSeasonsManagerProps) {
  const { data, refresh } = useLapsStore();
  const items = data.upcomingSeasons ?? [];

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<UpcomingSeasonCard | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const openCreate = () => {
    const fresh = createEmptySeason(data.siteContent.currentSeason);
    setEditingId('__new__');
    setDraft(fresh);
  };

  const openEdit = (item: UpcomingSeasonCard) => {
    if (editingId === item.id) {
      setEditingId(null);
      setDraft(null);
      return;
    }
    setEditingId(item.id);
    setDraft(structuredClone(item));
  };

  const closeEditor = () => {
    setEditingId(null);
    setDraft(null);
  };

  const handleUploadImage = async (file: File | null) => {
    if (!file || !draft) return;
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      if (!dataUrl) {
        onFlash('No se pudo procesar la imagen.');
        return;
      }
      setDraft((prev) => (prev ? { ...prev, imageUrl: dataUrl } : prev));
      onFlash('Imagen cargada. Recordá guardar los cambios.');
    } finally {
      setUploadingImage(false);
    }
  };

  const updateRound = (
    idx: number,
    patch: Partial<UpcomingSeasonRound>
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextRounds = prev.rounds.map((r, i) =>
        i === idx ? { ...r, ...patch } : r
      );
      return { ...prev, rounds: nextRounds };
    });
  };

  const addRound = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextNum =
        prev.rounds.length > 0
          ? Math.max(...prev.rounds.map((r) => Number(r.roundNumber) || 0)) + 1
          : 1;
      return {
        ...prev,
        rounds: [...prev.rounds, { roundNumber: nextNum, dateLabel: '', circuit: '' }],
      };
    });
  };

  const removeRound = (idx: number) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, rounds: prev.rounds.filter((_, i) => i !== idx) };
    });
  };

  const handleSave = async (publishNow: boolean) => {
    if (!draft) return;
    if (!draft.title.trim()) {
      onFlash('Completá el título del campeonato.');
      return;
    }

    const updatedItem: UpcomingSeasonCard = {
      ...draft,
      title: draft.title.trim(),
      isPublished: publishNow,
    };

    const nextList =
      editingId === '__new__'
        ? [...items, updatedItem]
        : items.map((item) => (item.id === editingId ? updatedItem : item));

    const { saved } = saveUpcomingSeasons(nextList);
    await refresh();
    closeEditor();
    onFlash(
      saved
        ? publishNow
          ? `"${updatedItem.title}" guardado y publicado en Inicio.`
          : `"${updatedItem.title}" guardado como borrador (oculto).`
        : 'No se pudo guardar (si la imagen es muy pesada, probá con una URL).'
    );
  };

  const handleTogglePublished = async (target: UpcomingSeasonCard) => {
    const nextList = items.map((item) =>
      item.id === target.id ? { ...item, isPublished: !item.isPublished } : item
    );
    saveUpcomingSeasons(nextList);
    await refresh();
    onFlash(
      !target.isPublished
        ? `"${target.title}" visible en Inicio.`
        : `"${target.title}" ocultado de Inicio.`
    );
  };

  const handleDelete = async (target: UpcomingSeasonCard) => {
    const ok = window.confirm(
      `¿Eliminar "${target.title}" de la sección Próximos Campeonatos?`
    );
    if (!ok) return;
    saveUpcomingSeasons(items.filter((item) => item.id !== target.id));
    if (editingId === target.id) closeEditor();
    await refresh();
    onFlash(`"${target.title}" eliminado.`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-300">
          Cargá la foto del auto o mod, horario, fecha de inicio y el calendario con los circuitos de cada fecha.
        </p>
        <button
          type="button"
          onClick={editingId === '__new__' ? closeEditor : openCreate}
          className={cn(
            'shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors',
            editingId === '__new__'
              ? 'border border-slate-500/50 bg-[#1f2d45] text-slate-100 hover:border-slate-400/60 hover:bg-[#283a58]'
              : 'bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white'
          )}
        >
          {editingId === '__new__' ? 'Cerrar formulario' : '+ Nuevo campeonato por arrancar'}
        </button>
      </div>

      {/* Formulario de alta / edición */}
      {draft && (
        <div className="space-y-4 rounded-2xl border border-[#38bdf8]/40 bg-[#1a253a] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-50">
              {editingId === '__new__'
                ? 'Nuevo campeonato por arrancar'
                : `Editando: ${draft.title || 'Sin título'}`}
            </h3>
            <button
              type="button"
              onClick={closeEditor}
              className="rounded-lg border border-slate-500/50 bg-[#1f2d45] px-3 py-1 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
            >
              Cancelar
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-2">
              <label className={LABEL_CLASS}>Título del campeonato</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Ej: Clase 1 · Apertura 2027"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Temporada</label>
              <input
                type="text"
                value={draft.seasonCode}
                onChange={(e) => setDraft({ ...draft, seasonCode: e.target.value.toUpperCase() })}
                placeholder="Ej: T58"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Plataforma</label>
              <select
                value={draft.simulator}
                onChange={(e) => {
                  const sim = e.target.value as Simulator;
                  setDraft({
                    ...draft,
                    simulator: sim,
                    raceClass:
                      sim === 'Automobilista'
                        ? 'Automobilista'
                        : draft.raceClass === 'Automobilista'
                          ? 'C1'
                          : draft.raceClass,
                  });
                }}
                className={INPUT_CLASS}
              >
                <option value="rFactor">rFactor</option>
                <option value="Automobilista">Automobilista (AMS)</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Clase</label>
              {draft.simulator === 'rFactor' ? (
                <select
                  value={draft.raceClass === 'Automobilista' ? 'C1' : draft.raceClass}
                  onChange={(e) =>
                    setDraft({ ...draft, raceClass: e.target.value as RaceClass })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="C1">C1</option>
                  <option value="C2">C2</option>
                </select>
              ) : (
                <input
                  type="text"
                  value="Automobilista"
                  disabled
                  className={cn(INPUT_CLASS, 'cursor-not-allowed opacity-70')}
                />
              )}
            </div>
            <div>
              <label className={LABEL_CLASS}>Auto / Mod</label>
              <input
                type="text"
                value={draft.modName}
                onChange={(e) => setDraft({ ...draft, modName: e.target.value })}
                placeholder="Ej: Turismo Promocional C1"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Fecha de inicio</label>
              <input
                type="text"
                value={draft.startDateLabel}
                onChange={(e) => setDraft({ ...draft, startDateLabel: e.target.value })}
                placeholder="Ej: 18 de enero de 2027"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL_CLASS}>Horario</label>
              <input
                type="text"
                value={draft.scheduleText}
                onChange={(e) => setDraft({ ...draft, scheduleText: e.target.value })}
                placeholder="Ej: Lunes · 22:00 a 00:00 hs (ARG)"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className={LABEL_CLASS}>Descripción breve (opcional)</label>
              <textarea
                rows={2}
                value={draft.description || ''}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Detalles del formato, lastres, parada obligatoria..."
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className={LABEL_CLASS}>Texto del botón de inscripción</label>
              <input
                type="text"
                value={draft.ctaLabel || ''}
                onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
                placeholder="INSCRIBITE A LA NUEVA TEMPORADA"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          {/* Imagen del auto o mod */}
          <div className="grid gap-3 rounded-xl border border-slate-600/50 bg-[#121b2c] p-3.5 sm:grid-cols-12 sm:items-center">
            <div className="space-y-2 sm:col-span-8">
              <span className={LABEL_CLASS}>Imagen del auto o mod</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleUploadImage(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#1d4ed8] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#2563eb]"
              />
              {uploadingImage && (
                <p className="text-xs font-semibold text-[#38bdf8]">Procesando imagen...</p>
              )}
              <input
                type="text"
                value={draft.imageUrl.startsWith('data:image/') ? '' : draft.imageUrl}
                onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
                placeholder="O pegá una URL de imagen (https://...)"
                className={INPUT_CLASS}
              />
            </div>
            <div className="sm:col-span-4">
              {draft.imageUrl ? (
                <div className="relative aspect-[16/10] overflow-hidden rounded-xl border border-slate-600/50 bg-[#0d1422]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={draft.imageUrl}
                    alt="Vista previa"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex aspect-[16/10] items-center justify-center rounded-xl border border-dashed border-slate-500/60 bg-[#0d1422] text-xs text-slate-400">
                  Sin imagen
                </div>
              )}
            </div>
          </div>

          {/* Calendario y circuitos */}
          <div className="space-y-2.5 rounded-xl border border-slate-600/50 bg-[#121b2c] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={cn(LABEL_CLASS, 'mb-0')}>Calendario y circuitos por fecha</span>
              <button
                type="button"
                onClick={addRound}
                className="rounded-lg border border-[#38bdf8]/40 bg-[#38bdf8]/15 px-3 py-1 text-xs font-bold text-sky-200 transition-colors hover:bg-[#38bdf8]/30 hover:text-white"
              >
                + Agregar fecha
              </button>
            </div>

            {draft.rounds.length === 0 ? (
              <p className="text-xs text-slate-400">Sin fechas cargadas todavía.</p>
            ) : (
              <div className="space-y-2">
                {draft.rounds.map((round, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-slate-600/50 bg-[#1a253a] p-2.5 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-1">
                      <input
                        type="number"
                        min={1}
                        aria-label="Número de fecha"
                        value={round.roundNumber}
                        onChange={(e) =>
                          updateRound(idx, { roundNumber: Number(e.target.value) || 1 })
                        }
                        placeholder="Nº"
                        className={cn(INPUT_CLASS, 'tabular-nums text-center px-1.5')}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        aria-label="Fecha"
                        value={round.dateLabel}
                        onChange={(e) => updateRound(idx, { dateLabel: e.target.value })}
                        placeholder="Ej: 18/01/2027"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        aria-label="Circuito"
                        value={round.circuit}
                        onChange={(e) => updateRound(idx, { circuit: e.target.value })}
                        placeholder="Nombre del circuito"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        aria-label="Detalle opcional"
                        value={round.notes || ''}
                        onChange={(e) => updateRound(idx, { notes: e.target.value })}
                        placeholder="Nota opcional"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        aria-label={`Quitar fecha ${round.roundNumber}`}
                        onClick={() => removeRound(idx)}
                        className="rounded-lg border border-red-400/40 bg-red-500/15 p-2 text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={closeEditor}
              className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleSave(false)}
              className="rounded-xl border border-[#38bdf8]/35 bg-[#1e3a5f] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#254975]"
            >
              Guardar borrador
            </button>
            <button
              type="button"
              onClick={() => void handleSave(true)}
              className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2 text-xs font-bold text-white"
            >
              Guardar y publicar
            </button>
          </div>
        </div>
      )}

      {/* Listado de próximos campeonatos */}
      {items.length === 0 ? (
        <p className="rounded-2xl border border-slate-600/50 bg-[#1a253a] p-6 text-center text-sm text-slate-400">
          No hay próximos campeonatos cargados todavía.
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-600/50 bg-[#1a253a] p-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-600/50 bg-[#0d1422]">
                  {item.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                      Sin foto
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase',
                        item.isPublished
                          ? 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                          : 'border border-slate-500/40 bg-slate-700/60 text-slate-200'
                      )}
                    >
                      {item.isPublished ? 'Publicado' : 'Oculto'}
                    </span>
                    <p className="truncate text-sm font-bold text-slate-50">
                      {item.seasonCode} — {item.title}
                    </p>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-400">
                    {item.simulator} · {item.raceClass} · {item.scheduleText} · {item.rounds.length}{' '}
                    {item.rounds.length === 1 ? 'fecha' : 'fechas'}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-semibold',
                    editingId === item.id
                      ? 'border-[#1d4ed8] bg-[#1d4ed8] text-white'
                      : 'border-slate-500/50 bg-[#1f2d45] text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]'
                  )}
                >
                  {editingId === item.id ? 'Cerrando' : 'Editar'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleTogglePublished(item)}
                  className={cn(
                    'rounded-xl px-3 py-1.5 text-xs font-bold',
                    item.isPublished
                      ? 'border border-amber-400/35 bg-amber-500/15 text-amber-200 transition-colors hover:bg-amber-500/25'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  )}
                >
                  {item.isPublished ? 'Ocultar' : 'Publicar'}
                </button>
                <button
                  type="button"
                  aria-label={`Eliminar ${item.title}`}
                  onClick={() => void handleDelete(item)}
                  className="rounded-xl border border-red-400/40 bg-red-500/15 p-1.5 text-red-200 transition-colors hover:bg-red-600 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
