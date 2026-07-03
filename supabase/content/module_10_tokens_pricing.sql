-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 10 — Tokens y Pricing (Métricas) · ejercicios
--
-- Objetivo: entender cómo se mide y cobra el uso (tokens de entrada/salida,
-- impacto del contexto acumulado y del caching) y cómo monitorear el consumo.
-- Idea central: el contexto que se acumula en una sesión larga encarece CADA
-- mensaje siguiente, no solo el puntual — fuente común de sorpresas.
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. calculo: costo de una sesión con contexto acumulado ──────────────
  (1, 'calculo'::exercise_type,
   'Estime el costo de la sesión',
   E'Escenario con precios redondos: entrada = US$3 por millón de tokens, salida = US$15 por millón.\n\nEs una sesión de 5 mensajes. El contexto se acumula: en cada mensaje se re-envía TODO el historial previo como entrada.\n- Mensaje 1: 10.000 tokens de entrada. Cada mensaje suma 10.000 más al contexto (msg2 = 20.000, msg3 = 30.000, msg4 = 40.000, msg5 = 50.000).\n- Salida: 2.000 tokens en CADA uno de los 5 mensajes.\n\n¿Cuál es el costo total aproximado de la sesión, en dólares? (Responda solo el número, p. ej. 0.60. Fíjese qué pesa más: ¿la entrada acumulada o la salida?)',
   '{"input_type": "number", "unit": "USD"}'::jsonb,
   '{"value": 0.60, "tolerance": 0.05}'::jsonb),

  -- ── 2. guiado_local: revisar las métricas reales de tu sesión ───────────
  (2, 'guiado_local'::exercise_type,
   'Mire sus métricas reales',
   'Revise las métricas de uso reales de su sesión de trabajo de hoy: busque dónde Claude Code expone esta información y anote qué fue lo que más contexto/costo generó.',
   '{"steps": [
      "Busque dónde Claude Code muestra el uso (p. ej. /context para el contexto de la sesión, o /cost / el panel de uso de su cuenta)",
      "Anote el contexto usado y, si está disponible, el costo o los tokens de la sesión",
      "Identifique el mayor consumidor: ¿un archivo enorme leído? ¿el output de un comando ruidoso? ¿una sesión que nunca se limpió?",
      "Piense una acción concreta que lo habría reducido (p. ej. /clear a tiempo, delegar a un subagente, no volcar logs enteros)",
      "Anote el hallazgo y la acción correctiva"
    ]}'::jsonb,
   null),

  -- ── 3. quiz (multiple): qué reduce el costo efectivo ────────────────────
  (3, 'quiz'::exercise_type,
   '¿Qué reduce el costo efectivo?',
   'De estas prácticas, ¿cuáles ayudan a REDUCIR el costo efectivo de trabajar con Claude Code? (marque todas las que apliquen)',
   '{"multiple": true, "options": [
      {"id": "a", "text": "Reutilizar contexto cacheado (prompt caching): lo ya enviado se cobra más barato en llamadas siguientes"},
      {"id": "b", "text": "Sesiones más cortas y enfocadas, limpiando el contexto cuando cambia de tarea"},
      {"id": "c", "text": "Delegar a subagentes las tareas que \"ensucian\" el contexto principal (exploraciones extensas), para que solo vuelva la conclusión"},
      {"id": "d", "text": "Dejar crecer el contexto indefinidamente sin limpiarlo nunca"},
      {"id": "e", "text": "Volcar logs y outputs completos de comandos al hilo, por las dudas"}
    ]}'::jsonb,
   '{"correct": ["a", "b", "c"]}'::jsonb)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 10
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;
