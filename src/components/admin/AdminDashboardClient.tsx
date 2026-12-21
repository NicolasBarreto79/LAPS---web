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
import { AdminSessionsManager } from '@/components/admin/AdminSessionsManager';
import { AdminSiteContentManager } from '@/components/admin/AdminSiteContentManager';
import { AdminUpcomingSeasonsManager } from '@/components/admin/AdminUpcomingSeasonsManager';

type SectionKey =
  | 'sessions'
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
    sessions: false,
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
      sessions: false,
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

  const resultSeasonCount = useMemo(() => {
    const set = new Set<string>([
      ...data.resultSeasons.map((s) => s.toUpperCase()),
      ...data.resultRounds.map((r) => r.seasonCode.toUpperCase()),
    ]);
    return set.size;
  }, [data.resultSeasons, data.resultRounds]);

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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1d4ed8]">
              Administración L.A.P.S.
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Conectado como Admin</span>
            </span>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Panel de Control
          </h1>
          <p className="mt-1 text-xs text-slate-500">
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
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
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
              className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Restablecer demo
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      {feedback && (
        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-semibold text-[#0c2348]">
          {feedback}
        </div>
      )}

      {/* Todas las secciones en una misma página, minimizadas por defecto */}
      <div className="mt-5 space-y-4">
        <AdminSectionAccordion
          title="Resultados por Fecha"
          subtitle="Entrá a cada temporada para editar las 4 fechas, guardar todo y publicarlas juntas."
          badge={`${resultSeasonCount} ${resultSeasonCount === 1 ? 'temporada' : 'temporadas'}`}
          badgeTone="blue"
          open={openSections.sessions}
          onToggle={() => toggleSection('sessions')}
        >
          <AdminSessionsManager onFlash={flash} />
        </AdminSectionAccordion>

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
          subtitle="Editá el carrusel principal de portada, el video destacado de YouTube y los sponsors."
          badge={`${data.homeBanners.length} banners · ${data.sponsors.length} sponsors`}
          badgeTone={data.homeBanners.length > 0 ? 'emerald' : 'slate'}
          open={openSections.banners}
          onToggle={() => toggleSection('banners')}
        >
          <AdminHomeBannersManager onFlash={flash} />
        </AdminSectionAccordion>

        <AdminSectionAccordion
          title="Próximos Campeonatos (Inicio)"
          subtitle="Editá las tarjetas 'INSCRIBITE A LA NUEVA TEMPORADA' con foto del auto/mod, horario y calendario por fecha."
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
