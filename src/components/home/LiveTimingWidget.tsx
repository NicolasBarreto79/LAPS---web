'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Radio, RefreshCw, Thermometer, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LiveTimingTrack {
  id: string;
  name: string;
  active: boolean;
}

interface LiveTimingRecord {
  pos: number;
  driver: string;
  car: string;
  isToday: boolean;
  server: string;
  time: string;
  session: string;
  gap: string;
  laps: string;
  date: string;
}

interface LiveVehicleRow {
  pos: number;
  driver: string;
  car: string;
  bestLap: string;
  lastLap: string;
  laps: number;
  inPits: boolean;
}

interface LiveTelemetryState {
  servers: Array<{ label: string; name: string }>;
  activeServerName?: string;
  scoring: {
    trackName: string;
    sessionName: string;
    trackTemp: number | null;
    ambientTemp: number | null;
    activeDrivers: number;
    lapDist?: number | null;
    sectorFlags?: number[];
    raining?: number;
    yellowFlagState?: number;
  } | null;
  vehicles: LiveVehicleRow[];
}

interface LiveTimingResponse {
  ok: boolean;
  fetchedAt: string;
  sourceUrl: string;
  error?: string;
  tracks?: LiveTimingTrack[];
  activeTrackId?: string;
  activeTrackName?: string;
  trackLength?: string;
  categories?: string[];
  records?: LiveTimingRecord[];
  live?: LiveTelemetryState | null;
}

interface LiveTimingWidgetProps {
  liveTimingUrl: string;
  headline: string;
  defaultVisibleRows?: number;
  layoutMode?: 'tabs' | 'stacked';
  refreshIntervalMs?: number;
}

const DEFAULT_REFRESH_INTERVAL_MS = 30000;
const DEFAULT_VISIBLE_ROWS = 15;

function formatTimeAr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

function getSessionBadgeClass(code: string): string {
  const upper = code.trim().toUpperCase();
  if (upper.startsWith('R')) return 'bg-red-500/20 text-red-300 border-red-400/30';
  if (upper.startsWith('Q')) return 'bg-amber-500/20 text-amber-200 border-amber-400/30';
  if (upper.startsWith('W')) return 'bg-sky-500/20 text-sky-200 border-sky-400/30';
  return 'bg-[#438FCB]/20 text-[#7cc4fa] border-[#438FCB]/30';
}

export function LiveTimingWidget({
  liveTimingUrl,
  headline,
  defaultVisibleRows = DEFAULT_VISIBLE_ROWS,
  layoutMode = 'tabs',
  refreshIntervalMs = DEFAULT_REFRESH_INTERVAL_MS,
}: LiveTimingWidgetProps) {
  const [data, setData] = useState<LiveTimingResponse | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string>('');
  const [selectedServerName, setSelectedServerName] = useState<string>('');
  const [viewMode, setViewMode] = useState<'records' | 'live'>('records');
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const lastFetchAtRef = useRef<number>(0);

  const loadData = useCallback(
    async (trackId: string, serverName: string, isManualOrPoll = false) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualOrPoll) setRefreshing(true);
      else setLoading(true);

      try {
        const params = new URLSearchParams();
        if (trackId) params.set('trackId', trackId);
        if (serverName) params.set('serverName', serverName);
        const qs = params.toString();
        const res = await fetch(`/api/live-timing${qs ? `?${qs}` : ''}`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        const payload = (await res.json()) as LiveTimingResponse;
        if (controller.signal.aborted) return;
        lastFetchAtRef.current = Date.now();
        setData(payload);
        if (payload.ok && !trackId && payload.activeTrackId) {
          setSelectedTrackId(payload.activeTrackId);
        }
        if (payload.ok && !serverName && payload.live?.activeServerName) {
          setSelectedServerName(payload.live.activeServerName);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setData({
          ok: false,
          fetchedAt: new Date().toISOString(),
          sourceUrl: liveTimingUrl,
          error: 'No se pudo consultar los tiempos en vivo.',
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [liveTimingUrl]
  );

  useEffect(() => {
    void loadData(selectedTrackId, selectedServerName, false);
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [selectedTrackId, selectedServerName, loadData]);

  useEffect(() => {
    let timerId: number | null = null;

    const stopPolling = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
    };

    const startPolling = () => {
      stopPolling();
      if (document.visibilityState !== 'visible') return;
      timerId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void loadData(selectedTrackId, selectedServerName, true);
        } else {
          stopPolling();
        }
      }, refreshIntervalMs);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastFetchAtRef.current >= refreshIntervalMs) {
          void loadData(selectedTrackId, selectedServerName, true);
        }
        startPolling();
      } else {
        stopPolling();
      }
    };

    startPolling();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      stopPolling();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [selectedTrackId, selectedServerName, refreshIntervalMs, loadData]);

  const tracks = data?.tracks ?? [];
  const records = data?.records ?? [];
  const visibleRecords = showAll ? records : records.slice(0, defaultVisibleRows);
  const live = data?.live ?? null;
  const activeDrivers = live?.scoring?.activeDrivers ?? live?.vehicles.length ?? 0;
  const activeServer = selectedServerName || live?.activeServerName || live?.servers[0]?.name || '';
  const resolvedUrl = data?.sourceUrl || liveTimingUrl;
  const refreshLabelSec = Math.round(refreshIntervalMs / 1000);

  const handleSelectTrack = (id: string) => {
    setShowAll(false);
    if (layoutMode === 'tabs') setViewMode('records');
    setSelectedTrackId(id);
  };

  const renderServerButtons = () => {
    if (!live || live.servers.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center gap-2">
        {live.servers.map((srv) => {
          const isActive = srv.name === activeServer;
          return (
            <button
              key={srv.name || srv.label}
              type="button"
              onClick={() => setSelectedServerName(srv.name)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors',
                isActive
                  ? 'border-[#38bdf8]/70 bg-[#1d4ed8]/30 text-white shadow-sm'
                  : 'border-white/10 bg-[#161c2a] text-slate-300 hover:border-[#438FCB]/50 hover:text-white'
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  isActive ? 'bg-emerald-400 animate-pulse' : 'bg-emerald-400/70'
                )}
              />
              <span>{srv.label}</span>
            </button>
          );
        })}

        {live.scoring &&
          (live.scoring.trackTemp !== null || live.scoring.ambientTemp !== null) && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#438FCB]/25 bg-[#438FCB]/10 px-2.5 py-1 text-[11px] font-semibold text-[#7cc4fa]">
              <Thermometer className="h-3 w-3" />
              <span>
                {live.scoring.trackTemp !== null ? `Pista ${live.scoring.trackTemp}°C` : ''}
                {live.scoring.trackTemp !== null && live.scoring.ambientTemp !== null
                  ? ' · '
                  : ''}
                {live.scoring.ambientTemp !== null ? `Amb. ${live.scoring.ambientTemp}°C` : ''}
              </span>
            </span>
          )}
      </div>
    );
  };

  const renderStaticRecords = () => (
    <div>
      {layoutMode === 'stacked' && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0f141e]/80 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#38bdf8]" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F2F2F2] sm:text-sm">
              Tiempos estáticos · Récords por circuito
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            Histórico oficial del servidor
          </span>
        </div>
      )}

      {/* Selector de circuitos */}
      {tracks.length > 0 && (
        <div className="flex flex-col gap-2.5 border-b border-white/[0.08] px-4 py-3 sm:px-6">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {tracks.map((track) => {
              const active = track.id === (selectedTrackId || data?.activeTrackId);
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectTrack(track.id)}
                  className={cn(
                    'shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
                    active
                      ? 'bg-[#438FCB] text-white shadow-sm'
                      : 'border border-white/10 bg-[#161c2a] text-slate-300 hover:border-[#438FCB]/40 hover:text-white'
                  )}
                >
                  {track.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-[#F2F2F2]">
                {data?.activeTrackName || 'Circuito'}
              </span>
              {data?.trackLength && (
                <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                  {data.trackLength}
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              {records.length} {records.length === 1 ? 'registro' : 'registros'}
            </span>
          </div>
        </div>
      )}

      {/* Tabla de tiempos estáticos */}
      {records.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-slate-400">
          No hay vueltas registradas en este circuito todavía.
        </div>
      ) : (
        <>
          <div className="flex items-center justify-end px-4 pt-2 text-[11px] text-slate-400 md:hidden">
            Deslizá horizontalmente para ver la tabla completa
          </div>
          <div
            className={cn(
              'overflow-x-auto transition-opacity duration-200',
              refreshing && 'opacity-75'
            )}
          >
            <table className="w-full min-w-[660px] text-left text-xs sm:text-sm">
              <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[10px] font-bold uppercase tracking-wider text-white sm:text-[11px]">
                <tr>
                  <th className="px-3 py-2.5 sm:px-4">Pos</th>
                  <th className="px-3 py-2.5 sm:px-4">Piloto</th>
                  <th className="px-3 py-2.5 sm:px-4">Auto</th>
                  <th className="px-3 py-2.5 text-right sm:px-4">Tiempo</th>
                  <th className="px-3 py-2.5 text-center sm:px-4">Ses.</th>
                  <th className="px-3 py-2.5 text-right sm:px-4">Dif.</th>
                  <th className="px-3 py-2.5 text-center sm:px-4">Vueltas</th>
                  <th className="px-3 py-2.5 text-right sm:px-4">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map((row) => (
                  <tr
                    key={`${row.pos}-${row.driver}-${row.time}`}
                    className="border-b border-white/[0.06] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28] transition-colors hover:bg-[#438FCB]/10"
                  >
                    <td className="px-3 py-2.5 font-extrabold tabular-nums sm:px-4">
                      <span
                        className={cn(
                          'inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px]',
                          row.pos === 1
                            ? 'bg-amber-400 text-slate-950'
                            : row.pos === 2
                              ? 'bg-slate-300 text-slate-900'
                              : row.pos === 3
                                ? 'bg-orange-300/85 text-slate-950'
                                : 'text-slate-300'
                        )}
                      >
                        {row.pos}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#F2F2F2] sm:px-4">
                      {row.driver}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300 sm:px-4">
                      <span>{row.car || '—'}</span>
                      {row.isToday && (
                        <span className="ml-2 inline-flex rounded border border-red-400/30 bg-red-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-red-300">
                          Hoy
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold tabular-nums text-[#38bdf8] sm:px-4">
                      {row.time}
                    </td>
                    <td className="px-3 py-2.5 text-center sm:px-4">
                      <span
                        className={cn(
                          'inline-flex min-w-[1.5rem] items-center justify-center rounded border px-1.5 py-0.5 text-[10px] font-bold',
                          getSessionBadgeClass(row.session)
                        )}
                      >
                        {row.session || '—'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-4">
                      {row.gap || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-300 sm:px-4">
                      {row.laps || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-400 sm:px-4">
                      {row.date || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {records.length > defaultVisibleRows && (
            <div className="flex justify-center border-t border-white/[0.08] bg-[#0f141e]/60 px-4 py-3">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="rounded-xl border border-white/15 bg-[#161c2a] px-4 py-1.5 text-xs font-bold text-[#7cc4fa] transition-colors hover:border-[#438FCB]/50 hover:text-white"
              >
                {showAll
                  ? `Mostrar Top ${defaultVisibleRows}`
                  : `Ver todos (${records.length})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );

  const renderLiveSection = () => (
    <div className={cn(layoutMode === 'stacked' && 'border-t border-white/10')}>
      {layoutMode === 'stacked' && (
        <div className="flex flex-col gap-3 border-b border-white/[0.08] bg-[#0f141e]/85 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <Radio className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#F2F2F2] sm:text-sm">
              En pista ahora · Tiempos en vivo
            </h2>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-emerald-300">
              {activeDrivers} {activeDrivers === 1 ? 'piloto' : 'pilotos'}
            </span>
          </div>
          {renderServerButtons()}
        </div>
      )}

      <div className="space-y-4 p-4 sm:p-6">
        {/* Tabla de pilotos en pista ahora */}
        {live && live.vehicles.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full min-w-[540px] text-left text-xs sm:text-sm">
              <thead className="bg-gradient-to-r from-[#0c2348] via-[#1d4ed8] to-[#0099cc] text-[10px] font-bold uppercase tracking-wider text-white sm:text-[11px]">
                <tr>
                  <th className="px-3 py-2.5 sm:px-4">Pos</th>
                  <th className="px-3 py-2.5 sm:px-4">Piloto</th>
                  <th className="px-3 py-2.5 sm:px-4">Auto</th>
                  <th className="px-3 py-2.5 text-right sm:px-4">Mejor v.</th>
                  <th className="px-3 py-2.5 text-right sm:px-4">Última v.</th>
                  <th className="px-3 py-2.5 text-center sm:px-4">Vueltas</th>
                  <th className="px-3 py-2.5 text-right sm:px-4">Estado</th>
                </tr>
              </thead>
              <tbody>
                {live.vehicles.map((v) => (
                  <tr
                    key={`${v.pos}-${v.driver}`}
                    className="border-b border-white/[0.06] last:border-b-0 odd:bg-[#111622] even:bg-[#151b28]"
                  >
                    <td className="px-3 py-2.5 font-extrabold tabular-nums text-[#F2F2F2] sm:px-4">
                      {v.pos}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#F2F2F2] sm:px-4">
                      {v.driver}
                    </td>
                    <td className="px-3 py-2.5 text-slate-300 sm:px-4">{v.car || '—'}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold tabular-nums text-[#38bdf8] sm:px-4">
                      {v.bestLap}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 sm:px-4">
                      {v.lastLap}
                    </td>
                    <td className="px-3 py-2.5 text-center tabular-nums text-slate-300 sm:px-4">
                      {v.laps}
                    </td>
                    <td className="px-3 py-2.5 text-right sm:px-4">
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-bold',
                          v.inPits
                            ? 'bg-amber-500/20 text-amber-200'
                            : 'bg-emerald-500/20 text-emerald-300'
                        )}
                      >
                        {v.inPits ? 'Boxes' : 'En pista'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#161c2a]/70 px-5 py-8 text-center">
            <p className="text-sm font-bold text-[#F2F2F2]">
              Sin pilotos en pista en este momento
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              {live?.scoring?.trackName
                ? `Servidor activo en ${live.scoring.trackName} (${live.scoring.sessionName}). Se actualiza automáticamente cada ${refreshLabelSec} segundos.`
                : 'Cuando haya actividad en el servidor aparecerá acá automáticamente.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#131926] via-[#101520] to-[#0d121c] shadow-[0_18px_44px_-18px_rgba(0,0,0,0.65)] sm:rounded-3xl">
      {/* Glow radial sutil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-[#438FCB]/12 blur-[90px]"
      />

      {/* Barra superior */}
      <div className="relative z-10 flex flex-col gap-3 border-b border-white/10 bg-[#161c2a]/85 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#38bdf8]">
              Live Timing
            </span>
            {data?.fetchedAt && (
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-300">
                Actualizado {formatTimeAr(data.fetchedAt)} · cada {refreshLabelSec}s
              </span>
            )}
          </div>
          <p className="mt-1 text-base font-extrabold tracking-tight text-[#F2F2F2] sm:text-xl">
            {headline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData(selectedTrackId, selectedServerName, true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-[#F2F2F2] transition-colors hover:border-[#438FCB]/50 hover:bg-white/10 disabled:opacity-60"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
            <span>{refreshing ? 'Actualizando...' : 'Actualizar'}</span>
          </button>

          <a
            href={resolvedUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-shimmer inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-4 py-2 text-xs font-bold text-white shadow-sm transition-transform duration-200 hover:-translate-y-0.5 hover:brightness-110"
          >
            <span>Ver pantalla completa</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Estado de carga inicial */}
      {loading && !data && (
        <div className="space-y-3 p-5 sm:p-6">
          <div className="h-9 w-2/3 animate-pulse rounded-xl bg-white/5" />
          <div className="h-44 w-full animate-pulse rounded-2xl bg-white/5" />
        </div>
      )}

      {/* Fallback si el servidor rFactor no responde */}
      {!loading && data && !data.ok && (
        <div className="relative z-10 px-5 py-10 text-center sm:px-8 sm:py-12">
          <p className="text-sm font-bold text-[#F2F2F2]">
            {data.error || 'Live Timing temporalmente no disponible.'}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            Podés reintentar o abrir el servidor oficial directamente.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadData(selectedTrackId, selectedServerName, false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-[#F2F2F2] hover:bg-white/10"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reintentar</span>
            </button>
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:brightness-110"
            >
              <span>Abrir Live Timing</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Contenido en vivo */}
      {data && data.ok && (
        <div className="relative z-10">
          {layoutMode === 'tabs' ? (
            <>
              {live && (
                <div className="flex flex-col gap-3 border-b border-white/[0.08] bg-[#0f141e]/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  {renderServerButtons()}

                  <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-white/10 bg-[#161c2a] p-1">
                    <button
                      type="button"
                      onClick={() => setViewMode('records')}
                      className={cn(
                        'rounded-lg px-3 py-1 text-[11px] font-bold transition-colors',
                        viewMode === 'records'
                          ? 'bg-[#1d4ed8] text-white'
                          : 'text-slate-300 hover:text-white'
                      )}
                    >
                      Tiempos por circuito
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('live')}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold transition-colors',
                        viewMode === 'live'
                          ? 'bg-[#1d4ed8] text-white'
                          : 'text-slate-300 hover:text-white'
                      )}
                    >
                      <span>En pista ahora</span>
                      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] tabular-nums">
                        {activeDrivers}
                      </span>
                    </button>
                  </div>
                </div>
              )}
              {viewMode === 'records' ? renderStaticRecords() : renderLiveSection()}
            </>
          ) : (
            <>
              {renderStaticRecords()}
              {renderLiveSection()}
            </>
          )}
        </div>
      )}
    </div>
  );
}
