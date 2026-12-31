'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLapsStore } from '@/components/providers/StoreProvider';
import { PageTransition } from '@/components/motion/PageTransition';
import { AdminChampionshipsManager } from '@/components/admin/AdminChampionshipsManager';
import { AdminHistoricalManager } from '@/components/admin/AdminHistoricalManager';
import { AdminHomeBannersManager } from '@/components/admin/AdminHomeBannersManager';
import { AdminRegistrationsManager } from '@/components/admin/AdminRegistrationsManager';
import { AdminSectionAccordion } from '@/components/admin/AdminSectionAccordion';
import { AdminSiteContentManager } from '@/components/admin/AdminSiteContentManager';
import { AdminUpcomingSeasonsManager } from '@/components/admin/AdminUpcomingSeasonsManager';

type SectionKey =
  | 'championships'
  | 'banners'
  | 'upcomingSeasons'
  | 'siteContent'
  | 'transfers'
  | 'history';

export function AdminDashboardClient() {
  const router = useRouter();
  const { data, isSupabaseMode, adminEmail, signOutAdmin, resetDemoData } =
    useLapsStore();
  const [feedback, setFeedback] = useState('');

  // Todas las secciones minimizadas por defecto para un panel simple y claro
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    championships: false,
    banners: false,
    upcomingSeasons: false,
    siteContent: false,
    transfers: false,
    history: false,
  });

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const anyOpen = Object.values(openSections).some(Boolean);

  const minimizeAll = () => {
    setOpenSections({
      championships: false,
      banners: false,
      upcomingSeasons: false,
      siteContent: false,
      transfers: false,
      history: false,
    });
  };

  const flash = (message: string) => {
    setFeedback(message);
    window.setTimeout(() => setFeedback(''), 3800);
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    router.push('/admin/login');
    router.refresh();
  };

  const pendingCount = useMemo(
    () => data.registrations.filter((r) => r.status === 'pending_review').length,
    [data.registrations]
  );

  const openRegCount = useMemo(
    () => data.championships.filter((c) => c.registrationOpen === true && c.status !== 'finished').length,
    [data.championships]
  );

  const publishedUpcomingCount = useMemo(
    () => (data.upcomingSeasons ?? []).filter((c) => c.isPublished).length,
    [data.upcomingSeasons]
  );

  return (
    <PageTransition className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      {/* Cabecera simple */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-500/45 bg-[#162033] p-4 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)] sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#38bdf8]">
              Administración L.A.P.S.
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>Conectado como Admin</span>
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
            Panel de Control
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            {adminEmail ? `Sesión: ${adminEmail} · ` : ''}
            Tocá cualquier apartado para desplegarlo y editarlo.{' '}
            {isSupabaseMode ? 'Supabase activo.' : 'Modo local persistente.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {anyOpen && (
            <button
              type="button"
              onClick={minimizeAll}
              className="rounded-2xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
            >
              Minimizar todo
            </button>
          )}
          {!isSupabaseMode && (
            <button
              type="button"
              onClick={() => {
                resetDemoData();
                flash('Datos demo restablecidos.');
              }}
              className="rounded-2xl border border-slate-500/50 bg-[#1f2d45] px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-400/60 hover:bg-[#283a58]"
            >
              Restablecer demo
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-2 text-xs font-semibold text-red-200 transition-colors hover:bg-red-600 hover:text-white"
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mt-4 rounded-2xl border border-[#38bdf8]/35 bg-[#38bdf8]/15 px-4 py-3 text-sm font-semibold text-sky-200">
          {feedback}
        </div>
      )}

      {/* Todas las secciones en una misma página, minimizadas por defecto */}
      <div className="mt-5 space-y-4">
        <AdminSectionAccordion
          title="Campeonatos"
          subtitle="Editá detalles, imagen o tabla manual de cada clase y volvé a publicar."
          badge={`${data.championships.length} campeonatos`}
          badgeTone="blue"
          open={openSections.championships}
          onToggle={() => toggleSection('championships')}
        >
          <AdminChampionshipsManager onFlash={flash} />
        </AdminSectionAccordion>

        <AdminSectionAccordion
          title="Banners de Inicio"
          subtitle="Editá el carrusel principal de portada y el video destacado de YouTube."
          badge={`${data.homeBanners.length} ${data.homeBanners.length === 1 ? 'banner' : 'banners'}`}
          badgeTone={data.homeBanners.length > 0 ? 'emerald' : 'slate'}
          open={openSections.banners}
          onToggle={() => toggleSection('banners')}
        >
          <AdminHomeBannersManager onFlash={flash} />
        </AdminSectionAccordion>

        <AdminSectionAccordion
          title="Calendario y Próximos Campeonatos"
          subtitle="Editá las fechas, circuitos, horarios y tarjetas visibles en /calendario e Inicio."
          badge={`${publishedUpcomingCount} publicados`}
          badgeTone={publishedUpcomingCount > 0 ? 'emerald' : 'slate'}
          open={openSections.upcomingSeasons}
          onToggle={() => toggleSection('upcomingSeasons')}
        >
          <AdminUpcomingSeasonsManager onFlash={flash} />
        </AdminSectionAccordion>

        <AdminSectionAccordion
          title="Textos y Temporada de la Web"
          subtitle="Editá la temporada actual, títulos de la portada, cinta superior y link de Live Timing."
          badge={data.siteContent.currentSeason}
          badgeTone="blue"
          open={openSections.siteContent}
          onToggle={() => toggleSection('siteContent')}
        >
          <AdminSiteContentManager onFlash={flash} />
        </AdminSectionAccordion>

        <AdminSectionAccordion
          title="Inscripciones y Transferencias"
          subtitle="Creá, editá y publicá inscripciones para pilotos, configurá datos de transferencia/templates y revisá comprobantes."
          badge={`${openRegCount} abiertos · ${pendingCount} pendientes`}
          badgeTone={pendingCount > 0 ? 'amber' : 'emerald'}
          open={openSections.transfers}
          onToggle={() => toggleSection('transfers')}
        >
          <AdminRegistrationsManager onFlash={flash} />
        </AdminSectionAccordion>

        <AdminSectionAccordion
          title="Datos Históricos"
          subtitle="Importá Excel o editá campeones, victorias, títulos y presencias históricas de C1 y C2."
          badge={`${data.historicalChampions.length} temporadas · ${data.historicalDriverStats.length} pilotos`}
          badgeTone="slate"
          open={openSections.history}
          onToggle={() => toggleSection('history')}
        >
          <AdminHistoricalManager onFlash={flash} />
        </AdminSectionAccordion>
      </div>
    </PageTransition>
  );
}
