-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 7 — Agent Hooks · ejercicios
--
-- Objetivo: configurar hooks que se disparan en momentos del ciclo de vida de
-- la sesión (antes/después de una herramienta, al iniciar, etc.). Sirven para
-- reglas que quiere garantizar SIEMPRE, sin depender de que el modelo "se acuerde".
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: hook vs. instrucción en CLAUDE.md ──────────────────────────
  (1, 'quiz'::exercise_type,
   'Hook o instrucción en CLAUDE.md',
   E'Quiere una garantía dura: que NUNCA se edite un archivo .env. ¿Cuál es la mejor forma de lograrlo y por qué?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Solo una instrucción en CLAUDE.md (\"no edites archivos .env\"): alcanza porque el modelo siempre obedece las instrucciones"},
      {"id": "b", "text": "Un hook PreToolUse que bloquea la edición: es código que se ejecuta siempre e intercepta la acción, no depende de que el modelo lo recuerde. Ideal complementarlo con la instrucción en CLAUDE.md"},
      {"id": "c", "text": "Ninguna de las dos: no hay forma de impedir que se edite un archivo"},
      {"id": "d", "text": "Solo un slash command que el usuario corre para revisar si se editó el .env"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 2. autoria_archivo: escribir la config de un hook ───────────────────
  (2, 'autoria_archivo'::exercise_type,
   'Escriba un hook',
   E'Escriba la configuración de un hook para este caso. Lo que se evalúa es que la config sea correcta y, sobre todo, que el TRIGGER elegido sea el apropiado para el objetivo.\n\nCASO: quiere que, después de CADA edición o escritura de un archivo, se corra automáticamente el formateador (`npx prettier --write` sobre el archivo tocado).\n- Piense en qué momento del ciclo de vida corresponde (¿antes o después de la herramienta?).\n- El hook recibe información de la herramienta que se usó; úsela para formatear solo el archivo afectado.\n\nEscriba el bloque de configuración del hook tal como iría en settings.json.',
   E'{"filename": "settings.json", "min_length": 120, "template": "{\\n  \\"hooks\\": {\\n    \\"\\": [\\n      {\\n        \\"matcher\\": \\"\\",\\n        \\"hooks\\": [\\n          { \\"type\\": \\"command\\", \\"command\\": \\"\\" }\\n        ]\\n      }\\n    ]\\n  }\\n}\\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: implementar el hook y verificar que dispara ────────
  (3, 'guiado_local'::exercise_type,
   'Pruebe que dispara (y que bloquea)',
   'Implemente un hook real en un proyecto de prueba y verifique que se dispara. Incluya un caso donde el hook deba BLOQUEAR o interceptar algo — ahí se ve el poder real de los hooks.',
   '{"steps": [
      "Elija un hook con efecto observable: uno que loguee cada comando (PreToolUse sobre Bash) o que bloquee editar .env",
      "Configúrelo en el settings.json que corresponda (proyecto o usuario) e inicie una sesión nueva",
      "CASO DISPARO: haga la acción que lo activa (p. ej. correr un comando) y confirme que el hook se ejecutó (revise el log / la salida)",
      "CASO BLOQUEO: intente la acción que el hook debería impedir (p. ej. editar un .env) y confirme que quedó interceptada",
      "Anote: ¿el trigger fue el correcto? ¿El bloqueo ocurrió ANTES de que la acción se ejecutara?"
    ]}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 7
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;
