-- ═══════════════════════════════════════════════════════════════════════════
-- 0005_exercise_config.sql
-- Separa los datos de PRESENTACIÓN del ejercicio (opciones de quiz, pasos del
-- checklist, template de autoría, tipo de input) del criterio de CORRECCIÓN.
--
--   config          → lo que ve el participante (visible, sin secretos)
--   expected_answer → solo cómo se corrige (correcta, tolerancia); null si no aplica
--
-- Forma de config por tipo:
--   quiz            {"options":[{"id":"a","text":"…"}],"multiple":false}
--   calculo         {"input_type":"number"|"text","unit":"USD"}
--   autoria_archivo {"filename":"CLAUDE.md","template":"…","min_length":50}
--   guiado_local    {"steps":["paso 1","paso 2"]}
-- ═══════════════════════════════════════════════════════════════════════════

alter table exercises
  add column if not exists config jsonb not null default '{}'::jsonb;
