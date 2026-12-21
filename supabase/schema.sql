-- =============================================================================
-- L.A.P.S. (Liga Argentina de Pilotos de Simulators)
-- Esquema PostgreSQL para Supabase
--
-- Reglas de negocio estructurales:
--   1. Competencia 100% individual por piloto (sin tablas ni columnas de escuderias).
--   2. Unico metodo de pago permitido: transferencia bancaria
--      (payment_method = 'transfer' con comprobante en receipt_url / transfer_reference).
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Administradores autorizados
-- -----------------------------------------------------------------------------
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'admin' check (role in ('admin', 'commissar')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  );
$$;

-- Trigger helper para updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. Campeonatos
-- -----------------------------------------------------------------------------
create table if not exists public.championships (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  season_code text not null,
  simulator text not null check (simulator in ('rFactor', 'Automobilista')),
  race_class text not null check (race_class in ('C1', 'C2', 'Automobilista')),
  status text not null check (status in ('active', 'upcoming', 'finished')),
  race_day text not null,
  start_date date not null,
  end_date date not null,
  total_rounds integer not null check (total_rounds > 0),
  entry_fee_ars integer not null check (entry_fee_ars >= 0),
  max_drivers integer not null default 32 check (max_drivers > 0),
  description text not null default '',
  rules_summary jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_championships_updated_at
before update on public.championships
for each row execute function public.set_updated_at();

create index if not exists idx_championships_status on public.championships(status);
create index if not exists idx_championships_class on public.championships(race_class);

-- -----------------------------------------------------------------------------
-- 3. Tabla de Posiciones (exclusivamente individual por piloto)
-- -----------------------------------------------------------------------------
create table if not exists public.standings (
  id uuid primary key default gen_random_uuid(),
  championship_id uuid not null references public.championships(id) on delete cascade,
  race_class text not null check (race_class in ('C1', 'C2', 'Automobilista')),
  sub_league text check (sub_league is null or sub_league in ('ROC League', 'Silver League', 'Turismo Promocional')),
  pilot_name text not null,
  car_model text not null,
  car_number integer not null check (car_number > 0 and car_number <= 999),
  points numeric(7,2) not null default 0,
  wins integer not null default 0 check (wins >= 0),
  podiums integer not null default 0 check (podiums >= 0),
  fastest_laps integer not null default 0 check (fastest_laps >= 0),
  races_started integer not null default 0 check (races_started >= 0),
  updated_at timestamptz not null default now(),
  unique (championship_id, pilot_name)
);

create trigger trg_standings_updated_at
before update on public.standings
for each row execute function public.set_updated_at();

create index if not exists idx_standings_class_points on public.standings(race_class, points desc);

-- -----------------------------------------------------------------------------
-- 4. Fechas / Rondas
-- -----------------------------------------------------------------------------
create table if not exists public.rounds (
  id uuid primary key default gen_random_uuid(),
  championship_id uuid not null references public.championships(id) on delete cascade,
  round_number integer not null check (round_number > 0),
  name text not null,
  circuit text not null,
  race_class text not null check (race_class in ('C1', 'C2', 'Automobilista')),
  simulator text not null check (simulator in ('rFactor', 'Automobilista')),
  race_date timestamptz not null,
  status text not null check (status in ('upcoming', 'completed')),
  fastest_lap_pilot text,
  fastest_lap_time text,
  fastest_lap_number integer,
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (championship_id, round_number)
);

create index if not exists idx_rounds_date on public.rounds(race_date desc);
create index if not exists idx_rounds_class_status on public.rounds(race_class, status);

-- -----------------------------------------------------------------------------
-- 5. Resultados semanales por fecha (individual por piloto)
-- -----------------------------------------------------------------------------
create table if not exists public.race_results (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  position integer not null check (position > 0),
  pilot_name text not null,
  car_model text not null,
  car_number integer not null check (car_number > 0 and car_number <= 999),
  laps integer not null check (laps >= 0),
  total_time_or_gap text not null,
  best_lap text not null,
  points numeric(6,2) not null default 0,
  is_fastest_lap boolean not null default false,
  has_penalty boolean not null default false,
  unique (round_id, pilot_name)
);

create index if not exists idx_race_results_round_pos on public.race_results(round_id, position asc);

-- -----------------------------------------------------------------------------
-- 6. Sanciones del Comisariato Deportivo
-- -----------------------------------------------------------------------------
create table if not exists public.sanctions (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds(id) on delete cascade,
  pilot_name text not null,
  car_number integer not null check (car_number > 0 and car_number <= 999),
  sanction_type text not null check (
    sanction_type in ('time_penalty', 'position_penalty', 'grid_drop', 'reprimand', 'exclusion')
  ),
  penalty_detail text not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_sanctions_round on public.sanctions(round_id);

-- -----------------------------------------------------------------------------
-- 7. Campeones Historicos (ROC League, Silver League, Turismo Promocional)
-- -----------------------------------------------------------------------------
create table if not exists public.historical_champions (
  id uuid primary key default gen_random_uuid(),
  race_class text not null check (race_class in ('C1', 'C2')),
  league text not null check (league in ('ROC League', 'Silver League', 'Turismo Promocional')),
  season_number integer not null check (season_number > 0),
  season_label text not null,
  year integer not null check (year >= 2008 and year <= 2100),
  champion_name text not null,
  runner_up_name text not null,
  third_place_name text,
  notes text,
  unique (race_class, league, season_number)
);

create index if not exists idx_hist_champ_class_league
  on public.historical_champions(race_class, league, season_number desc);

-- -----------------------------------------------------------------------------
-- 8. Estadisticas Historicas Acumuladas por Piloto
-- -----------------------------------------------------------------------------
create table if not exists public.historical_driver_stats (
  id uuid primary key default gen_random_uuid(),
  pilot_name text not null unique,
  wins_c1 integer not null default 0 check (wins_c1 >= 0),
  wins_c2 integer not null default 0 check (wins_c2 >= 0),
  wins_ams integer not null default 0 check (wins_ams >= 0),
  total_wins integer generated always as (wins_c1 + wins_c2 + wins_ams) stored,
  titles_tp integer not null default 0 check (titles_tp >= 0),
  titles_roc integer not null default 0 check (titles_roc >= 0),
  titles_silver integer not null default 0 check (titles_silver >= 0),
  total_titles integer generated always as (titles_tp + titles_roc + titles_silver) stored,
  active_since_season text not null default 'T1',
  updated_at timestamptz not null default now()
);

create trigger trg_hist_stats_updated_at
before update on public.historical_driver_stats
for each row execute function public.set_updated_at();

create index if not exists idx_hist_stats_wins on public.historical_driver_stats(total_wins desc);
create index if not exists idx_hist_stats_titles on public.historical_driver_stats(total_titles desc);

-- -----------------------------------------------------------------------------
-- 9. Inscripciones (UNICO metodo de pago: transferencia bancaria)
-- -----------------------------------------------------------------------------
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  receipt_code text not null unique,
  championship_id uuid not null references public.championships(id) on delete restrict,
  pilot_name text not null,
  email text not null,
  whatsapp text not null,
  simulator text not null check (simulator in ('rFactor', 'Automobilista')),
  race_class text not null check (race_class in ('C1', 'C2', 'Automobilista')),
  car_model text not null,
  car_number integer not null check (car_number > 0 and car_number <= 999),
  amount_ars integer not null check (amount_ars > 0),
  payment_method text not null default 'transfer' check (payment_method = 'transfer'),
  transfer_reference text not null default '',
  receipt_url text,
  status text not null default 'pending_review' check (
    status in ('pending_review', 'approved', 'rejected')
  ),
  admin_notes text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_registrations_status on public.registrations(status, created_at desc);
create index if not exists idx_registrations_receipt_code on public.registrations(receipt_code);

-- -----------------------------------------------------------------------------
-- 10. Row Level Security (RLS)
-- -----------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.championships enable row level security;
alter table public.standings enable row level security;
alter table public.rounds enable row level security;
alter table public.race_results enable row level security;
alter table public.sanctions enable row level security;
alter table public.historical_champions enable row level security;
alter table public.historical_driver_stats enable row level security;
alter table public.registrations enable row level security;

-- admin_users: cada admin lee su propio registro; admins ven todos
create policy "admin_users_self_read" on public.admin_users
  for select using (auth.uid() = user_id or public.is_admin());

-- Tablas deportivas: lectura publica, escritura solo admin
create policy "championships_public_read" on public.championships for select using (true);
create policy "championships_admin_write" on public.championships for all using (public.is_admin()) with check (public.is_admin());

create policy "standings_public_read" on public.standings for select using (true);
create policy "standings_admin_write" on public.standings for all using (public.is_admin()) with check (public.is_admin());

create policy "rounds_public_read" on public.rounds for select using (true);
create policy "rounds_admin_write" on public.rounds for all using (public.is_admin()) with check (public.is_admin());

create policy "race_results_public_read" on public.race_results for select using (true);
create policy "race_results_admin_write" on public.race_results for all using (public.is_admin()) with check (public.is_admin());

create policy "sanctions_public_read" on public.sanctions for select using (true);
create policy "sanctions_admin_write" on public.sanctions for all using (public.is_admin()) with check (public.is_admin());

create policy "historical_champions_public_read" on public.historical_champions for select using (true);
create policy "historical_champions_admin_write" on public.historical_champions for all using (public.is_admin()) with check (public.is_admin());

create policy "historical_driver_stats_public_read" on public.historical_driver_stats for select using (true);
create policy "historical_driver_stats_admin_write" on public.historical_driver_stats for all using (public.is_admin()) with check (public.is_admin());

-- registrations: insercion publica solo por transferencia y en revision; lectura/edicion solo admin
create policy "registrations_public_insert" on public.registrations
  for insert
  with check (payment_method = 'transfer' and status = 'pending_review');

create policy "registrations_admin_select" on public.registrations
  for select using (public.is_admin());

create policy "registrations_admin_update" on public.registrations
  for update using (public.is_admin()) with check (public.is_admin());

create policy "registrations_admin_delete" on public.registrations
  for delete using (public.is_admin());

-- -----------------------------------------------------------------------------
-- 11. Storage bucket privado para comprobantes de transferencia bancaria
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comprobantes',
  'comprobantes',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy "comprobantes_public_upload" on storage.objects
  for insert
  with check (bucket_id = 'comprobantes');

create policy "comprobantes_admin_read" on storage.objects
  for select
  using (bucket_id = 'comprobantes' and public.is_admin());

create policy "comprobantes_admin_delete" on storage.objects
  for delete
  using (bucket_id = 'comprobantes' and public.is_admin());
