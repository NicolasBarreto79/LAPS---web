'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLapsStore } from '@/components/providers/StoreProvider';
import {
  detectDefaultContext,
  parseChampionsGrid,
  parseDriverStatsGrid,
  parsePastedTable,
  pickBestSheetIndex,
  readSpreadsheetFile,
  type DriverStatMetric,
  type ParsedSheet,
} from '@/lib/history-import';
import {
  bulkImportHistoricalChampions,
  bulkImportHistoricalDriverStats,
} from '@/lib/repository';
import { cn } from '@/lib/utils';
import type { HistoricalClass, SubLeague } from '@/types/laps';

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-500/60 bg-[#0d1422] px-3 py-2 text-base text-slate-100 placeholder:text-slate-400 focus:border-[#38bdf8] focus:bg-[#10192b] focus:outline-none focus:ring-2 focus:ring-[#38bdf8]/30 sm:text-sm';

const LABEL_CLASS =
  'mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-300';

type ChampImportMode = 'merge' | 'replace_scope' | 'replace_all';
type DriverImportMode = 'merge' | 'replace_metric' | 'replace_all';

function leagueDisplayLabel(league: SubLeague): string {
  if (league === 'Turismo Promocional') return 'Campeones de la Historia (TP)';
  return league;
}

function metricTitle(metric?: DriverStatMetric): string {
  if (metric === 'wins') return 'MÁXIMOS GANADORES HISTÓRICOS';
  if (metric === 'titles') return 'MÁXIMOS TÍTULOS HISTÓRICOS';
  if (metric === 'appearances') return 'MÁXIMAS PRESENCIAS HISTÓRICAS';
  return 'victorias, títulos o presencias';
}

interface AdminHistoricalImportPanelProps {
  kind: 'champions' | 'drivers';
  fixedClass?: HistoricalClass;
  fixedLeague?: SubLeague;
  targetMetric?: DriverStatMetric;
  onImported: (message: string) => Promise<void>;
  onClose: () => void;
}

export function AdminHistoricalImportPanel({
  kind,
  fixedClass,
  fixedLeague,
  targetMetric,
  onImported,
  onClose,
}: AdminHistoricalImportPanelProps) {
  const { refresh } = useLapsStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string>('');
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [selectedSheetIdx, setSelectedSheetIdx] = useState<number>(0);
  const [pastedText, setPastedText] = useState<string>('');
  const [readingFile, setReadingFile] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Contexto para campeones por temporada
  const [defaultClass, setDefaultClass] = useState<HistoricalClass>(fixedClass ?? 'C2');
  const [defaultLeague, setDefaultLeague] = useState<SubLeague>(
    fixedLeague ?? 'Turismo Promocional'
  );
  const [champMode, setChampMode] = useState<ChampImportMode>('merge');

  // Contexto para victorias / títulos / presencias
  const [defaultTitlesLeague, setDefaultTitlesLeague] = useState<SubLeague>(
    fixedLeague ?? 'Turismo Promocional'
  );
  const [defaultWinsClass, setDefaultWinsClass] = useState<'C1' | 'C2' | 'AMS'>(
    fixedClass ?? 'C2'
  );
  const [driverMode, setDriverMode] = useState<DriverImportMode>('merge');

  useEffect(() => {
    if (fixedClass) {
      setDefaultClass(fixedClass);
      setDefaultWinsClass(fixedClass);
    }
  }, [fixedClass]);

  useEffect(() => {
    if (fixedLeague) {
      setDefaultLeague(fixedLeague);
      setDefaultTitlesLeague(fixedLeague);
    }
  }, [fixedLeague]);

  const effectiveClass: HistoricalClass = fixedClass ?? defaultClass;
  const effectiveLeague: SubLeague = fixedLeague ?? defaultLeague;

  const activeRows = useMemo(() => {
    if (sheets.length > 0 && sheets[selectedSheetIdx]) {
      return sheets[selectedSheetIdx].rows;
    }
    if (pastedText.trim()) {
      return parsePastedTable(pastedText);
    }
    return [];
  }, [sheets, selectedSheetIdx, pastedText]);

  const championsPreview = useMemo(() => {
    if (kind !== 'champions' || activeRows.length === 0) return null;
    return parseChampionsGrid(activeRows, {
      raceClass: effectiveClass,
      league: effectiveLeague,
    });
  }, [kind, activeRows, effectiveClass, effectiveLeague]);

  const driversPreview = useMemo(() => {
    if (kind !== 'drivers' || activeRows.length === 0) return null;
    return parseDriverStatsGrid(activeRows, {
      defaultTitlesLeague,
      defaultWinsClass,
      targetMetric,
    });
  }, [kind, activeRows, defaultTitlesLeague, defaultWinsClass, targetMetric]);

  const applyContextFromSheet = (sheet: ParsedSheet) => {
    const ctx = detectDefaultContext(sheet.name, sheet.rows);
    if (kind === 'champions') {
      if (!fixedClass && ctx.raceClass) setDefaultClass(ctx.raceClass);
      if (!fixedLeague && ctx.league) setDefaultLeague(ctx.league);
    } else {
      if (!fixedLeague && ctx.league) setDefaultTitlesLeague(ctx.league);
      if (!fixedClass && ctx.raceClass) setDefaultWinsClass(ctx.raceClass);
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setReadingFile(true);
    try {
      const workbook = await readSpreadsheetFile(file);
      if (workbook.sheets.length === 0) {
        setErrorMsg('El archivo no contiene hojas con datos.');
        return;
      }
      const bestIdx = pickBestSheetIndex(workbook.sheets, kind, targetMetric);
      setFileName(workbook.fileName);
      setSheets(workbook.sheets);
      setSelectedSheetIdx(bestIdx);
      setPastedText('');
      applyContextFromSheet(workbook.sheets[bestIdx]);
    } catch {
      setErrorMsg(
        'No se pudo leer el archivo. Probá guardarlo como .xlsx o .csv, o copiá y pegá las filas.'
      );
    } finally {
      setReadingFile(false);
    }
  };

  const handleSheetChange = (nextIdx: number) => {
    setSelectedSheetIdx(nextIdx);
    const sheet = sheets[nextIdx];
    if (sheet) applyContextFromSheet(sheet);
  };

  const handleClearSource = () => {
    setFileName('');
    setSheets([]);
    setSelectedSheetIdx(0);
    setPastedText('');
    setErrorMsg('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleConfirmImport = async () => {
    setErrorMsg('');
    if (kind === 'champions') {
      if (!championsPreview || championsPreview.items.length === 0) return;
      if (champMode === 'replace_all') {
        const ok = window.confirm(
          `¿Reemplazar TODOS los campeones por temporada existentes con estos ${championsPreview.items.length} registros?`
        );
        if (!ok) return;
      } else if (champMode === 'replace_scope') {
        const ok = window.confirm(
          `¿Reemplazar solo ${effectiveClass} · ${leagueDisplayLabel(effectiveLeague)} con estos ${championsPreview.items.length} registros?`
        );
        if (!ok) return;
      }

      // If fixed scope is provided, guarantee rows land inside that target table
      const payload =
        fixedClass || fixedLeague
          ? championsPreview.items.map((item) => ({
              ...item,
              raceClass: effectiveClass,
              league: effectiveLeague,
              id: `hc-${effectiveClass.toLowerCase()}-${effectiveLeague
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-+|-+$/g, '')}-t${item.seasonNumber}`,
            }))
          : championsPreview.items;

      setImporting(true);
      try {
        const count = await bulkImportHistoricalChampions(
          payload,
          champMode,
          champMode === 'replace_scope'
            ? { raceClass: effectiveClass, league: effectiveLeague }
            : undefined
        );
        await refresh();
        await onImported(
          `Importados ${count} registros en ${effectiveClass} · ${leagueDisplayLabel(effectiveLeague)}.`
        );
      } finally {
        setImporting(false);
      }
      return;
    }

    if (!driversPreview || driversPreview.items.length === 0) return;
    if (driverMode === 'replace_all') {
      const ok = window.confirm(
        `¿Reemplazar TODOS los pilotos existentes con estos ${driversPreview.items.length} registros?`
      );
      if (!ok) return;
    } else if (driverMode === 'replace_metric' && targetMetric) {
      const ok = window.confirm(
        `¿Reemplazar solo los datos de ${metricTitle(targetMetric)} con estos ${driversPreview.items.length} pilotos? (Las otras métricas se conservan.)`
      );
      if (!ok) return;
    }
    setImporting(true);
    try {
      const count = await bulkImportHistoricalDriverStats(
        driversPreview.items,
        driverMode,
        driversPreview.importedFields,
        targetMetric
      );
      await refresh();
      await onImported(
        `Importados ${count} pilotos en ${metricTitle(targetMetric)}.`
      );
    } finally {
      setImporting(false);
    }
  };

  const readyCount =
    kind === 'champions'
      ? (championsPreview?.items.length ?? 0)
      : (driversPreview?.items.length ?? 0);

  const isScopedChampions = kind === 'champions' && Boolean(fixedClass && fixedLeague);

  const placeholderText =
    kind === 'champions'
      ? 'Pegá desde Excel (ej: Temporada\tCampeón\tSubcampeón\tTercero)...'
      : targetMetric === 'wins'
        ? 'Pegá desde Excel (ej: Piloto\tVictorias o Piloto\tC1\tC2)...'
        : targetMetric === 'titles'
          ? 'Pegá desde Excel (ej: Piloto\tCampeonatos o Piloto\tTP\tROC)...'
          : targetMetric === 'appearances'
            ? 'Pegá desde Excel (ej: Piloto\tPresencias o Piloto\tC1\tC2)...'
            : 'Pegá desde Excel (ej: Piloto\tVictorias / Títulos / Presencias)...';

  return (
    <div className="space-y-4 rounded-2xl border border-[#38bdf8]/40 bg-[#121b2c] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-slate-50">
            {kind === 'champions'
              ? `Importar Excel — ${effectiveClass} · ${leagueDisplayLabel(effectiveLeague)}`
              : `Importar Excel — ${metricTitle(targetMetric)}`}
          </h4>
          <p className="mt-0.5 text-xs text-slate-400">
            Subí un archivo <strong>.xlsx</strong>, <strong>.xls</strong> o{' '}
            <strong>.csv</strong>, o copiá y pegá las filas desde Excel / Google Sheets.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-500/50 bg-[#1f2d45] px-3 py-1 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
        >
          Cerrar
        </button>
      </div>

      {/* Fuente: Archivo o pegado */}
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-dashed border-slate-500/60 bg-[#1a253a] p-3.5">
          <span className={LABEL_CLASS}>1. Subir archivo Excel / CSV</span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.txt"
            onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-[#1d4ed8] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white hover:file:bg-[#2563eb]"
          />
          {readingFile && (
            <p className="text-xs font-semibold text-[#38bdf8]">Leyendo archivo...</p>
          )}
          {fileName && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs text-emerald-200">
              <span className="truncate font-semibold">{fileName}</span>
              <button
                type="button"
                onClick={handleClearSource}
                className="font-bold underline hover:text-white"
              >
                Quitar
              </button>
            </div>
          )}
          {sheets.length > 1 && (
            <div>
              <label className={LABEL_CLASS}>Hoja detectada</label>
              <select
                value={selectedSheetIdx}
                onChange={(e) => handleSheetChange(Number(e.target.value))}
                className={INPUT_CLASS}
              >
                {sheets.map((sheet, idx) => (
                  <option key={`${sheet.name}-${idx}`} value={idx}>
                    {sheet.name} ({sheet.rows.length} filas)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <span className={LABEL_CLASS}>2. O pegar tabla copiada</span>
          <textarea
            rows={4}
            value={pastedText}
            onChange={(e) => {
              const next = e.target.value;
              setPastedText(next);
              if (next.trim() && sheets.length > 0) {
                setSheets([]);
                setFileName('');
                if (fileInputRef.current) fileInputRef.current.value = '';
              }
            }}
            placeholder={placeholderText}
            className={cn(INPUT_CLASS, 'font-mono text-xs sm:text-xs')}
          />
        </div>
      </div>

      {/* Configuración de contexto */}
      {kind === 'champions' ? (
        isScopedChampions ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-600/50 bg-[#1a253a] px-3.5 py-2.5">
              <span className={LABEL_CLASS}>Destino fijo</span>
              <p className="text-sm font-bold text-[#38bdf8]">
                {effectiveClass} · {leagueDisplayLabel(effectiveLeague)}
              </p>
            </div>
            <div>
              <label className={LABEL_CLASS}>Modo de importación</label>
              <select
                value={champMode}
                onChange={(e) => setChampMode(e.target.value as ChampImportMode)}
                className={INPUT_CLASS}
              >
                <option value="merge">Agregar / actualizar</option>
                <option value="replace_scope">Reemplazar solo esta tabla</option>
              </select>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>Clase por defecto</label>
              <select
                value={defaultClass}
                onChange={(e) => setDefaultClass(e.target.value as HistoricalClass)}
                className={INPUT_CLASS}
              >
                <option value="C2">C2</option>
                <option value="C1">C1</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Liga por defecto</label>
              <select
                value={defaultLeague}
                onChange={(e) => setDefaultLeague(e.target.value as SubLeague)}
                className={INPUT_CLASS}
              >
                <option value="Turismo Promocional">Campeones de la Historia (TP)</option>
                <option value="ROC League">ROC League</option>
                <option value="Silver League">Silver League</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Modo de importación</label>
              <select
                value={champMode}
                onChange={(e) => setChampMode(e.target.value as ChampImportMode)}
                className={INPUT_CLASS}
              >
                <option value="merge">Agregar / actualizar</option>
                <option value="replace_scope">Reemplazar esta clase y liga</option>
                <option value="replace_all">Reemplazar todos</option>
              </select>
            </div>
          </div>
        )
      ) : targetMetric === 'wins' || targetMetric === 'appearances' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLASS}>
              Clase por defecto (si no viene columna C1/C2/AMS)
            </label>
            <select
              value={defaultWinsClass}
              onChange={(e) => setDefaultWinsClass(e.target.value as 'C1' | 'C2' | 'AMS')}
              className={INPUT_CLASS}
            >
              <option value="C1">C1</option>
              <option value="C2">C2</option>
              <option value="AMS">AMS</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Modo de importación</label>
            <select
              value={driverMode}
              onChange={(e) => setDriverMode(e.target.value as DriverImportMode)}
              className={INPUT_CLASS}
            >
              <option value="merge">Agregar / actualizar por piloto</option>
              <option value="replace_metric">Reemplazar solo esta tabla</option>
            </select>
          </div>
        </div>
      ) : targetMetric === 'titles' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLASS}>
              Liga por defecto (si viene columna genérica de Títulos)
            </label>
            <select
              value={defaultTitlesLeague}
              onChange={(e) => setDefaultTitlesLeague(e.target.value as SubLeague)}
              className={INPUT_CLASS}
            >
              <option value="Turismo Promocional">Campeones de la Historia (TP)</option>
              <option value="ROC League">ROC League</option>
              <option value="Silver League">Silver League</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Modo de importación</label>
            <select
              value={driverMode}
              onChange={(e) => setDriverMode(e.target.value as DriverImportMode)}
              className={INPUT_CLASS}
            >
              <option value="merge">Agregar / actualizar por piloto</option>
              <option value="replace_metric">Reemplazar solo esta tabla</option>
            </select>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className={LABEL_CLASS}>Liga por defecto (Títulos / Campeonatos)</label>
            <select
              value={defaultTitlesLeague}
              onChange={(e) => setDefaultTitlesLeague(e.target.value as SubLeague)}
              className={INPUT_CLASS}
            >
              <option value="Turismo Promocional">Campeones de la Historia (TP)</option>
              <option value="ROC League">ROC League</option>
              <option value="Silver League">Silver League</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Clase por defecto (Victorias / Presencias)</label>
            <select
              value={defaultWinsClass}
              onChange={(e) => setDefaultWinsClass(e.target.value as 'C1' | 'C2' | 'AMS')}
              className={INPUT_CLASS}
            >
              <option value="C2">C2</option>
              <option value="C1">C1</option>
              <option value="AMS">AMS</option>
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Modo de importación</label>
            <select
              value={driverMode}
              onChange={(e) => setDriverMode(e.target.value as DriverImportMode)}
              className={INPUT_CLASS}
            >
              <option value="merge">Agregar / actualizar por piloto</option>
              <option value="replace_all">Reemplazar todos</option>
            </select>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="rounded-xl border border-red-400/35 bg-red-500/15 px-3 py-2 text-xs font-semibold text-red-200">
          {errorMsg}
        </p>
      )}

      {/* Vista previa */}
      {kind === 'champions' && championsPreview && (
        <div className="space-y-2.5 rounded-xl border border-slate-600/50 bg-[#1a253a] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-50">
              {championsPreview.items.length} registros listos para importar
              {championsPreview.skipped > 0
                ? ` · ${championsPreview.skipped} filas ignoradas`
                : ''}
            </span>
            {championsPreview.detectedHeaders.length > 0 && (
              <span className="text-[11px] text-slate-400">
                Columnas: {championsPreview.detectedHeaders.join(' | ')}
              </span>
            )}
          </div>

          {championsPreview.warnings.map((w, idx) => (
            <p
              key={idx}
              className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] text-amber-200"
            >
              {w}
            </p>
          ))}

          {championsPreview.items.length > 0 && (
            <div className="max-h-56 overflow-auto rounded-lg border border-slate-600/50 bg-[#0d1422]">
              <table className="w-full min-w-[480px] text-left text-[11px]">
                <thead className="sticky top-0 bg-[#0f1726] font-bold uppercase text-slate-200">
                  <tr>
                    <th className="px-2.5 py-2">Temp.</th>
                    <th className="px-2.5 py-2">Año</th>
                    <th className="px-2.5 py-2">Campeón</th>
                    <th className="px-2.5 py-2">Subcampeón</th>
                    <th className="px-2.5 py-2">Tercero</th>
                  </tr>
                </thead>
                <tbody>
                  {championsPreview.items.slice(0, 20).map((row) => (
                    <tr key={row.id} className="border-t border-slate-700/60 odd:bg-[#1a253a] even:bg-[#141d2e]">
                      <td className="px-2.5 py-1.5 font-bold tabular-nums text-[#38bdf8]">
                        {row.seasonLabel}
                      </td>
                      <td className="px-2.5 py-1.5 tabular-nums text-slate-300">
                        {row.year > 0 ? row.year : '—'}
                      </td>
                      <td className="px-2.5 py-1.5 font-semibold text-slate-50">
                        {row.championName}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-300">
                        {row.runnerUpName || '—'}
                      </td>
                      <td className="px-2.5 py-1.5 text-slate-400">
                        {row.thirdPlaceName || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {championsPreview.items.length > 20 && (
                <p className="border-t border-slate-700/60 bg-[#0f1726] px-3 py-1.5 text-center text-[11px] text-slate-400">
                  Mostrando 20 de {championsPreview.items.length} registros.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {kind === 'drivers' && driversPreview && (
        <div className="space-y-2.5 rounded-xl border border-slate-600/50 bg-[#1a253a] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-slate-50">
              {driversPreview.items.length} pilotos listos para importar
              {driversPreview.skipped > 0
                ? ` · ${driversPreview.skipped} filas ignoradas`
                : ''}
            </span>
            {driversPreview.detectedHeaders.length > 0 && (
              <span className="text-[11px] text-slate-400">
                Columnas: {driversPreview.detectedHeaders.join(' | ')}
              </span>
            )}
          </div>

          {driversPreview.warnings.map((w, idx) => (
            <p
              key={idx}
              className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] text-amber-200"
            >
              {w}
            </p>
          ))}

          {driversPreview.items.length > 0 && (
            <div className="max-h-56 overflow-auto rounded-lg border border-slate-600/50 bg-[#0d1422]">
              <table className="w-full min-w-[420px] text-left text-[11px]">
                <thead className="sticky top-0 bg-[#0f1726] font-bold uppercase text-slate-200">
                  <tr>
                    <th className="px-2.5 py-2">Piloto</th>
                    {(!targetMetric || targetMetric === 'wins') && (
                      <>
                        <th className="px-2.5 py-2 text-center">Vic. C1/C2/AMS</th>
                        <th className="px-2.5 py-2 text-right">Total Vic.</th>
                      </>
                    )}
                    {(!targetMetric || targetMetric === 'titles') && (
                      <>
                        <th className="px-2.5 py-2 text-center">Hist./ROC/Silv.</th>
                        <th className="px-2.5 py-2 text-right">Total Tít.</th>
                      </>
                    )}
                    {(!targetMetric || targetMetric === 'appearances') && (
                      <>
                        <th className="px-2.5 py-2 text-center">Pres. C1/C2/AMS</th>
                        <th className="px-2.5 py-2 text-right">Total Pres.</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {driversPreview.items.slice(0, 20).map((row) => (
                    <tr key={row.id} className="border-t border-slate-700/60 odd:bg-[#1a253a] even:bg-[#141d2e]">
                      <td className="px-2.5 py-1.5 font-semibold text-slate-50">
                        {row.pilotName}
                      </td>
                      {(!targetMetric || targetMetric === 'wins') && (
                        <>
                          <td className="px-2.5 py-1.5 text-center tabular-nums text-slate-300">
                            {row.winsC1} / {row.winsC2} / {row.winsAms}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-bold tabular-nums text-[#38bdf8]">
                            {row.totalWins}
                          </td>
                        </>
                      )}
                      {(!targetMetric || targetMetric === 'titles') && (
                        <>
                          <td className="px-2.5 py-1.5 text-center tabular-nums text-slate-300">
                            {row.titlesTp} / {row.titlesRoc} / {row.titlesSilver}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-bold tabular-nums text-[#38bdf8]">
                            {row.totalTitles}
                          </td>
                        </>
                      )}
                      {(!targetMetric || targetMetric === 'appearances') && (
                        <>
                          <td className="px-2.5 py-1.5 text-center tabular-nums text-slate-300">
                            {row.appearancesC1 ?? 0} / {row.appearancesC2 ?? 0} / {row.appearancesAms ?? 0}
                          </td>
                          <td className="px-2.5 py-1.5 text-right font-bold tabular-nums text-slate-50">
                            {row.totalAppearances ?? 0}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {driversPreview.items.length > 20 && (
                <p className="border-t border-slate-700/60 bg-[#0f1726] px-3 py-1.5 text-center text-[11px] text-slate-400">
                  Mostrando 20 de {driversPreview.items.length} pilotos.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Acciones */}
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={readyCount === 0 || importing}
          onClick={() => void handleConfirmImport()}
          className="rounded-xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-5 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          {importing
            ? 'Importando...'
            : readyCount > 0
              ? `Importar ${readyCount} ${kind === 'champions' ? 'registros' : 'pilotos'}`
              : 'Importar'}
        </button>
      </div>
    </div>
  );
}
