-- ═══════════════════════════════════════════════════════════════════════════
-- 0001_init_schema.sql
-- Schema base del workshop: enums, tablas, relaciones e índices.
-- No incluye RLS (ver 0002) ni datos (ver seed.sql).
-- ═══════════════════════════════════════════════════════════════════════════

-- gen_random_uuid() viene de pgcrypto (habilitado por defecto en Supabase,
-- pero lo aseguramos por si se corre en una instancia limpia).
create extension if not exists pgcrypto;

-- ── Tipos enumerados ────────────────────────────────────────────────────────

-- Estado del ciclo de vida de un workshop.
create type workshop_status as enum ('draft', 'active', 'finished');

-- Tipo de ejercicio. Determina la forma de `content` y `expected_answer`,
-- y si admite validación automática (quiz/calculo) o no (autoria/guiado).
create type exercise_type as enum (
  'quiz',
  'calculo',
  'autoria_archivo',
  'guiado_local'
);

-- ── workshops ─────────────────────────────────────────────────────────────
-- Cada sesión que el admin inicia.
create table workshops (
  id              uuid primary key default gen_random_uuid(),
  title           text        not null,
  session_date    date,
  status          workshop_status not null default 'draft',
  -- Control de avance LINEAL: los módulos con order_index <= unlocked_order
  -- están desbloqueados. Empieza en 0 => nada desbloqueado.
  unlocked_order  int         not null default 0,
  created_at      timestamptz not null default now()
);

-- ── modules ───────────────────────────────────────────────────────────────
-- Los 11 temas del workshop. Currículum fijo (ver seed.sql).
create table modules (
  id                    uuid primary key default gen_random_uuid(),
  order_index           int         not null unique,   -- 1..11
  title                 text        not null,
  description           text,
  primary_exercise_type exercise_type,                 -- tipo predominante del módulo
  created_at            timestamptz not null default now()
);

-- ── participants ────────────────────────────────────────────────────────────
-- Usuarios que entran con código de acceso, vinculados a un workshop.
create table participants (
  id           uuid primary key default gen_random_uuid(),
  workshop_id  uuid        not null references workshops (id) on delete cascade,
  name         text        not null,
  access_code  text        not null,
  created_at   timestamptz not null default now(),
  -- El código de acceso debe ser único DENTRO de un workshop
  -- (dos workshops distintos pueden reutilizar el mismo código sin colisión).
  unique (workshop_id, access_code)
);

create index participants_workshop_id_idx on participants (workshop_id);

-- ── exercises ─────────────────────────────────────────────────────────────
-- Ejercicios pertenecientes a un módulo. La forma de expected_answer depende
-- del type:
--   quiz            -> {"correct_option": "b"}
--   calculo         -> {"value": 12.5, "tolerance": 0.1}
--   autoria_archivo -> null (no hay respuesta única; feedback vía API de Claude)
--   guiado_local    -> null (ejercicio de seguir pasos localmente)
create table exercises (
  id              uuid primary key default gen_random_uuid(),
  module_id       uuid        not null references modules (id) on delete cascade,
  order_index     int         not null,          -- orden dentro del módulo
  type            exercise_type not null,
  title           text,
  prompt          text        not null,          -- enunciado
  expected_answer jsonb,                          -- estructura según type (nullable)
  created_at      timestamptz not null default now(),
  unique (module_id, order_index)
);

create index exercises_module_id_idx on exercises (module_id);

-- ── responses ─────────────────────────────────────────────────────────────
-- Entrega de un participante para un ejercicio.
create table responses (
  id             uuid primary key default gen_random_uuid(),
  participant_id uuid        not null references participants (id) on delete cascade,
  exercise_id    uuid        not null references exercises (id) on delete cascade,
  content        jsonb,                           -- respuesta (forma según tipo de ejercicio)
  is_correct     boolean,                         -- solo aplica a quiz/calculo; null en el resto
  ai_feedback    text,                            -- feedback de la API de Claude (fase posterior)
  completed_at   timestamptz,                     -- cuándo el participante marcó como completado
  created_at     timestamptz not null default now(),
  -- Una única respuesta por (participante, ejercicio): permite UPSERT al reintentar.
  unique (participant_id, exercise_id)
);

create index responses_participant_id_idx on responses (participant_id);
create index responses_exercise_id_idx on responses (exercise_id);
