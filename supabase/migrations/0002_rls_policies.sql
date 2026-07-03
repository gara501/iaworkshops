-- ═══════════════════════════════════════════════════════════════════════════
-- 0002_rls_policies.sql
-- Row Level Security — Nivel B (workshop-scoped, pragmático).
--
-- Modelo de identidad:
--   • ADMIN  = rol `authenticated` de Supabase Auth (una cuenta email/password,
--              la tuya, usada en /admin/login). Acceso total a todo.
--   • PARTICIPANTE = rol `anon` (anon key) que envía su identidad en el header
--              custom `x-participant-id`. RLS lee ese id y filtra por él.
--
-- Nivel B: el header es spoofable a propósito — la separación fuerte es POR
-- WORKSHOP; la separación entre participantes del mismo workshop se apoya
-- también en el frontend. Suficiente para un workshop presencial de bajo riesgo.
-- Para pasar a Nivel A (JWT firmado por participante) solo se reescriben las
-- funciones helper de abajo; las políticas quedan igual.
-- ═══════════════════════════════════════════════════════════════════════════

-- ── Funciones helper ────────────────────────────────────────────────────────

-- id del participante actual, leído del header custom `x-participant-id`.
-- Devuelve null si no viene el header (p. ej. requests de admin).
create or replace function current_participant_id()
returns uuid
language sql
stable
as $$
  select nullif(
    (current_setting('request.headers', true)::json ->> 'x-participant-id'),
    ''
  )::uuid;
$$;

-- true si el request es de un admin autenticado vía Supabase Auth.
create or replace function is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(auth.role() = 'authenticated', false);
$$;

-- ── Activar RLS en todas las tablas (default-deny) ──────────────────────────
alter table workshops    enable row level security;
alter table modules      enable row level security;
alter table participants enable row level security;
alter table exercises    enable row level security;
alter table responses    enable row level security;

-- ═══════════════════════════════════════════════════════════════════════════
-- ADMIN: acceso total a todas las tablas (rol authenticated).
-- ═══════════════════════════════════════════════════════════════════════════
create policy admin_all_workshops    on workshops    for all using (is_admin()) with check (is_admin());
create policy admin_all_modules      on modules      for all using (is_admin()) with check (is_admin());
create policy admin_all_participants on participants for all using (is_admin()) with check (is_admin());
create policy admin_all_exercises    on exercises    for all using (is_admin()) with check (is_admin());
create policy admin_all_responses    on responses    for all using (is_admin()) with check (is_admin());

-- ═══════════════════════════════════════════════════════════════════════════
-- PARTICIPANTE (rol anon con header x-participant-id).
-- ═══════════════════════════════════════════════════════════════════════════

-- workshops: el participante ve SOLO el workshop al que pertenece.
create policy participant_select_own_workshop on workshops
  for select using (
    id = (
      select p.workshop_id from participants p
      where p.id = current_participant_id()
    )
  );

-- participants: el participante ve SOLO su propia fila.
create policy participant_select_self on participants
  for select using (
    id = current_participant_id()
  );

-- modules: el participante ve SOLO los módulos DESBLOQUEADOS de su workshop
-- (order_index <= unlocked_order del workshop al que pertenece).
create policy participant_select_unlocked_modules on modules
  for select using (
    order_index <= (
      select w.unlocked_order
      from workshops w
      join participants p on p.workshop_id = w.id
      where p.id = current_participant_id()
    )
  );

-- exercises: visibles solo si su módulo está desbloqueado en el workshop
-- del participante.
create policy participant_select_unlocked_exercises on exercises
  for select using (
    module_id in (
      select m.id
      from modules m
      join participants p on p.id = current_participant_id()
      join workshops w on w.id = p.workshop_id
      where m.order_index <= w.unlocked_order
    )
  );

-- responses: el participante puede LEER sus propias respuestas.
create policy participant_select_own_responses on responses
  for select using (
    participant_id = current_participant_id()
  );

-- responses: el participante puede INSERTAR respuestas solo a nombre propio
-- y solo para ejercicios de módulos desbloqueados de su workshop.
create policy participant_insert_own_responses on responses
  for insert with check (
    participant_id = current_participant_id()
    and exercise_id in (
      select e.id
      from exercises e
      join modules m on m.id = e.module_id
      join participants p on p.id = current_participant_id()
      join workshops w on w.id = p.workshop_id
      where m.order_index <= w.unlocked_order
    )
  );

-- responses: el participante puede ACTUALIZAR solo sus propias respuestas.
create policy participant_update_own_responses on responses
  for update
  using (participant_id = current_participant_id())
  with check (participant_id = current_participant_id());

-- Nota: no damos DELETE a participantes. Solo el admin puede borrar (policy admin_all_responses).
