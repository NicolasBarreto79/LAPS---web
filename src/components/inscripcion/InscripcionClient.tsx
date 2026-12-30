'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { z } from 'zod';
import { Check, FileUp } from 'lucide-react';
import { LapsCrest } from '@/components/branding/LapsCrest';
import { WhatsAppBrandIcon } from '@/components/branding/SocialIcons';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { PageTransition } from '@/components/motion/PageTransition';
import { LEAGUE_CONFIG } from '@/config/league';
import { submitRegistration, type TemplateDeliveryResult } from '@/lib/repository';
import { buildWhatsAppReceiptUrl, cn, formatArs, formatDateAr } from '@/lib/utils';
import type { RaceClass, Registration, Simulator, SkinChoice } from '@/types/laps';

const driverSchema = z.object({
  pilotName: z.string().trim().min(3, 'Ingresá tu nombre y apellido completo.'),
  email: z.string().trim().email('Ingresá un email válido.'),
  whatsapp: z.string().trim().min(8, 'Ingresá un número de WhatsApp válido.'),
  championshipId: z.string().min(1, 'No hay un campeonato habilitado para esta selección.'),
  carNumberRaw: z
    .string()
    .trim()
    .refine(
      (val) => {
        if (!val) return true;
        const n = Number(val);
        return Number.isInteger(n) && n >= 1 && n <= 999;
      },
      'El número de auto es opcional; si lo ingresás debe estar entre 1 y 999.'
    ),
});

const RFACTOR_BOTH_DISCOUNT_ARS = 2000;

type RfactorSelection = 'C1' | 'C2' | 'BOTH';

const FIELD_CLASS =
  'w-full rounded-2xl border border-white/15 bg-[#161c2a] px-4 py-3 text-base text-[#F2F2F2] placeholder:text-slate-500 focus:border-[#438FCB] focus:bg-[#1a2233] focus:outline-none focus:ring-2 focus:ring-[#438FCB]/30 sm:text-sm';

export function InscripcionClient() {
  const { data, refresh } = useLapsStore();
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get('championship') ?? '';

  // SOLO campeonatos habilitados desde Admin y no finalizados
  const openChampionships = useMemo(
    () =>
      data.championships.filter(
        (c) => c.registrationOpen === true && c.status !== 'finished'
      ),
    [data.championships]
  );

  const hasUserSelectedRef = useRef(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [simulator, setSimulator] = useState<Simulator>('rFactor');
  const [rfactorClass, setRfactorClass] = useState<RfactorSelection>('C2');
  const [championshipId, setChampionshipId] = useState('');
  const [c1ChampionshipId, setC1ChampionshipId] = useState('');
  const [c2ChampionshipId, setC2ChampionshipId] = useState('');
  const [pilotName, setPilotName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [carNumber, setCarNumber] = useState('');
  const [skinChoice, setSkinChoice] = useState<SkinChoice>('league_extra');
  const [transferReference, setTransferReference] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [formError, setFormError] = useState('');
  const [submitWarning, setSubmitWarning] = useState('');
  const [templateResult, setTemplateResult] = useState<TemplateDeliveryResult | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [copiedField, setCopiedField] = useState<'alias' | 'cbu' | 'code' | null>(null);
  const [confirmed, setConfirmed] = useState<Registration | null>(null);

  const isBothRfactor = simulator === 'rFactor' && rfactorClass === 'BOTH';

  const activeRaceClass: RaceClass =
    simulator === 'Automobilista'
      ? 'Automobilista'
      : rfactorClass === 'BOTH'
        ? 'C1'
        : rfactorClass;

  const openC1 = useMemo(
    () =>
      openChampionships.filter(
        (c) => c.simulator === 'rFactor' && c.raceClass === 'C1'
      ),
    [openChampionships]
  );

  const openC2 = useMemo(
    () =>
      openChampionships.filter(
        (c) => c.simulator === 'rFactor' && c.raceClass === 'C2'
      ),
    [openChampionships]
  );

  const matchingChampionships = useMemo(
    () =>
      isBothRfactor
        ? []
        : openChampionships.filter(
            (c) => c.simulator === simulator && c.raceClass === activeRaceClass
          ),
    [isBothRfactor, openChampionships, simulator, activeRaceClass]
  );

  // Respetar ?championship= si está habilitado
  useEffect(() => {
    if (!preselectedId) return;
    const match = openChampionships.find((c) => c.id === preselectedId);
    if (!match) return;
    setSimulator(match.simulator);
    if (match.simulator === 'rFactor' && (match.raceClass === 'C1' || match.raceClass === 'C2')) {
      setRfactorClass(match.raceClass);
    }
    setChampionshipId(match.id);
  }, [preselectedId, openChampionships]);

  // Si no hay coincidencia en la selección inicial por defecto, auto-seleccionar la primera inscripción habilitada
  useEffect(() => {
    if (
      preselectedId ||
      hasUserSelectedRef.current ||
      isBothRfactor ||
      openChampionships.length === 0
    ) {
      return;
    }
    const hasMatch = openChampionships.some(
      (c) => c.simulator === simulator && c.raceClass === activeRaceClass
    );
    if (hasMatch) return;
    const first = openChampionships[0];
    setSimulator(first.simulator);
    if (
      first.simulator === 'rFactor' &&
      (first.raceClass === 'C1' || first.raceClass === 'C2')
    ) {
      setRfactorClass(first.raceClass);
    }
  }, [openChampionships, preselectedId, isBothRfactor, simulator, activeRaceClass]);

  // Mantener championshipId sincronizado con la plataforma/clase elegida
  useEffect(() => {
    if (isBothRfactor) return;
    if (matchingChampionships.length === 0) {
      setChampionshipId('');
      return;
    }
    const stillValid = matchingChampionships.some((c) => c.id === championshipId);
    if (!stillValid) {
      setChampionshipId(matchingChampionships[0].id);
    }
  }, [isBothRfactor, matchingChampionships, championshipId]);

  useEffect(() => {
    if (openC1.length === 0) {
      setC1ChampionshipId('');
      return;
    }
    if (!openC1.some((c) => c.id === c1ChampionshipId)) {
      setC1ChampionshipId(openC1[0].id);
    }
  }, [openC1, c1ChampionshipId]);

  useEffect(() => {
    if (openC2.length === 0) {
      setC2ChampionshipId('');
      return;
    }
    if (!openC2.some((c) => c.id === c2ChampionshipId)) {
      setC2ChampionshipId(openC2[0].id);
    }
  }, [openC2, c2ChampionshipId]);

  const selectedChamp = useMemo(
    () =>
      matchingChampionships.find((c) => c.id === championshipId) ??
      matchingChampionships[0] ??
      null,
    [matchingChampionships, championshipId]
  );

  const selectedC1 = useMemo(
    () => openC1.find((c) => c.id === c1ChampionshipId) ?? openC1[0] ?? null,
    [openC1, c1ChampionshipId]
  );

  const selectedC2 = useMemo(
    () => openC2.find((c) => c.id === c2ChampionshipId) ?? openC2[0] ?? null,
    [openC2, c2ChampionshipId]
  );

  const bothReady = isBothRfactor && Boolean(selectedC1 && selectedC2);
  const canProceed = isBothRfactor ? bothReady : Boolean(selectedChamp);

  const subtotalArs =
    bothReady && selectedC1 && selectedC2
      ? selectedC1.entryFeeArs + selectedC2.entryFeeArs
      : selectedChamp?.entryFeeArs ?? 0;

  const discountArs =
    bothReady && selectedC1 && selectedC2
      ? Math.min(RFACTOR_BOTH_DISCOUNT_ARS, subtotalArs)
      : 0;

  const totalAmountArs = Math.max(0, subtotalArs - discountArs);

  const handleCopy = async (text: string, field: 'alias' | 'cbu' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setCopiedField(null);
    }
  };

  const goToPaymentStep = () => {
    setFormError('');
    const parsed = driverSchema.safeParse({
      pilotName,
      email,
      whatsapp,
      championshipId: isBothRfactor
        ? bothReady && selectedC1
          ? selectedC1.id
          : ''
        : selectedChamp?.id ?? '',
      carNumberRaw: carNumber,
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Revisá los datos del piloto.');
      return;
    }

    setStep(2);
  };

  const handleConfirm = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    setSubmitWarning('');

    if (!canProceed) {
      setFormError(
        isBothRfactor
          ? 'Para anotarte en ambas clases deben estar habilitadas Clase 1 y Clase 2.'
          : 'No hay campeonato habilitado seleccionado.'
      );
      return;
    }

    if (!receiptFile && transferReference.trim().length < 4) {
      setFormError(
        'Adjuntá el comprobante de transferencia o ingresá el número de referencia bancaria (mín. 4 caracteres).'
      );
      return;
    }

    const parsedNumber = carNumber.trim() ? Number(carNumber.trim()) : null;

    setSubmitting(true);
    try {
      const targetChampId =
        isBothRfactor && selectedC1 ? selectedC1.id : selectedChamp!.id;
      const targetChampName =
        isBothRfactor && selectedC1 && selectedC2
          ? selectedC1.name === selectedC2.name
            ? `${selectedC1.name} (Clase 1 y Clase 2)`
            : `${selectedC1.name} + ${selectedC2.name}`
          : selectedChamp!.name;
      const targetRaceClass = isBothRfactor ? 'C1+C2' : activeRaceClass;
      const targetSeasonCode =
        isBothRfactor && selectedC1 && selectedC2
          ? selectedC1.seasonCode || selectedC2.seasonCode || data.siteContent.currentSeason
          : selectedChamp!.seasonCode || data.siteContent.currentSeason;

      const result = await submitRegistration(
        {
          championshipId: targetChampId,
          championshipName: targetChampName,
          pilotName,
          email,
          whatsapp,
          simulator,
          raceClass: targetRaceClass,
          carNumber: parsedNumber,
          skinChoice,
          amountArs: totalAmountArs,
          transferReference,
          receiptFile,
        },
        targetSeasonCode
      );
      if (result.warning) setSubmitWarning(result.warning);
      setTemplateResult(result.templateDelivery);
      setConfirmed(result.registration);
      await refresh();
      setStep(3);
    } finally {
      setSubmitting(false);
    }
  };

  const bankAlias = data.siteContent.bankAlias || LEAGUE_CONFIG.bankTransfer.alias;
  const bankCbu = data.siteContent.bankCbu || LEAGUE_CONFIG.bankTransfer.cbu;
  const bankHolder = data.siteContent.bankHolder || LEAGUE_CONFIG.bankTransfer.holder;
  const bankName = data.siteContent.bankName || LEAGUE_CONFIG.bankTransfer.bankName;

  const platformTemplateUrl = confirmed
    ? confirmed.simulator === 'Automobilista'
      ? templateResult?.templateUrl || data.siteContent.skinTemplatesAmsUrl
      : templateResult?.templateUrl || data.siteContent.skinTemplatesRfactorUrl
    : '';

  return (
    <PageTransition className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-neon">
          Inscripción Individual
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-txt-primary sm:text-4xl">
          Inscripción y Transferencia
        </h1>
        <p className="mt-2 text-sm text-txt-secondary sm:text-base">
          Completá tus datos de piloto y realizá el pago mediante{' '}
          <strong className="font-semibold text-txt-primary">Transferencia Bancaria</strong>{' '}
          (único medio de pago habilitado).
        </p>
      </div>

      {/* Stepper */}
      <div className="mt-6 grid grid-cols-3 gap-2 sm:mt-8 sm:gap-3">
        {[
          { n: 1, title: 'Datos del piloto' },
          { n: 2, title: 'Transferencia Bancaria' },
          { n: 3, title: 'Comprobante digital' },
        ].map((item) => {
          const active = step === item.n;
          const done = step > item.n;
          return (
            <div
              key={item.n}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center text-[11px] leading-tight sm:flex-row sm:gap-2.5 sm:px-3.5 sm:py-3 sm:text-left sm:text-sm',
                active
                  ? 'border-[#438FCB]/40 bg-[#438FCB]/15 text-[#F2F2F2]'
                  : done
                    ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 bg-[#111622] text-slate-400'
              )}
            >
              <span
                className={cn(
                  'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  active
                    ? 'bg-[#1d4ed8] text-white'
                    : done
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 text-slate-300'
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : item.n}
              </span>
              <span className="font-medium sm:truncate">{item.title}</span>
            </div>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {/* PASO 1 */}
        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="surface-panel mt-6 rounded-2xl p-4 sm:rounded-3xl sm:p-8"
          >
            <h2 className="text-xl font-bold text-txt-primary sm:text-2xl">1. Datos del Piloto</h2>
            <p className="mt-1 text-xs text-txt-secondary">
              Todas las inscripciones son individuales. Elegí tu plataforma, clase y tipo de skin.
            </p>

            <div className="mt-6 space-y-5">
              {/* Plataforma */}
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                  Plataforma
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { value: 'rFactor', label: 'rFactor', desc: 'Clase 1 / Clase 2' },
                      { value: 'Automobilista', label: 'Automobilista (AMS)', desc: 'Copa AMS' },
                    ] as const
                  ).map((opt) => {
                    const active = simulator === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          hasUserSelectedRef.current = true;
                          setSimulator(opt.value);
                        }}
                        className={cn(
                          'flex flex-col items-start rounded-2xl border px-4 py-3 text-left transition-all',
                          active
                            ? 'border-[#438FCB] bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white shadow-sm'
                            : 'border-white/15 bg-[#161c2a] text-[#F2F2F2] hover:bg-[#1d2536]'
                        )}
                      >
                        <span className="text-sm font-extrabold">{opt.label}</span>
                        <span
                          className={cn(
                            'text-[11px]',
                            active ? 'text-white/80' : 'text-slate-400'
                          )}
                        >
                          {opt.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clase (solo si elige rFactor) */}
              {simulator === 'rFactor' && (
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                    Clase de rFactor
                  </label>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {(
                      [
                        { value: 'C1', label: 'Clase 1', desc: 'Lunes 22:00 hs', badge: '' },
                        { value: 'C2', label: 'Clase 2', desc: 'Martes 22:00 hs', badge: '' },
                        {
                          value: 'BOTH',
                          label: 'Ambas (Clase 1 y Clase 2)',
                          desc: 'Lunes y Martes',
                          badge: '-$ 2.000 DTO.',
                        },
                      ] as const
                    ).map((cls) => {
                      const active = rfactorClass === cls.value;
                      return (
                        <button
                          key={cls.value}
                          type="button"
                          onClick={() => {
                            hasUserSelectedRef.current = true;
                            setRfactorClass(cls.value);
                          }}
                          className={cn(
                            'flex flex-col items-start rounded-2xl border px-4 py-3 text-left transition-all',
                            active
                              ? 'border-[#438FCB] bg-[#1d4ed8] text-white shadow-sm'
                              : cls.value === 'BOTH'
                                ? 'border-[#38bdf8]/35 bg-[#161c2a] text-[#F2F2F2] hover:border-[#38bdf8]/60 hover:bg-[#1d2536]'
                                : 'border-white/15 bg-[#161c2a] text-[#F2F2F2] hover:bg-[#1d2536]'
                          )}
                        >
                          <div className="flex w-full flex-wrap items-center justify-between gap-1.5">
                            <span className="text-sm font-extrabold">{cls.label}</span>
                            {cls.badge && (
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide',
                                  active
                                    ? 'bg-[#38bdf8] text-[#050608]'
                                    : 'border border-[#38bdf8]/40 bg-[#38bdf8]/15 text-[#7dd3fc]'
                                )}
                              >
                                {cls.badge}
                              </span>
                            )}
                          </div>
                          <span
                            className={cn(
                              'mt-0.5 text-[11px]',
                              active ? 'text-white/80' : 'text-slate-400'
                            )}
                          >
                            {cls.desc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Campeonato habilitado */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                  {isBothRfactor ? 'Campeonatos habilitados (Combo Clase 1 y Clase 2)' : 'Campeonato habilitado'}
                </label>
                {isBothRfactor ? (
                  !selectedC1 || !selectedC2 ? (
                    <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-200">
                      Para anotarte en ambas clases deben estar habilitadas Clase 1 y Clase 2 desde Admin. Falta habilitar:{' '}
                      {[
                        !selectedC1 ? 'Clase 1' : null,
                        !selectedC2 ? 'Clase 2' : null,
                      ]
                        .filter(Boolean)
                        .join(' y ')}
                      .
                    </div>
                  ) : (
                    <div className="space-y-3 rounded-2xl border border-[#38bdf8]/35 bg-[#438FCB]/10 p-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-white/10 bg-[#161c2a] p-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                            Clase 1
                          </span>
                          {openC1.length > 1 ? (
                            <select
                              value={c1ChampionshipId}
                              onChange={(e) => setC1ChampionshipId(e.target.value)}
                              className={cn(FIELD_CLASS, 'mt-1.5 py-2 text-xs sm:text-sm')}
                            >
                              {openC1.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({formatArs(c.entryFeeArs)})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <p className="mt-1 text-sm font-bold text-[#F2F2F2]">
                              {selectedC1.name}
                            </p>
                          )}
                          <p className="mt-1 text-xs font-semibold tabular-nums text-slate-300">
                            {formatArs(selectedC1.entryFeeArs)}
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-[#161c2a] p-3">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#38bdf8]">
                            Clase 2
                          </span>
                          {openC2.length > 1 ? (
                            <select
                              value={c2ChampionshipId}
                              onChange={(e) => setC2ChampionshipId(e.target.value)}
                              className={cn(FIELD_CLASS, 'mt-1.5 py-2 text-xs sm:text-sm')}
                            >
                              {openC2.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name} ({formatArs(c.entryFeeArs)})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <p className="mt-1 text-sm font-bold text-[#F2F2F2]">
                              {selectedC2.name}
                            </p>
                          )}
                          <p className="mt-1 text-xs font-semibold tabular-nums text-slate-300">
                            {formatArs(selectedC2.entryFeeArs)}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs">
                        <span className="font-semibold text-emerald-300">
                          Descuento por inscribirte en las 2 clases: -{formatArs(discountArs)}
                        </span>
                        <span className="text-sm font-extrabold tabular-nums text-[#38bdf8]">
                          Total combo: {formatArs(totalAmountArs)}
                        </span>
                      </div>
                    </div>
                  )
                ) : matchingChampionships.length === 0 ? (
                  <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs font-semibold text-amber-200">
                    No hay campeonatos habilitados para inscripción en{' '}
                    {simulator === 'rFactor'
                      ? `rFactor (${rfactorClass === 'C1' ? 'Clase 1' : 'Clase 2'})`
                      : 'AMS'}{' '}
                    actualmente.
                  </div>
                ) : matchingChampionships.length === 1 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#438FCB]/30 bg-[#438FCB]/15 px-4 py-3">
                    <div>
                      <p className="text-sm font-bold text-[#F2F2F2]">
                        {matchingChampionships[0].name}
                      </p>
                      <p className="text-xs text-slate-300">
                        {matchingChampionships[0].simulator} · {matchingChampionships[0].raceClass} ·{' '}
                        {matchingChampionships[0].raceDay}
                      </p>
                    </div>
                    <span className="text-sm font-extrabold tabular-nums text-[#38bdf8]">
                      {formatArs(matchingChampionships[0].entryFeeArs)}
                    </span>
                  </div>
                ) : (
                  <select
                    value={championshipId}
                    onChange={(e) => setChampionshipId(e.target.value)}
                    className={FIELD_CLASS}
                  >
                    {matchingChampionships.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({formatArs(c.entryFeeArs)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Datos personales */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                    Nombre completo del piloto
                  </label>
                  <input
                    type="text"
                    value={pilotName}
                    onChange={(e) => setPilotName(e.target.value)}
                    placeholder="Ej. Lucas Martínez"
                    className={FIELD_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                    Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="piloto@correo.com"
                    className={FIELD_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+54 9 11 1234 5678"
                    className={FIELD_CLASS}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                    Número de auto (opcional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={carNumber}
                    onChange={(e) => setCarNumber(e.target.value)}
                    placeholder="Opcional (1–999)"
                    className={cn(FIELD_CLASS, 'tabular-nums')}
                  />
                </div>
              </div>

              {/* Elección de Skin */}
              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                  ¿Qué skin vas a usar?
                </label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSkinChoice('league_extra')}
                    className={cn(
                      'flex flex-col items-start rounded-2xl border px-4 py-3 text-left transition-all',
                      skinChoice === 'league_extra'
                        ? 'border-[#438FCB] bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white shadow-sm'
                        : 'border-white/15 bg-[#161c2a] text-[#F2F2F2] hover:bg-[#1d2536]'
                    )}
                  >
                    <span className="text-sm font-extrabold">Skin extra de la liga</span>
                    <span
                      className={cn(
                        'mt-0.5 text-[11px]',
                        skinChoice === 'league_extra' ? 'text-white/80' : 'text-slate-400'
                      )}
                    >
                      Usás uno de los diseños ya incluidos en el mod.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSkinChoice('custom_skin')}
                    className={cn(
                      'flex flex-col items-start rounded-2xl border px-4 py-3 text-left transition-all',
                      skinChoice === 'custom_skin'
                        ? 'border-[#438FCB] bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] text-white shadow-sm'
                        : 'border-white/15 bg-[#161c2a] text-[#F2F2F2] hover:bg-[#1d2536]'
                    )}
                  >
                    <span className="text-sm font-extrabold">Skin personalizado</span>
                    <span
                      className={cn(
                        'mt-0.5 text-[11px]',
                        skinChoice === 'custom_skin' ? 'text-white/80' : 'text-slate-400'
                      )}
                    >
                      Te enviamos los templates al correo para pintar tu auto.
                    </span>
                  </button>
                </div>

                {skinChoice === 'custom_skin' && (
                  <p className="mt-2.5 rounded-xl border border-[#438FCB]/30 bg-[#438FCB]/15 px-3.5 py-2.5 text-xs font-medium text-sky-100">
                    Al confirmar tu inscripción te enviaremos los templates de pintura a tu correo
                    ({email.trim() || 'el email que ingreses arriba'}) para que realices el diseño.
                  </p>
                )}
              </div>
            </div>

            {formError && (
              <p className="mt-5 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
                {formError}
              </p>
            )}

            <div className="mt-7 flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-white/10 bg-[#161c2a] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
              <div>
                <span className="block text-xs text-slate-400">Arancel por transferencia</span>
                {bothReady && discountArs > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold line-through tabular-nums text-slate-400">
                      {formatArs(subtotalArs)}
                    </span>
                    <span className="text-2xl font-bold tabular-nums text-[#38bdf8]">
                      {formatArs(totalAmountArs)}
                    </span>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      -{formatArs(discountArs)} por 2 clases
                    </span>
                  </div>
                ) : (
                  <span className="text-2xl font-bold tabular-nums text-[#38bdf8]">
                    {canProceed ? formatArs(totalAmountArs) : '—'}
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={!canProceed}
                onClick={goToPaymentStep}
                className="btn-shimmer inline-flex w-full items-center justify-center rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-6 py-3 text-sm font-bold text-white shadow-soft transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                <span>Continuar a Transferencia</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* PASO 2 */}
        {step === 2 && canProceed && (
          <motion.form
            key="step-2"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onSubmit={handleConfirm}
            className="surface-panel mt-6 rounded-2xl p-4 sm:rounded-3xl sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-txt-primary sm:text-2xl">
                  2. Transferencia Bancaria
                </h2>
                <p className="mt-1 text-xs text-txt-secondary">
                  Único método de pago habilitado. Realizá la transferencia por el monto exacto y
                  cargá el comprobante.
                </p>
              </div>
              <span className="inline-flex items-center rounded-xl border border-[#438FCB]/30 bg-[#438FCB]/15 px-3.5 py-1.5 text-xs font-semibold text-[#7cc4fa]">
                Solo Transferencia
              </span>
            </div>

            {/* Datos bancarios copiables */}
            <div className="mt-6 space-y-4 rounded-3xl border border-white/10 bg-[#161c2a] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                <div>
                  <span className="block text-xs text-slate-400">Monto exacto a transferir</span>
                  <span className="text-2xl font-bold tabular-nums text-[#38bdf8] sm:text-3xl">
                    {formatArs(totalAmountArs)}
                  </span>
                  {bothReady && discountArs > 0 && (
                    <span className="mt-1 inline-flex rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      Clase 1 y Clase 2 · Incluye descuento de {formatArs(discountArs)}
                    </span>
                  )}
                </div>
                <div className="text-left sm:text-right">
                  <span className="block text-xs text-slate-400">Banco / Titular</span>
                  <span className="block text-sm font-semibold text-[#F2F2F2]">
                    {bankName}
                  </span>
                  <span className="text-xs text-slate-300">
                    {bankHolder}
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col items-start justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#111622] p-3.5 shadow-sm sm:flex-row sm:items-center sm:gap-2">
                  <div className="min-w-0 w-full sm:w-auto">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                      Alias
                    </span>
                    <span className="block break-all text-xs font-bold text-[#F2F2F2] sm:text-sm">
                      {bankAlias}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(bankAlias, 'alias')}
                    className="inline-flex shrink-0 items-center rounded-xl bg-[#438FCB]/20 px-3 py-1.5 text-xs font-semibold text-[#7cc4fa] transition-colors hover:bg-[#438FCB] hover:text-white"
                  >
                    {copiedField === 'alias' ? 'Copiado' : 'Copiar'}
                  </button>
                </div>

                <div className="flex flex-col items-start justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#111622] p-3.5 shadow-sm sm:flex-row sm:items-center sm:gap-2">
                  <div className="min-w-0 w-full sm:w-auto">
                    <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                      CBU
                    </span>
                    <span className="block break-all text-xs font-bold tabular-nums text-[#F2F2F2] sm:text-sm">
                      {bankCbu}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(bankCbu, 'cbu')}
                    className="inline-flex shrink-0 items-center rounded-xl bg-[#438FCB]/20 px-3 py-1.5 text-xs font-semibold text-[#7cc4fa] transition-colors hover:bg-[#438FCB] hover:text-white"
                  >
                    {copiedField === 'cbu' ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>
            </div>

            {/* Subida de comprobante y referencia */}
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Subir comprobante (PNG, JPG, WEBP o PDF · máx. 5 MB)
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#161c2a] px-4 py-6 text-center transition-all hover:border-[#438FCB] hover:bg-[#438FCB]/10">
                  <FileUp className="h-6 w-6 text-[#38bdf8]" />
                  <span className="mt-2 text-xs font-medium text-[#F2F2F2]">
                    {receiptFile ? receiptFile.name : 'Seleccionar archivo del comprobante'}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    Opcional si ingresás la referencia bancaria
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    className="sr-only"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-txt-secondary">
                  Referencia / Nº de operación bancaria
                </label>
                <input
                  type="text"
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  placeholder="Ej. COELSA-984512004"
                  className={cn(FIELD_CLASS, 'tabular-nums')}
                />
                <p className="mt-2 text-xs text-txt-muted">
                  También podrás adjuntar la captura al enviar el mensaje prearmado por WhatsApp.
                </p>
              </div>
            </div>

            {formError && (
              <p className="mt-5 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-200">
                {formError}
              </p>
            )}

            <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 rounded-2xl border border-white/10 bg-[#161c2a] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-[#F2F2F2] shadow-sm hover:bg-white/10"
              >
                Volver
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-shimmer inline-flex items-center justify-center rounded-2xl bg-[#0c2348] bg-gradient-to-r from-[#0c2348] to-[#1d4ed8] px-6 py-3 text-sm font-bold text-white shadow-soft transition-transform hover:-translate-y-0.5 disabled:opacity-50"
              >
                <span>{submitting ? 'Generando comprobante...' : 'Confirmar Inscripción'}</span>
              </button>
            </div>
          </motion.form>
        )}

        {/* PASO 3: Comprobante digital */}
        {step === 3 && confirmed && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="surface-panel mt-6 rounded-2xl p-4 sm:rounded-3xl sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
              <div className="flex items-center gap-3.5">
                <LapsCrest size="md" />
                <div>
                  <h2 className="text-xl font-bold text-[#F2F2F2] sm:text-2xl">
                    Comprobante Digital Generado
                  </h2>
                  <p className="text-xs text-slate-400">
                    Enviá este comprobante por WhatsApp para agilizar la validación.
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-3.5 py-1 text-xs font-semibold text-amber-200">
                Pendiente de revisión
              </span>
            </div>

            <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-white/10 bg-[#161c2a] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
              <div className="min-w-0">
                <span className="block text-[11px] uppercase tracking-widest text-slate-400">
                  Código Único de Inscripción
                </span>
                <span className="block break-all text-lg font-bold tracking-wider tabular-nums text-[#38bdf8] sm:text-2xl">
                  {confirmed.receiptCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(confirmed.receiptCode, 'code')}
                className="inline-flex w-full items-center justify-center rounded-xl bg-[#438FCB]/20 px-3.5 py-2 text-xs font-semibold text-[#7cc4fa] transition-colors hover:bg-[#438FCB] hover:text-white sm:w-auto"
              >
                {copiedField === 'code' ? 'Código copiado' : 'Copiar código'}
              </button>
            </div>

            <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#161c2a] p-4">
                <dt className="text-xs text-slate-400">Piloto</dt>
                <dd className="mt-0.5 font-semibold text-[#F2F2F2]">{confirmed.pilotName}</dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#161c2a] p-4">
                <dt className="text-xs text-slate-400">Campeonato</dt>
                <dd className="mt-0.5 font-semibold text-[#F2F2F2]">
                  {confirmed.championshipName}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#161c2a] p-4">
                <dt className="text-xs text-slate-400">Plataforma / Clase</dt>
                <dd className="mt-0.5 font-medium text-[#F2F2F2]">
                  {confirmed.simulator} ·{' '}
                  {confirmed.raceClass === 'C1+C2'
                    ? 'Clase 1 y Clase 2 (Ambas clases)'
                    : confirmed.raceClass === 'C1'
                      ? 'Clase 1'
                      : confirmed.raceClass === 'C2'
                        ? 'Clase 2'
                        : confirmed.raceClass}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#161c2a] p-4">
                <dt className="text-xs text-slate-400">Número de auto</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-[#38bdf8]">
                  {confirmed.carNumber > 0 ? `#${confirmed.carNumber}` : 'Sin especificar'}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#161c2a] p-4">
                <dt className="text-xs text-slate-400">Skin elegido</dt>
                <dd className="mt-0.5 font-semibold text-[#F2F2F2]">
                  {confirmed.skinChoice === 'custom_skin'
                    ? 'Skin personalizado'
                    : 'Skin extra de la liga'}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#161c2a] p-4">
                <dt className="text-xs text-slate-400">Método y Monto</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-[#38bdf8]">
                  Transferencia Bancaria · {formatArs(confirmed.amountArs)}
                </dd>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#161c2a] p-4 sm:col-span-2">
                <dt className="text-xs text-slate-400">Fecha de emisión</dt>
                <dd className="mt-0.5 text-xs tabular-nums text-slate-200">
                  {formatDateAr(confirmed.createdAt, true)} hs
                </dd>
              </div>
            </dl>

            {/* Aviso de templates para Skin personalizado */}
            {confirmed.skinChoice === 'custom_skin' && (
              <div className="mt-5 space-y-3 rounded-2xl border border-[#438FCB]/30 bg-[#438FCB]/15 p-4 text-xs text-sky-100">
                <p className="font-bold">Templates de pintura — Skin personalizado</p>
                <p className="text-slate-200">
                  {templateResult?.sent
                    ? `Enviamos los templates de pintura a ${confirmed.email}.`
                    : templateResult?.message ||
                      `Tu solicitud de templates quedó registrada para ${confirmed.email}.`}
                </p>
                {platformTemplateUrl && (
                  <a
                    href={platformTemplateUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center rounded-xl bg-[#1d4ed8] px-4 py-2 text-xs font-bold text-white hover:brightness-110"
                  >
                    Descargar templates de pintura
                  </a>
                )}
              </div>
            )}

            {submitWarning && (
              <p className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                {submitWarning}
              </p>
            )}

            <div className="mt-7 flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-white/10 bg-[#161c2a] px-4 py-4 sm:flex-row sm:items-center sm:px-5">
              <a
                href={buildWhatsAppReceiptUrl(confirmed, data.siteContent.whatsappNumber)}
                target="_blank"
                rel="noreferrer"
                className="btn-shimmer inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#25D366] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#1ebe5d] sm:w-auto sm:flex-1"
              >
                <WhatsAppBrandIcon inverted className="h-5 w-5" />
                <span>Enviar comprobante por WhatsApp</span>
              </a>
              <Link
                href="/campeonatos"
                className="inline-flex w-full items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-[#F2F2F2] shadow-sm hover:bg-white/10 sm:w-auto"
              >
                Volver a Campeonatos
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
