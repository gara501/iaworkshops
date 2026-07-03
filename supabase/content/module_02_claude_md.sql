-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 2 — Config Files en Claude (CLAUDE.md) · ejercicios
--
-- Objetivo: escribir un CLAUDE.md efectivo — qué poner, qué NO, y la jerarquía
-- (proyecto vs. usuario/global).
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: ubicaciones y precedencia ───────────────────────────────────
  (1, 'quiz'::exercise_type,
   'Jerarquía de CLAUDE.md',
   'Si existe un CLAUDE.md en el proyecto, otro en una carpeta padre, y además tiene configuración de usuario global, ¿cómo se combinan y cuál tiene prioridad para lo específico del proyecto?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Solo se lee el global de usuario; los de proyecto se ignoran"},
      {"id": "b", "text": "Se combinan: el global aporta preferencias personales y el de proyecto agrega/ajusta contexto específico del repo"},
      {"id": "c", "text": "Solo se lee el del proyecto; el global nunca se carga"},
      {"id": "d", "text": "El de la carpeta padre siempre pisa al del proyecto"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 2. autoria_archivo: escribir un CLAUDE.md para un proyecto ficticio ──
  (2, 'autoria_archivo'::exercise_type,
   'Escriba un CLAUDE.md',
   E'Escriba el CLAUDE.md para este proyecto ficticio. Priorice lo que el código NO puede decir por sí solo; evite redundancia y manténgalo conciso.\n\nPROYECTO: "Nimbus" — API de reservas de canchas deportivas.\n- Stack: Node.js 20 + Fastify + PostgreSQL (Drizzle ORM). Frontend aparte (no incluido).\n- Convenciones del equipo: commits en inglés estilo Conventional Commits; nada de default exports; los errores de dominio se lanzan como clases que extienden AppError.\n- Gotchas conocidos: la tabla `bookings` usa horario UTC SIEMPRE (bug histórico por mezclar zonas). El seed de desarrollo borra la DB, no correrlo contra staging. Los tests de integración necesitan Docker levantado.\n\nEscriba el CLAUDE.md que le pondría a este repo.',
   E'{"filename": "CLAUDE.md", "min_length": 120, "template": "# Nimbus — API de reservas\\n\\n## Stack\\n\\n## Convenciones\\n\\n## Cuidado con (gotchas)\\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: verificar que Claude Code lo lee ────────────────────
  (3, 'guiado_local'::exercise_type,
   'Verifique que se está aplicando',
   'Cree un CLAUDE.md real en un repo de prueba, inicie una sesión nueva de Claude Code y verifique que efectivamente lo está leyendo y siguiendo.',
   '{"steps": [
      "Elija un repo de prueba (uno vacío o uno que ya tenga)",
      "Cree un CLAUDE.md con 2 o 3 reglas concretas y verificables (p. ej. \"responda siempre en español\", \"no use default exports\")",
      "Inicie una sesión NUEVA de Claude Code en ese repo",
      "Pídale que resuma qué reglas está siguiendo según el CLAUDE.md",
      "Confirme que menciona sus reglas; si no, revise la ubicación del archivo y vuelva a probar"
    ]}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 2
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;
