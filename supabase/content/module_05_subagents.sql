-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 5 — Subagents · ejercicios
--
-- Objetivo: crear un subagente especializado (con su propio contexto y prompt)
-- y entender cuándo delegar tiene sentido frente a resolver en el hilo principal.
-- Enlaza directo con el Módulo 1 (Context Management): el subagente aísla el
-- "ruido" en su propia ventana de contexto.
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: por qué delegar una exploración a un subagente ─────────────
  (1, 'quiz'::exercise_type,
   '¿Por qué delegar una exploración a un subagente?',
   'Necesitás explorar un codebase grande para responder una pregunta puntual (p. ej. "¿dónde se valida el login?"). ¿Por qué puede convenir delegar esa exploración a un subagente en vez de hacerla en el hilo principal?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Porque el subagente es un modelo más potente y responde mejor"},
      {"id": "b", "text": "Porque el subagente explora en su propia ventana de contexto y solo devuelve la conclusión: el hilo principal no se llena de archivos y logs intermedios"},
      {"id": "c", "text": "Porque los subagentes no consumen tokens"},
      {"id": "d", "text": "Porque el hilo principal no puede leer archivos por sí solo"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 2. autoria_archivo: definir un subagente ────────────────────────────
  (2, 'autoria_archivo'::exercise_type,
   'Definí un subagente',
   E'Definí un subagente para este rol. Acotá bien el scope y escribí un prompt de sistema claro: la clave es que haga UNA cosa bien y que sepas por qué le das (o le negás) cada herramienta.\n\nROL: "security-reviewer" — revisa cambios de código buscando SOLO problemas de seguridad (inyección, secretos hardcodeados, validación de input, manejo de auth). No opina de estilo ni de performance.\n- Debe poder LEER código y buscar en el repo, pero NO modificar archivos.\n- Devuelve una lista priorizada de hallazgos, cada uno con archivo:línea y severidad.\n\nEscribí la definición del subagente: frontmatter (name, description, tools) y el prompt de sistema.',
   E'{"filename": "security-reviewer.md", "min_length": 150, "template": "---\\nname: security-reviewer\\ndescription: \\ntools: \\n---\\n\\n## Rol\\n\\n## Qué revisar (y qué ignorar)\\n\\n## Formato de salida\\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: invocación explícita vs. delegación automática ─────
  (3, 'guiado_local'::exercise_type,
   'Explícito vs. automático',
   'Creá el subagente real en el proyecto y probalo de dos formas: primero invocándolo explícitamente, y después dejando que Claude Code lo delegue solo en una tarea que lo amerite. Compará ambas experiencias.',
   '{"steps": [
      "Creá el subagente en la carpeta que corresponde (p. ej. .claude/agents/<nombre>.md) con name, description y tools",
      "Iniciá una sesión nueva para que quede registrado",
      "INVOCACIÓN EXPLÍCITA: pedile a Claude que use ese subagente para revisar un cambio concreto, y observá que corre aislado",
      "DELEGACIÓN AUTOMÁTICA: planteá una tarea donde la descripción del subagente debería hacer que Claude lo delegue solo, sin nombrarlo",
      "Compará: ¿se delegó solo cuando correspondía? ¿La conclusión volvió al hilo principal sin arrastrar todo el ruido intermedio? Anotá las diferencias"
    ]}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 5
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;
