-- ═══════════════════════════════════════════════════════════════════════════
-- apply_all.sql — TODO el schema en un solo archivo para el SQL Editor.
--
-- Pegá este contenido completo en: Supabase Dashboard → SQL Editor → New query → Run.
-- Es equivalente a correr, en orden: 0001 + 0002 + 0003 + seed.
-- Idempotente en lo posible (seed usa ON CONFLICT); si ya existe parte del
-- schema, borrá primero o corré solo lo que falte.
--
-- Al final crea un workshop de prueba ACTIVO con código TALLER-2026.
-- ═══════════════════════════════════════════════════════════════════════════

-- ────────────────────────── 0001: schema base ──────────────────────────────
create extension if not exists pgcrypto;

do $$ begin
  create type workshop_status as enum ('draft', 'active', 'finished');
exception when duplicate_object then null; end $$;

do $$ begin
  create type exercise_type as enum ('quiz', 'calculo', 'autoria_archivo', 'guiado_local');
exception when duplicate_object then null; end $$;

create table if not exists workshops (
  id              uuid primary key default gen_random_uuid(),
  title           text        not null,
  session_date    date,
  status          workshop_status not null default 'draft',
  unlocked_order  int         not null default 0,
  access_code     text,
  created_at      timestamptz not null default now()
);

create unique index if not exists workshops_access_code_key on workshops (access_code);

create table if not exists modules (
  id                    uuid primary key default gen_random_uuid(),
  order_index           int         not null unique,
  title                 text        not null,
  description           text,
  primary_exercise_type exercise_type,
  created_at            timestamptz not null default now()
);

create table if not exists participants (
  id           uuid primary key default gen_random_uuid(),
  workshop_id  uuid        not null references workshops (id) on delete cascade,
  name         text        not null,
  access_code  text,
  created_at   timestamptz not null default now(),
  unique (workshop_id, access_code)
);
create index if not exists participants_workshop_id_idx on participants (workshop_id);

create table if not exists exercises (
  id              uuid primary key default gen_random_uuid(),
  module_id       uuid        not null references modules (id) on delete cascade,
  order_index     int         not null,
  type            exercise_type not null,
  title           text,
  prompt          text        not null,
  config          jsonb       not null default '{}'::jsonb,
  expected_answer jsonb,
  created_at      timestamptz not null default now(),
  unique (module_id, order_index)
);
create index if not exists exercises_module_id_idx on exercises (module_id);

create table if not exists responses (
  id             uuid primary key default gen_random_uuid(),
  participant_id uuid        not null references participants (id) on delete cascade,
  exercise_id    uuid        not null references exercises (id) on delete cascade,
  content        jsonb,
  is_correct     boolean,
  ai_feedback    text,
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  unique (participant_id, exercise_id)
);
create index if not exists responses_participant_id_idx on responses (participant_id);
create index if not exists responses_exercise_id_idx on responses (exercise_id);

-- ────────────────────────── 0002: RLS ──────────────────────────────────────
create or replace function current_participant_id()
returns uuid language sql stable as $$
  select nullif(
    (current_setting('request.headers', true)::json ->> 'x-participant-id'), ''
  )::uuid;
$$;

create or replace function is_admin()
returns boolean language sql stable as $$
  select coalesce(auth.role() = 'authenticated', false);
$$;

alter table workshops    enable row level security;
alter table modules      enable row level security;
alter table participants enable row level security;
alter table exercises    enable row level security;
alter table responses    enable row level security;

drop policy if exists admin_all_workshops    on workshops;
drop policy if exists admin_all_modules      on modules;
drop policy if exists admin_all_participants on participants;
drop policy if exists admin_all_exercises    on exercises;
drop policy if exists admin_all_responses    on responses;
create policy admin_all_workshops    on workshops    for all using (is_admin()) with check (is_admin());
create policy admin_all_modules      on modules      for all using (is_admin()) with check (is_admin());
create policy admin_all_participants on participants for all using (is_admin()) with check (is_admin());
create policy admin_all_exercises    on exercises    for all using (is_admin()) with check (is_admin());
create policy admin_all_responses    on responses    for all using (is_admin()) with check (is_admin());

drop policy if exists participant_select_own_workshop on workshops;
create policy participant_select_own_workshop on workshops for select using (
  id = (select p.workshop_id from participants p where p.id = current_participant_id())
);

drop policy if exists participant_select_self on participants;
create policy participant_select_self on participants for select using (
  id = current_participant_id()
);

drop policy if exists participant_select_unlocked_modules on modules;
create policy participant_select_unlocked_modules on modules for select using (
  order_index <= (
    select w.unlocked_order from workshops w
    join participants p on p.workshop_id = w.id
    where p.id = current_participant_id()
  )
);

drop policy if exists participant_select_unlocked_exercises on exercises;
create policy participant_select_unlocked_exercises on exercises for select using (
  module_id in (
    select m.id from modules m
    join participants p on p.id = current_participant_id()
    join workshops w on w.id = p.workshop_id
    where m.order_index <= w.unlocked_order
  )
);

drop policy if exists participant_select_own_responses on responses;
create policy participant_select_own_responses on responses for select using (
  participant_id = current_participant_id()
);

drop policy if exists participant_insert_own_responses on responses;
create policy participant_insert_own_responses on responses for insert with check (
  participant_id = current_participant_id()
  and exercise_id in (
    select e.id from exercises e
    join modules m on m.id = e.module_id
    join participants p on p.id = current_participant_id()
    join workshops w on w.id = p.workshop_id
    where m.order_index <= w.unlocked_order
  )
);

drop policy if exists participant_update_own_responses on responses;
create policy participant_update_own_responses on responses for update
  using (participant_id = current_participant_id())
  with check (participant_id = current_participant_id());

-- ────────────────────────── 0003: RPC de login ─────────────────────────────
create or replace function redeem_access_code(p_code text, p_name text)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_workshop       workshops%rowtype;
  v_participant_id uuid;
  v_name           text := nullif(btrim(p_name), '');
begin
  if v_name is null then
    return json_build_object('ok', false, 'error', 'invalid_name');
  end if;

  select * into v_workshop from workshops
  where upper(btrim(access_code)) = upper(btrim(p_code));

  if not found then
    return json_build_object('ok', false, 'error', 'invalid_code');
  end if;
  if v_workshop.status = 'draft' then
    return json_build_object('ok', false, 'error', 'not_started');
  end if;
  if v_workshop.status = 'finished' then
    return json_build_object('ok', false, 'error', 'finished');
  end if;

  insert into participants (workshop_id, name)
  values (v_workshop.id, v_name)
  returning id into v_participant_id;

  return json_build_object('ok', true,
    'participant_id', v_participant_id,
    'workshop_id', v_workshop.id,
    'name', v_name);
end;
$$;

grant execute on function redeem_access_code(text, text) to anon;

-- ────────────────────────── 0004: Realtime en responses ────────────────────
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'responses'
  ) then
    alter publication supabase_realtime add table responses;
  end if;
end $$;

-- ────────────────────────── seed: 11 módulos ───────────────────────────────
insert into modules (order_index, title, description, primary_exercise_type) values
  (1,  'Context Management', 'Cómo Claude Code gestiona la ventana de contexto: qué carga, cuándo resume y cómo mantener sesiones largas sin perder información clave.', 'quiz'),
  (2,  'CLAUDE.md', 'El archivo de instrucciones del proyecto: cómo estructurarlo para guiar el comportamiento del agente, convenciones y contexto persistente.', 'autoria_archivo'),
  (3,  'MCPs (Model Context Protocol)', 'Servidores MCP que extienden a Claude con herramientas y datos externos: qué son, cómo se conectan y casos de uso.', 'quiz'),
  (4,  'Skills', 'Habilidades reutilizables que encapsulan conocimiento y flujos de trabajo: cómo se definen, se invocan y cuándo conviene crear una.', 'autoria_archivo'),
  (5,  'Subagents', 'Delegación de tareas a agentes especializados que corren en paralelo: roles, aislamiento de contexto y orquestación.', 'guiado_local'),
  (6,  'SDD / Speckit', 'Spec-Driven Development: escribir especificaciones que el agente ejecuta, y el toolkit Speckit para estructurar ese flujo.', 'guiado_local'),
  (7,  'Agent Hooks', 'Automatización de comportamiento del harness mediante hooks (pre/post tool, session start, etc.): cuándo se disparan y cómo configurarlos.', 'autoria_archivo'),
  (8,  'Plugins', 'Empaquetado y distribución de extensiones para Claude Code: estructura de un plugin y cómo compartir capacidades.', 'quiz'),
  (9,  'Interfaces', 'Las distintas superficies de Claude Code: CLI, app de escritorio, web e integraciones con IDEs, y cuándo usar cada una.', 'quiz'),
  (10, 'Tokens y Pricing', 'Cómo se cuentan los tokens, el modelo de precios y estrategias para optimizar costo (caching, contexto, elección de modelo).', 'calculo'),
  (11, 'Git Worktrees', 'Uso de git worktrees para aislar trabajo en paralelo: por qué sirven con agentes y cómo integrarlos al flujo.', 'guiado_local')
on conflict (order_index) do update
  set title = excluded.title, description = excluded.description, primary_exercise_type = excluded.primary_exercise_type;

-- ────────────────────────── workshop de prueba ─────────────────────────────
insert into workshops (title, status, access_code, unlocked_order)
values ('Workshop de prueba', 'active', 'TALLER-2026', 0)
on conflict (access_code) do update set status = 'active';

-- Verificación
select 'modules' as tabla, count(*) from modules
union all select 'workshops', count(*) from workshops;
