-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 9 — Interfaces (CLI, Web, IDE) · ejercicios
--
-- Objetivo: comparar las formas de usar Claude Code y desarrollar criterio de
-- cuándo conviene cada una. No es "una es mejor" — cada interfaz brilla en un
-- contexto (terminal = flujos rápidos/scriptables, IDE = código a la vista,
-- web = tareas asincrónicas/colaborativas).
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: elegir la interfaz según el escenario ──────────────────────
  (1, 'quiz'::exercise_type,
   'Qué interfaz para cada escenario',
   E'Estás refactorizando un archivo grande y querés ir viendo el diff en vivo, línea por línea, mientras Claude propone cambios. ¿Qué interfaz encaja mejor?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "La integración con el IDE (VS Code / JetBrains): ves el diff en el editor, sobre el código, mientras se aplican los cambios"},
      {"id": "b", "text": "La app web desde el celular: es lo más cómodo para revisar código extenso"},
      {"id": "c", "text": "Cualquiera da igual: la interfaz no cambia la experiencia para esta tarea"},
      {"id": "d", "text": "Solo la CLI pura, porque las demás interfaces no pueden editar archivos"}
    ]}'::jsonb,
   '{"correct": ["a"]}'::jsonb),

  -- ── 2. guiado_local: misma tarea en dos interfaces ──────────────────────
  (2, 'guiado_local'::exercise_type,
   'La misma tarea en dos interfaces',
   'Elegí una tarea chica y hacela DOS veces, en dos interfaces distintas (p. ej. la CLI y la integración del IDE que uses). Compará la experiencia: velocidad, comodidad y qué información tenías más a mano en cada una.',
   '{"steps": [
      "Elegí una tarea chica y acotada (p. ej. \"agregá un campo a esta función y su test\")",
      "Hacela en la interfaz A (p. ej. la CLI en la terminal) y cronometrá / anotá la sensación",
      "Hacé la MISMA tarea en la interfaz B (p. ej. la integración del IDE)",
      "Compará en 3 ejes: velocidad, comodidad, y qué información tenías más a mano (diff, terminal, árbol de archivos)",
      "Anotá con cuál te sentiste más productivo PARA ESTA tarea — y por qué (no hay respuesta universal)"
    ]}'::jsonb,
   null),

  -- ── 3. autoria_archivo (reflexión): tu mapa de interfaces ───────────────
  (3, 'autoria_archivo'::exercise_type,
   'Tu mapa de interfaces',
   E'Reflexión corta (3-4 líneas), no hay "respuesta correcta". A partir de lo que probaste, documentá en qué casos de TU propio flujo de trabajo usarías cada interfaz de ahora en más.\n\nEscribí una línea por interfaz (CLI / IDE / web u otra), con un caso concreto tuyo:\n- "CLI cuando…"\n- "IDE cuando…"\n- "Web/otra cuando…"\n\nSé específico con tu contexto real, no genérico.',
   E'{"filename": "mi-mapa-de-interfaces.md", "min_length": 100, "template": "# Mi mapa de interfaces\\n\\n- CLI cuando: \\n- IDE cuando: \\n- Web / otra cuando: \\n"}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 9
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;
