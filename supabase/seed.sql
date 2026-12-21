-- =============================================================================
-- L.A.P.S. - Datos seed iniciales para Supabase PostgreSQL
-- Ejecutar despues de supabase/schema.sql
-- Sin escuderias ni equipos; unico metodo de pago: 'transfer'.
-- =============================================================================

insert into public.championships (
  slug, name, season_code, simulator, race_class, status, race_day,
  start_date, end_date, total_rounds, entry_fee_ars, max_drivers, description, rules_summary
) values
(
  'turismo-promocional-t57-c1',
  'Temporada 57 · Clase 1',
  'T57',
  'rFactor',
  'C1',
  'active',
  'Lunes 22:00 hs (ARG)',
  '2026-10-05',
  '2026-12-28',
  10,
  15000,
  32,
  'Division mayor de L.A.P.S. en rFactor. Competencia 100% individual por piloto.',
  '["Modalidad exclusivamente individual por piloto.","Clasificacion 12 min + 2 series + Final 22 vueltas.","Escala 25-20-16-13-11-10-9-8-7-6-5-4-3-2-1 (+1 vuelta rapida).","Pago exclusivo por transferencia bancaria."]'::jsonb
),
(
  'turismo-promocional-t57-c2',
  'Temporada 57 · Clase 2',
  'T57',
  'rFactor',
  'C2',
  'active',
  'Martes 22:00 hs (ARG)',
  '2026-10-06',
  '2026-12-29',
  10,
  14000,
  34,
  'Categoria mas historica y numerosa en rFactor con ROC League y Silver League.',
  '["Modalidad exclusivamente individual por piloto.","Clasificacion 10 min + 2 series + Final 20 vueltas.","Sub-divisiones ROC League y Silver League.","Pago exclusivo por transferencia bancaria."]'::jsonb
),
(
  'copa-automobilista-2026',
  'Copa Especial Automobilista 2026',
  'AMS26',
  'Automobilista',
  'Automobilista',
  'active',
  'Jueves 22:00 hs (ARG)',
  '2026-10-15',
  '2026-12-24',
  8,
  16000,
  28,
  'Torneo de ritmo y estrategia en Automobilista con Stock Car V8.',
  '["Competencia individual por piloto en Automobilista.","Final de 35 minutos con parada obligatoria.","Push-to-Pass: 8 activaciones.","Pago exclusivo por transferencia bancaria."]'::jsonb
),
(
  'turismo-promocional-t58-c1',
  'Temporada 58 · Clase 1 (Apertura)',
  'T58',
  'rFactor',
  'C1',
  'upcoming',
  'Lunes 22:00 hs (ARG)',
  '2027-01-18',
  '2027-03-29',
  10,
  16000,
  32,
  'Apertura 2027 para Clase 1 con dos fechas nocturnas.',
  '["Inscripcion individual limitada a 32 pilotos.","Reserva de dorsal sujeta a transferencia bancaria validada."]'::jsonb
),
(
  'turismo-promocional-t58-c2',
  'Temporada 58 · Clase 2 (Apertura)',
  'T58',
  'rFactor',
  'C2',
  'upcoming',
  'Martes 22:00 hs (ARG)',
  '2027-01-19',
  '2027-03-30',
  10,
  15000,
  34,
  'Apertura 2027 de Clase 2 con ROC League y Silver League.',
  '["Cupo individual de 34 pilotos.","Transferencia bancaria obligatoria."]'::jsonb
),
(
  'turismo-promocional-t56-c1',
  'Temporada 56 · Clase 1',
  'T56',
  'rFactor',
  'C1',
  'finished',
  'Lunes 22:00 hs (ARG)',
  '2026-07-06',
  '2026-09-21',
  10,
  13500,
  32,
  'Campeon individual: Martin Villalba.',
  '["10 fechas completadas.","Campeon: Martin Villalba."]'::jsonb
),
(
  'turismo-promocional-t56-c2',
  'Temporada 56 · Clase 2',
  'T56',
  'rFactor',
  'C2',
  'finished',
  'Martes 22:00 hs (ARG)',
  '2026-07-07',
  '2026-09-22',
  10,
  12500,
  34,
  'Campeon individual TP: Santiago Pereyra.',
  '["10 fechas completadas.","TP: Santiago Pereyra | ROC: Ramiro Quiroga | Silver: Agustin Morales."]'::jsonb
)
on conflict (slug) do nothing;

-- Posiciones iniciales T57 C1
insert into public.standings (championship_id, race_class, pilot_name, car_model, car_number, points, wins, podiums, fastest_laps, races_started)
select id, 'C1', v.pilot_name, v.car_model, v.car_number, v.points, v.wins, v.podiums, v.fastest_laps, v.races_started
from public.championships c
cross join (values
  ('Martin Villalba', 'Fiat Uno Fire', 1, 162, 3, 5, 2, 7),
  ('Lucas Ferraro', 'VW Gol Trend C1', 4, 149, 2, 4, 1, 7),
  ('Nicolas Barreto', 'Fiat Uno Way', 17, 138, 1, 4, 2, 7),
  ('Tomas Aguirre', 'Renault Clio C1', 11, 121, 1, 3, 0, 7),
  ('Federico Ledesma', 'Chevrolet Corsa C1', 28, 109, 0, 2, 1, 7)
) as v(pilot_name, car_model, car_number, points, wins, podiums, fastest_laps, races_started)
where c.slug = 'turismo-promocional-t57-c1'
on conflict (championship_id, pilot_name) do nothing;

-- Posiciones iniciales T57 C2
insert into public.standings (championship_id, race_class, sub_league, pilot_name, car_model, car_number, points, wins, podiums, fastest_laps, races_started)
select id, 'C2', v.sub_league, v.pilot_name, v.car_model, v.car_number, v.points, v.wins, v.podiums, v.fastest_laps, v.races_started
from public.championships c
cross join (values
  ('Turismo Promocional', 'Santiago Pereyra', 'Volkswagen Up!', 1, 168, 3, 6, 3, 7),
  ('ROC League', 'Ramiro Quiroga', 'Chevrolet Corsa Classic', 7, 152, 2, 5, 1, 7),
  ('Turismo Promocional', 'Valentin Sosa', 'Fiat Way', 14, 136, 1, 3, 1, 7),
  ('ROC League', 'Juan Cruz Diaz', 'Ford Ka Viral', 23, 124, 1, 3, 0, 7),
  ('Silver League', 'Agustin Morales', 'Renault Kwid', 31, 112, 0, 2, 1, 7)
) as v(sub_league, pilot_name, car_model, car_number, points, wins, podiums, fastest_laps, races_started)
where c.slug = 'turismo-promocional-t57-c2'
on conflict (championship_id, pilot_name) do nothing;

-- Fechas destacadas
insert into public.rounds (
  championship_id, round_number, name, circuit, race_class, simulator, race_date, status,
  fastest_lap_pilot, fastest_lap_time, fastest_lap_number, notes
)
select c.id, v.round_number, v.name, v.circuit, c.race_class, c.simulator, v.race_date::timestamptz, v.status,
       v.fl_pilot, v.fl_time, v.fl_lap, v.notes
from (values
  ('turismo-promocional-t57-c1', 7, 'Gran Premio de Parana', 'Autodromo Ciudad de Parana', '2026-12-14T22:00:00-03:00', 'completed', 'Martin Villalba', '1:34.812', 14, 'Pista seca.'),
  ('turismo-promocional-t57-c2', 7, 'Gran Premio de San Nicolas', 'Autodromo Juan Maria Traverso', '2026-12-15T22:00:00-03:00', 'completed', 'Santiago Pereyra', '1:38.204', 9, 'Relanzamiento en vuelta 6.'),
  ('turismo-promocional-t57-c1', 8, 'Gran Premio de La Plata', 'Autodromo Roberto Mouras', '2026-12-21T22:00:00-03:00', 'upcoming', null, null, null, 'Fecha nocturna.'),
  ('turismo-promocional-t57-c2', 8, 'Gran Premio de Buenos Aires', 'Autodromo Oscar y Juan Galvez (Circuito 8)', '2026-12-22T22:00:00-03:00', 'upcoming', null, null, null, 'Penultima fecha T57.')
) as v(slug, round_number, name, circuit, race_date, status, fl_pilot, fl_time, fl_lap, notes)
join public.championships c on c.slug = v.slug
on conflict (championship_id, round_number) do nothing;

-- Sanciones de ejemplo
insert into public.sanctions (round_id, pilot_name, car_number, sanction_type, penalty_detail, reason)
select r.id, 'Tomas Aguirre', 11, 'time_penalty', '+5 segundos al tiempo final', 'Exceso reiterado de limites de pista en curva 2.'
from public.rounds r
where r.name = 'Gran Premio de Parana'
limit 1;

-- Historial destacado (T53-T56)
insert into public.historical_champions (race_class, league, season_number, season_label, year, champion_name, runner_up_name, third_place_name)
values
  ('C2', 'Turismo Promocional', 56, 'T56', 2025, 'Santiago Pereyra', 'Ramiro Quiroga', 'Valentin Sosa'),
  ('C2', 'Turismo Promocional', 55, 'T55', 2025, 'Ramiro Quiroga', 'Santiago Pereyra', 'Leandro Ibanez'),
  ('C2', 'ROC League', 56, 'T56', 2025, 'Ramiro Quiroga', 'Juan Cruz Diaz', null),
  ('C2', 'ROC League', 55, 'T55', 2025, 'Juan Cruz Diaz', 'Rodrigo Vega', null),
  ('C2', 'Silver League', 56, 'T56', 2025, 'Agustin Morales', 'Maximiliano Torres', null),
  ('C2', 'Silver League', 55, 'T55', 2025, 'Maximiliano Torres', 'Alan Gimenez', null),
  ('C1', 'Turismo Promocional', 56, 'T56', 2025, 'Martin Villalba', 'Lucas Ferraro', 'Nicolas Barreto'),
  ('C1', 'Turismo Promocional', 55, 'T55', 2025, 'Lucas Ferraro', 'Martin Villalba', 'Tomas Aguirre'),
  ('C1', 'ROC League', 56, 'T56', 2025, 'Nicolas Barreto', 'Tomas Aguirre', null),
  ('C1', 'Silver League', 56, 'T56', 2025, 'Joaquin Salcedo', 'Matias Albornoz', null)
on conflict (race_class, league, season_number) do nothing;

-- Estadisticas acumuladas iniciales
insert into public.historical_driver_stats (pilot_name, wins_c1, wins_c2, wins_ams, titles_tp, titles_roc, titles_silver, active_since_season)
values
  ('Martin Villalba', 68, 14, 11, 7, 3, 0, 'T12'),
  ('Santiago Pereyra', 9, 74, 4, 8, 2, 0, 'T10'),
  ('Lucas Ferraro', 54, 8, 15, 5, 2, 0, 'T18'),
  ('Ramiro Quiroga', 6, 61, 3, 4, 5, 0, 'T19'),
  ('Nicolas Barreto', 42, 19, 7, 3, 4, 1, 'T24'),
  ('Ignacio Castellano', 28, 5, 22, 2, 2, 0, 'T28')
on conflict (pilot_name) do nothing;

-- Inscripcion seed de ejemplo (solo transferencia bancaria)
insert into public.registrations (
  receipt_code, championship_id, pilot_name, email, whatsapp, simulator, race_class,
  car_model, car_number, amount_ars, payment_method, transfer_reference, receipt_url, status
)
select
  'LAPS-T57-A8K2P9', c.id, 'Mateo Villavicencio', 'mateo.villa@mail.com', '+54 9 11 5412 8890',
  'rFactor', 'C2', 'Volkswagen Up!', 124, 14000, 'transfer', 'TRF-20261219-88412', null, 'pending_review'
from public.championships c
where c.slug = 'turismo-promocional-t57-c2'
on conflict (receipt_code) do nothing;
