-- ═══════════════════════════════════════════════════════════════════════════
-- 0006 — El participante ve el ROADMAP completo (todos los títulos de módulo),
-- aunque no todos estén desbloqueados.
--
-- Motivación (UX): para mostrar un módulo "bloqueado" con candado, el
-- participante necesita saber que existe. Antes RLS ocultaba por completo los
-- módulos con order_index > unlocked_order.
--
-- Seguridad: esto expone SOLO metadata (title, description, order_index), que
-- es el temario del taller, no información sensible. El CONTENIDO (exercises)
-- sigue protegido por participant_select_unlocked_exercises, que NO cambia:
-- un módulo bloqueado se ve en la lista pero no entrega sus ejercicios.
-- ═══════════════════════════════════════════════════════════════════════════

drop policy if exists participant_select_unlocked_modules on modules;

-- El participante puede leer la metadata de todos los módulos (solo si tiene
-- identidad válida vía header). El "bloqueo" es visual + se refuerza en la
-- policy de exercises.
drop policy if exists participant_select_modules_roadmap on modules;
create policy participant_select_modules_roadmap on modules for select using (
  current_participant_id() is not null
);
