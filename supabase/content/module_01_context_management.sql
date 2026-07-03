-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 1 — Context Management · ejercicios
--
-- Objetivo: entender qué entra en la ventana de contexto, cómo se consume
-- durante una sesión, y qué estrategias hay para gestionarlo.
--
-- Resuelve module_id por order_index (no por UUID) para ser portable.
-- Idempotente: ON CONFLICT (module_id, order_index).
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: degradación al acercarse al límite ──────────────────────────
  (1, 'quiz'::exercise_type,
   'Contexto cerca del límite',
   '¿Qué pasa con la calidad de las respuestas de Claude Code a medida que el contexto se acerca a su límite?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Mejora, porque tiene más información disponible para razonar"},
      {"id": "b", "text": "Se mantiene igual sin importar cuánto contexto se use"},
      {"id": "c", "text": "Puede degradarse: pierde foco en instrucciones tempranas y en detalles importantes del historial"},
      {"id": "d", "text": "Claude Code se congela y deja de responder al llegar al límite"}
    ]}'::jsonb,
   '{"correct": ["c"]}'::jsonb),

  -- ── 2. quiz: archivo vs. output de comandos ──────────────────────────────
  (2, 'quiz'::exercise_type,
   'Qué consume más contexto',
   'Entre estas dos acciones, ¿cuál tiende a consumir MÁS contexto: leer un archivo de 500 líneas, o el resultado de correr una suite de tests con output extenso?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Siempre el archivo de 500 líneas, porque es código"},
      {"id": "b", "text": "El output de los tests puede ser mucho más costoso: logs, stack traces y salidas repetidas suman rápido"},
      {"id": "c", "text": "Ambos consumen exactamente la misma cantidad de tokens"},
      {"id": "d", "text": "El output de comandos no consume contexto, solo los archivos"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 3. guiado_local: inspeccionar y limpiar contexto en vivo ─────────────
  (3, 'guiado_local'::exercise_type,
   'Observe el contexto en una sesión real',
   'En una sesión de Claude Code trabajando en una tarea real, inspeccione cuánto contexto lleva usado, fuerce una limpieza/compresión y compare el comportamiento antes y después. Anote qué notó distinto.',
   '{"steps": [
      "Inicie una sesión y trabaje en una tarea real que implique leer varios archivos y correr algún comando",
      "Pídale a Claude Code que le muestre cuánto contexto lleva usado (o use el comando correspondiente, p. ej. /context)",
      "Anote el porcentaje o los tokens de contexto usados en ese momento",
      "Fuerce una limpieza o compresión de contexto (p. ej. /compact o /clear)",
      "Envíe un nuevo mensaje relacionado con la tarea y observe cómo cambia la respuesta"
    ]}'::jsonb,
   null),

  -- ── 4. calculo: estimación de espacio restante ──────────────────────────
  (4, 'calculo'::exercise_type,
   'Estime el contexto restante',
   'Escenario: su ventana de contexto es de 200.000 tokens. Ya usó 120.000 en archivos leídos y 45.000 en historial de conversación. ¿Cuántos tokens le quedan libres? (Responda solo el número, en tokens. Piense también: ¿entraría un archivo de 50.000 tokens más?)',
   '{"input_type": "number", "unit": "tokens"}'::jsonb,
   '{"value": 35000, "tolerance": 0}'::jsonb)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 1
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;
