-- ═══════════════════════════════════════════════════════════════════════════
-- apply_content_neutral.sql — CONTENIDO del taller en español neutro (usted).
--
-- Pegue este contenido completo en: Supabase Dashboard → SQL Editor → New query → Run.
-- Actualiza títulos/descripciones de módulos, ejercicios (títulos, enunciados,
-- opciones, pasos) y los prompts de evaluación IA a español neutro.
--
-- Requiere que el schema y los módulos base ya existan (migraciones 0001+).
-- Idempotente: reusa los ON CONFLICT / UPDATE de los archivos fuente, así que
-- se puede re-correr sin duplicar. Generado a partir de supabase/seed.sql +
-- content/module_01..11 + content/eval_prompts.sql.
-- ═══════════════════════════════════════════════════════════════════════════

begin;

-- ─────────────────────────── módulos (seed) ───────────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- seed.sql
-- Datos base del workshop: los 11 módulos del currículum (sin ejercicios).
-- Los ejercicios se cargan en la fase 3.
--
-- Idempotente: usa ON CONFLICT (order_index) para poder re-correr sin duplicar.
-- Currículum FIJO en git: para cambiar títulos/descripciones, editá este
-- archivo y volvé a aplicarlo.
-- ═══════════════════════════════════════════════════════════════════════════

insert into modules (order_index, title, description, primary_exercise_type) values
  (1,  'Context Management',
       'Cómo Claude Code gestiona la ventana de contexto: qué carga, cuándo resume y cómo mantener sesiones largas sin perder información clave.',
       'quiz'),
  (2,  'CLAUDE.md',
       'El archivo de instrucciones del proyecto: cómo estructurarlo para guiar el comportamiento del agente, convenciones y contexto persistente.',
       'autoria_archivo'),
  (3,  'MCPs (Model Context Protocol)',
       'Servidores MCP que extienden a Claude con herramientas y datos externos: qué son, cómo se conectan y casos de uso.',
       'quiz'),
  (4,  'Skills',
       'Habilidades reutilizables que encapsulan conocimiento y flujos de trabajo: cómo se definen, se invocan y cuándo conviene crear una.',
       'autoria_archivo'),
  (5,  'Subagents',
       'Delegación de tareas a agentes especializados que corren en paralelo: roles, aislamiento de contexto y orquestación.',
       'guiado_local'),
  (6,  'SDD / Speckit',
       'Spec-Driven Development: escribir especificaciones que el agente ejecuta, y el toolkit Speckit para estructurar ese flujo.',
       'guiado_local'),
  (7,  'Agent Hooks',
       'Automatización de comportamiento del harness mediante hooks (pre/post tool, session start, etc.): cuándo se disparan y cómo configurarlos.',
       'autoria_archivo'),
  (8,  'Plugins',
       'Empaquetado y distribución de extensiones para Claude Code: estructura de un plugin y cómo compartir capacidades.',
       'quiz'),
  (9,  'Interfaces',
       'Las distintas superficies de Claude Code: CLI, app de escritorio, web e integraciones con IDEs, y cuándo usar cada una.',
       'quiz'),
  (10, 'Tokens y Pricing',
       'Cómo se cuentan los tokens, el modelo de precios y estrategias para optimizar costo (caching, contexto, elección de modelo).',
       'calculo'),
  (11, 'Git Worktrees',
       'Uso de git worktrees para aislar trabajo en paralelo: por qué sirven con agentes y cómo integrarlos al flujo.',
       'guiado_local')
on conflict (order_index) do update
  set title                 = excluded.title,
      description           = excluded.description,
      primary_exercise_type = excluded.primary_exercise_type;

-- ─────────────────────────── ejercicios módulo 01 ─────────────────────────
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

-- ─────────────────────────── ejercicios módulo 02 ─────────────────────────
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

-- ─────────────────────────── ejercicios módulo 03 ─────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 3 — MCPs (Model Context Protocol) · ejercicios
--
-- Objetivo: entender qué problema resuelve un MCP server (conectar Claude a
-- herramientas/datos externos de forma estandarizada), cuándo conviene usarlo
-- frente a una herramienta nativa, y conectar uno real.
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: cuándo justifica un MCP vs. herramienta nativa ──────────────
  (1, 'quiz'::exercise_type,
   '¿Cuándo tiene sentido un MCP server?',
   'De estos tres casos, ¿cuál justifica MÁS montar un MCP server (en lugar de resolverlo con las herramientas que Claude Code ya trae de fábrica)?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Formatear el código del proyecto (prettier/eslint) antes de commitear"},
      {"id": "b", "text": "Consultar el estado de los tickets en un sistema de gestión de proyectos externo (Jira, Linear, etc.)"},
      {"id": "c", "text": "Leer un archivo local del repositorio en el que estás trabajando"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 2. guiado_local: conectar un MCP server real ────────────────────────
  (2, 'guiado_local'::exercise_type,
   'Conecte un MCP server real',
   'Conecte un MCP server siguiendo la documentación oficial y úselo para completar una tarea concreta en esta sesión. Elija uno simple para la demo (por ejemplo el de filesystem, o algún servicio público de prueba).',
   '{"steps": [
      "Elija un MCP server simple (p. ej. filesystem, o uno público de prueba) y busque su comando/URL de conexión en la doc oficial",
      "Agréguelo con `claude mcp add <nombre> ...` (o edite el archivo de settings correspondiente)",
      "Inicie/reinicie la sesión y verifique que aparece conectado (p. ej. `claude mcp list` o `/mcp`)",
      "Pídale a Claude que use una herramienta expuesta por ese server para resolver algo concreto",
      "Anote qué herramientas del server aparecieron disponibles y qué tarea resolvió con una de ellas"
    ]}'::jsonb,
   null),

  -- ── 3. autoria_archivo: redactar la config de conexión ───────────────────
  (3, 'autoria_archivo'::exercise_type,
   'Redacte la configuración de un MCP server',
   E'Escriba la configuración para conectar un MCP server, en el formato de settings que corresponde. Que sea coherente y completa para este caso de uso.\n\nCASO: quiere conectar un MCP server de filesystem que exponga SOLO la carpeta de un proyecto, para que Claude pueda leer y escribir ahí.\n- El server se levanta con el paquete oficial vía npx.\n- La ruta permitida es `/Users/tu-usuario/proyectos/nimbus`.\n- Nombre el server `nimbus-fs`.\n\nEscriba el bloque de configuración (JSON) tal como iría en el archivo de settings de MCP.',
   E'{"filename": ".mcp.json", "min_length": 80, "template": "{\\n  \\"mcpServers\\": {\\n    \\"\\": {\\n      \\"command\\": \\"\\",\\n      \\"args\\": []\\n    }\\n  }\\n}\\n"}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 3
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;

-- ─────────────────────────── ejercicios módulo 04 ─────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 4 — Skills · ejercicios
--
-- Objetivo: crear una Skill propia — un procedimiento reutilizable que Claude
-- Code invoca cuando detecta que es relevante. La clave está en la descripción
-- (para que se dispare en el momento correcto) y en el foco (una sola cosa).
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: skill vs. subagente vs. slash command ──────────────────────
  (1, 'quiz'::exercise_type,
   'Skill, subagente o slash command',
   E'Quiere que, CADA VEZ que Claude vaya a escribir un mensaje de commit, siga automáticamente el formato Conventional Commits de su equipo — sin que tenga que pedírselo, y sin gastar un contexto aparte. ¿Qué encaja mejor?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Un slash command: lo invoca manualmente escribiendo /commit cada vez que lo necesita"},
      {"id": "b", "text": "Un subagente: delega la tarea a un rol separado que corre con su propio contexto aislado"},
      {"id": "c", "text": "Una Skill: un procedimiento con una descripción que hace que Claude la consulte solo cuando el momento (redactar un commit) es relevante"},
      {"id": "d", "text": "Da igual: los tres hacen exactamente lo mismo de fondo"}
    ]}'::jsonb,
   '{"correct": ["c"]}'::jsonb),

  -- ── 2. autoria_archivo: escribir un SKILL.md completo ───────────────────
  (2, 'autoria_archivo'::exercise_type,
   'Escriba un SKILL.md',
   E'Escriba un SKILL.md completo para esta tarea. Preste especial atención a la DESCRIPCIÓN: tiene que hacer que la Skill se dispare en el momento correcto y NO en otros.\n\nTAREA: generar un changelog a partir de los commits desde el último tag de git.\n- Debe agrupar los cambios por tipo de Conventional Commit (feat, fix, etc.).\n- Ignora commits de tipo chore y los de merge.\n- El resultado va a un archivo CHANGELOG.md, con la versión y la fecha arriba.\n\nEscriba el SKILL.md: frontmatter (name + description) y el procedimiento paso a paso. Manténgalo enfocado en ESTA sola tarea.',
   E'{"filename": "SKILL.md", "min_length": 150, "template": "---\\nname: \\ndescription: \\n---\\n\\n## Cuándo se activa\\n\\n## Procedimiento\\n\\n1. \\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: crear la Skill y probar activación ─────────────────
  (3, 'guiado_local'::exercise_type,
   'Pruebe que se activa (y que no)',
   'Cree la Skill real en un proyecto y pruebe dos casos: uno donde DEBERÍA activarse y uno donde NO. Registre si el comportamiento fue el esperado — eso le dice si la descripción está bien calibrada.',
   '{"steps": [
      "Cree la Skill en la carpeta que corresponde (p. ej. .claude/skills/<nombre>/SKILL.md) con su frontmatter name + description",
      "Inicie una sesión nueva para que Claude Code la registre",
      "CASO POSITIVO: pida algo que debería dispararla (p. ej. \"genere el changelog de esta versión\") y confirme que la Skill se invoca",
      "CASO NEGATIVO: pida algo cercano pero distinto (p. ej. \"muéstreme los últimos commits\") y confirme que NO se dispara",
      "Anote el resultado de ambos casos. Si se activó cuando no debía (o al revés), ajuste la description y vuelva a probar"
    ]}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 4
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;

-- ─────────────────────────── ejercicios módulo 05 ─────────────────────────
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
   'Necesita explorar un codebase grande para responder una pregunta puntual (p. ej. "¿dónde se valida el login?"). ¿Por qué puede convenir delegar esa exploración a un subagente en vez de hacerla en el hilo principal?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Porque el subagente es un modelo más potente y responde mejor"},
      {"id": "b", "text": "Porque el subagente explora en su propia ventana de contexto y solo devuelve la conclusión: el hilo principal no se llena de archivos y logs intermedios"},
      {"id": "c", "text": "Porque los subagentes no consumen tokens"},
      {"id": "d", "text": "Porque el hilo principal no puede leer archivos por sí solo"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 2. autoria_archivo: definir un subagente ────────────────────────────
  (2, 'autoria_archivo'::exercise_type,
   'Defina un subagente',
   E'Defina un subagente para este rol. Acote bien el scope y escriba un prompt de sistema claro: la clave es que haga UNA cosa bien y que sepa por qué le da (o le niega) cada herramienta.\n\nROL: "security-reviewer" — revisa cambios de código buscando SOLO problemas de seguridad (inyección, secretos hardcodeados, validación de input, manejo de auth). No opina de estilo ni de performance.\n- Debe poder LEER código y buscar en el repo, pero NO modificar archivos.\n- Devuelve una lista priorizada de hallazgos, cada uno con archivo:línea y severidad.\n\nEscriba la definición del subagente: frontmatter (name, description, tools) y el prompt de sistema.',
   E'{"filename": "security-reviewer.md", "min_length": 150, "template": "---\\nname: security-reviewer\\ndescription: \\ntools: \\n---\\n\\n## Rol\\n\\n## Qué revisar (y qué ignorar)\\n\\n## Formato de salida\\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: invocación explícita vs. delegación automática ─────
  (3, 'guiado_local'::exercise_type,
   'Explícito vs. automático',
   'Cree el subagente real en el proyecto y pruébelo de dos formas: primero invocándolo explícitamente, y después dejando que Claude Code lo delegue solo en una tarea que lo amerite. Compare ambas experiencias.',
   '{"steps": [
      "Cree el subagente en la carpeta que corresponde (p. ej. .claude/agents/<nombre>.md) con name, description y tools",
      "Inicie una sesión nueva para que quede registrado",
      "INVOCACIÓN EXPLÍCITA: pídale a Claude que use ese subagente para revisar un cambio concreto, y observe que corre aislado",
      "DELEGACIÓN AUTOMÁTICA: plantee una tarea donde la descripción del subagente debería hacer que Claude lo delegue solo, sin nombrarlo",
      "Compare: ¿se delegó solo cuando correspondía? ¿La conclusión volvió al hilo principal sin arrastrar todo el ruido intermedio? Anote las diferencias"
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

-- ─────────────────────────── ejercicios módulo 06 ─────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 6 — SDD / Speckit / Harness · ejercicios
--
-- Objetivo: entender el desarrollo guiado por especificaciones (Spec-Driven
-- Development) como alternativa a "pedir código directamente", y cómo un harness
-- de validación cierra el ciclo (la spec guía la generación Y valida el resultado).
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: pedir código directo vs. escribir spec primero ─────────────
  (1, 'quiz'::exercise_type,
   'Spec primero vs. pedir la feature directo',
   E'Escribir una spec antes de generar el código cuesta tiempo extra por adelantado. ¿En qué caso ese costo se justifica MÁS?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "En un cambio trivial de una línea (renombrar una variable): la spec siempre paga"},
      {"id": "b", "text": "En una feature con reglas de negocio y varios casos borde: la spec define QUÉ debe cumplirse y sirve además para validar el resultado sin revisar todo a mano"},
      {"id": "c", "text": "Nunca: escribir specs es siempre más lento que iterar pidiendo código y corrigiendo"},
      {"id": "d", "text": "Solo cuando el código lo va a escribir una persona, no un agente"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 2. autoria_archivo: escribir una spec breve ─────────────────────────
  (2, 'autoria_archivo'::exercise_type,
   'Escriba una spec',
   E'Escriba una spec breve para esta feature. Lo que se evalúa es que los criterios de aceptación sean VERIFICABLES (no ambiguos) y que cubra los casos borde relevantes.\n\nFEATURE: función `applyCoupon(cart, code)` para el carrito de Nimbus.\n- Un cupón tiene un porcentaje de descuento y una fecha de expiración.\n- Reglas: solo un cupón por carrito; no se aplica a carritos vacíos; un cupón expirado se rechaza; el descuento nunca deja el total por debajo de 0.\n\nEscriba: (a) requisitos en una línea cada uno, y (b) criterios de aceptación testeables (formato dado ENTRADA → RESULTADO ESPERADO), incluyendo casos borde.',
   E'{"filename": "spec-apply-coupon.md", "min_length": 180, "template": "# Spec — applyCoupon\\n\\n## Requisitos\\n\\n- \\n\\n## Criterios de aceptación\\n\\n- [ ] ENTRADA:  → ESPERADO: \\n\\n## Casos borde\\n\\n- [ ] \\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: generar desde la spec y validar ────────────────────
  (3, 'guiado_local'::exercise_type,
   'Genere desde la spec y valide',
   'Use la spec que escribió para que Claude Code genere la implementación, y después corra un mecanismo de validación (tests o checklist) que confirme si cumple lo especificado. Documente si hubo que iterar y por qué.',
   '{"steps": [
      "Pásele la spec a Claude Code y pídale que genere la implementación guiándose SOLO por ella",
      "Pídale también los tests derivados de los criterios de aceptación (o escriba un checklist a partir de ellos)",
      "Corra los tests / recorra el checklist y anote cuáles pasan y cuáles no",
      "Si algo no cumple, itere: ¿fue el código, o la spec era ambigua? Corrija lo que corresponda",
      "Documente: cuántas iteraciones hicieron falta y si el problema estuvo en la generación o en la spec"
    ]}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 6
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;

-- ─────────────────────────── ejercicios módulo 07 ─────────────────────────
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

-- ─────────────────────────── ejercicios módulo 08 ─────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 8 — Plugins · ejercicios
--
-- Objetivo: entender el sistema de plugins de Claude Code (paquetes que agrupan
-- comandos, skills, subagentes y hooks para distribuir en equipo) e instalar
-- uno real. Un plugin empaqueta y comparte todo lo de los módulos 4-7.
--
-- NOTA para el facilitador: el ejercicio 3 compara con "Powers" de Kiro (u otra
-- herramienta). Revise ese módulo con info ACTUALIZADA de ambas herramientas
-- antes de la sesión — es comparación entre productos de terceros que evolucionan.
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz (multiple): qué puede incluir un plugin ─────────────────────
  (1, 'quiz'::exercise_type,
   '¿Qué puede incluir un plugin?',
   'Un plugin de Claude Code sirve para empaquetar y compartir configuración con todo el equipo. ¿Qué puede agrupar? (marque todas las que apliquen)',
   '{"multiple": true, "options": [
      {"id": "a", "text": "Comandos personalizados (slash commands)"},
      {"id": "b", "text": "Skills"},
      {"id": "c", "text": "Subagentes"},
      {"id": "d", "text": "Hooks"},
      {"id": "e", "text": "La suscripción y las credenciales de facturación de cada usuario"}
    ]}'::jsonb,
   '{"correct": ["a", "b", "c", "d"]}'::jsonb),

  -- ── 2. guiado_local: instalar un plugin real ────────────────────────────
  (2, 'guiado_local'::exercise_type,
   'Instale un plugin',
   'Instale un plugin desde un marketplace o repositorio y liste qué comandos o capacidades nuevas quedaron disponibles después de instalarlo.',
   '{"steps": [
      "Agregue un marketplace de plugins (p. ej. `/plugin marketplace add <repo>`) o abra el gestor de plugins con `/plugin`",
      "Elija un plugin simple e instálelo",
      "Inicie/reinicie la sesión para que se registre",
      "Liste qué quedó nuevo: comandos, skills, subagentes o hooks que trajo el plugin",
      "Use una de las capacidades nuevas y anote qué hacía ANTES de tenerla (qué le ahorró el plugin)"
    ]}'::jsonb,
   null),

  -- ── 3. autoria_archivo (discusión): plugin vs. Powers de Kiro ───────────
  (3, 'autoria_archivo'::exercise_type,
   'Plugins vs. "Powers" (discusión)',
   E'Ejercicio de reflexión, no de "respuesta correcta". Compare el concepto de PLUGIN de Claude Code con el de "Powers" en Kiro (o con el sistema equivalente de otra herramienta que conozca el grupo).\n\nEscriba una comparación breve y FUNDAMENTADA:\n- ¿Qué empaqueta cada uno? ¿Qué se comparte y qué no?\n- Una similitud concreta y una diferencia concreta (con ejemplo, no en abstracto).\n- ¿En qué caso preferiría uno sobre el otro?\n\nLo que importa es que sea específico y con ejemplos, no la extensión.',
   E'{"filename": "plugins-vs-powers.md", "min_length": 150, "template": "# Plugins (Claude Code) vs. Powers (Kiro)\\n\\n## Qué empaqueta cada uno\\n\\n## Una similitud (con ejemplo)\\n\\n## Una diferencia (con ejemplo)\\n\\n## Cuándo preferiría cada uno\\n"}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 8
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;

-- ─────────────────────────── ejercicios módulo 09 ─────────────────────────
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
   E'Está refactorizando un archivo grande y quiere ir viendo el diff en vivo, línea por línea, mientras Claude propone cambios. ¿Qué interfaz encaja mejor?',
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
   'Elija una tarea chica y hágala DOS veces, en dos interfaces distintas (p. ej. la CLI y la integración del IDE que use). Compare la experiencia: velocidad, comodidad y qué información tenía más a mano en cada una.',
   '{"steps": [
      "Elija una tarea chica y acotada (p. ej. \"agregue un campo a esta función y su test\")",
      "Hágala en la interfaz A (p. ej. la CLI en la terminal) y cronometre / anote la sensación",
      "Haga la MISMA tarea en la interfaz B (p. ej. la integración del IDE)",
      "Compare en 3 ejes: velocidad, comodidad, y qué información tenía más a mano (diff, terminal, árbol de archivos)",
      "Anote con cuál se sintió más productivo PARA ESTA tarea — y por qué (no hay respuesta universal)"
    ]}'::jsonb,
   null),

  -- ── 3. autoria_archivo (reflexión): tu mapa de interfaces ───────────────
  (3, 'autoria_archivo'::exercise_type,
   'Tu mapa de interfaces',
   E'Reflexión corta (3-4 líneas), no hay "respuesta correcta". A partir de lo que probó, documente en qué casos de SU propio flujo de trabajo usaría cada interfaz de ahora en más.\n\nEscriba una línea por interfaz (CLI / IDE / web u otra), con un caso concreto suyo:\n- "CLI cuando…"\n- "IDE cuando…"\n- "Web/otra cuando…"\n\nSea específico con su contexto real, no genérico.',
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

-- ─────────────────────────── ejercicios módulo 10 ─────────────────────────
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

-- ─────────────────────────── ejercicios módulo 11 ─────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 11 — Parallelization y Git Worktrees · ejercicios
--
-- Objetivo: entender qué problema resuelven los worktrees para trabajar con
-- Claude Code en paralelo, y correr dos sesiones simultáneas sobre tareas
-- independientes. Un worktree = varias copias de trabajo del mismo repo, cada
-- una en su rama, sin stash/checkout constante.
--
-- Resuelve module_id por order_index. Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

insert into exercises (module_id, order_index, type, title, prompt, config, expected_answer)
select m.id, v.order_index, v.type, v.title, v.prompt, v.config, v.expected_answer
from modules m
cross join (values
  -- ── 1. quiz: qué resuelve un worktree que no resuelve checkout ──────────
  (1, 'quiz'::exercise_type,
   'Worktree vs. cambiar de rama',
   E'¿Qué le da un git worktree que NO le da simplemente hacer checkout de otra rama en la misma carpeta?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Nada nuevo: un worktree es solo otro nombre para hacer checkout de una rama"},
      {"id": "b", "text": "Dos copias de trabajo SIMULTÁNEAS en carpetas distintas, cada una en su rama: puede correr dos sesiones en paralelo sin pisarse ni andar con stash/checkout"},
      {"id": "c", "text": "Un worktree hace backup automático del repo en la nube"},
      {"id": "d", "text": "Permite tener dos ramas en la misma carpeta a la vez, mezclando sus archivos"}
    ]}'::jsonb,
   '{"correct": ["b"]}'::jsonb),

  -- ── 2. guiado_local: dos worktrees, dos sesiones en paralelo ────────────
  (2, 'guiado_local'::exercise_type,
   'Dos sesiones en paralelo',
   'Cree dos worktrees a partir del mismo repo y corra dos sesiones de Claude Code en paralelo (una por worktree) sobre dos tareas INDEPENDIENTES entre sí. Documente cómo fue coordinar ambas.',
   '{"steps": [
      "Elija dos tareas que NO se pisen (p. ej. \"actualizar el README\" y \"agregar un test a un módulo distinto\")",
      "Cree dos worktrees: `git worktree add ../repo-tarea-a -b tarea-a` y `git worktree add ../repo-tarea-b -b tarea-b`",
      "Abra una sesión de Claude Code en cada carpeta y lance cada tarea en paralelo",
      "Observe que ambas avanzan sin interferirse (cada una en su rama y su carpeta)",
      "Al terminar, mergee ambas ramas y limpie con `git worktree remove`. Anote: ¿fue más rápido? ¿qué costó coordinar?"
    ]}'::jsonb,
   null),

  -- ── 3. autoria_archivo (reflexión): cuándo NO paralelizar ───────────────
  (3, 'autoria_archivo'::exercise_type,
   'Cuándo NO paralelizar',
   E'Reflexión, no hay "respuesta correcta" única. Analice este caso de tareas DEPENDIENTES:\n\nCASO: la tarea A refactoriza la función `calcularTotal()` cambiando su firma; la tarea B necesita LLAMAR a esa nueva versión de `calcularTotal()` desde otro módulo.\n\nExplique:\n- ¿Por qué paralelizar estas dos en worktrees separados generaría MÁS problemas que ahorro de tiempo? (piense en el merge y en que B trabajaría contra una firma que todavía no existe)\n- ¿Qué haría en su lugar? (orden, dependencias, cómo secuenciarlas)\n\nSea concreto sobre el conflicto que aparecería.',
   E'{"filename": "cuando-no-paralelizar.md", "min_length": 120, "template": "# Cuándo NO paralelizar\\n\\n## Por qué paralelizar A y B daría problemas\\n\\n## Qué haría en su lugar\\n"}'::jsonb,
   null)
) as v(order_index, type, title, prompt, config, expected_answer)
where m.order_index = 11
on conflict (module_id, order_index) do update
  set type            = excluded.type,
      title           = excluded.title,
      prompt          = excluded.prompt,
      config          = excluded.config,
      expected_answer = excluded.expected_answer;

-- ─────────────────────── prompts de evaluación IA ─────────────────────────
-- ═══════════════════════════════════════════════════════════════════════════
-- Prompts de evaluación por ejercicio de autoría (feedback con IA)
--
-- Cada ejercicio autoria_archivo evalúa cosas distintas, así que el prompt vive
-- EN el ejercicio (expected_answer.eval_prompt), no hardcodeado en la función.
-- La Edge Function `evaluate-submission` lee este prompt como `system` para Groq.
--
-- Si un ejercicio de autoría NO tiene eval_prompt, la función usa uno genérico.
-- Acá cubrimos los técnicos (CLAUDE.md, MCPs, Skills, Subagents, spec, Hooks) y
-- dejamos los de discusión/reflexión (plugins, interfaces, worktrees) al genérico
-- o con un prompt más laxo, porque no tienen "respuesta correcta".
--
-- Actualiza por (module.order_index, exercise.order_index). Idempotente.
-- ═══════════════════════════════════════════════════════════════════════════

-- Helper conceptual: cada UPDATE resuelve el ejercicio por su módulo + orden.

-- ── Módulo 2 · CLAUDE.md (ejercicio 2) ──────────────────────────────────────
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador técnico de un taller sobre Claude Code. Evalúa un CLAUDE.md que un participante escribió para el proyecto ficticio Nimbus (API de reservas, Node.js 20 + Fastify + PostgreSQL/Drizzle). CRITERIOS: (1) CONCISIÓN — penalice el relleno y lo genérico; un buen CLAUDE.md es corto y denso. (2) NO-REDUNDANCIA — penalice repetir lo que el código ya dice por sí solo (p. ej. describir el stack sin agregar valor). (3) PRIORIZACIÓN — premie que capture lo que el código NO puede decir: las convenciones del equipo (Conventional Commits, no default exports, errores como clases AppError) y sobre todo los gotchas (bookings en UTC siempre, el seed borra la DB, los tests de integración necesitan Docker). Un CLAUDE.md que omite los gotchas debe puntuar bajo aunque esté bien redactado. Puntúe de 0 a 100 y dé fortalezas y sugerencias accionables."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 2 and e.order_index = 2;

-- ── Módulo 3 · MCPs — config .mcp.json (ejercicio 3) ────────────────────────
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador técnico. Evalúa un bloque de configuración JSON para conectar un MCP server de filesystem llamado nimbus-fs, que debe exponer SOLO la carpeta /Users/tu-usuario/proyectos/nimbus, levantado vía npx. CRITERIOS: (1) FORMATO — que sea JSON válido con la estructura mcpServers → <nombre> → command + args. (2) COHERENCIA — que el command use npx y el paquete oficial del filesystem server, y que la ruta permitida vaya como ARGUMENTO (args), no como un campo inventado. (3) NOMBRE — que el server se llame nimbus-fs. Penalice rutas en campos que no existen, JSON inválido, o inventar claves fuera del esquema de MCP. Puntúe de 0 a 100 con fortalezas y sugerencias accionables."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 3 and e.order_index = 3;

-- ── Módulo 4 · Skills — SKILL.md (ejercicio 2) ──────────────────────────────
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador técnico. Evalúa un SKILL.md para generar un changelog desde el último tag de git (agrupar por tipo de Conventional Commit, ignorar chore y merges, escribir a CHANGELOG.md con versión y fecha). CRITERIOS: (1) DESCRIPCIÓN COMO CLASIFICADOR — lo más importante: la description del frontmatter debe ser específica para que la Skill se dispare en el momento correcto (al pedir un changelog) y NO en tareas cercanas (ver commits, hacer un commit). Penalice descripciones vagas o demasiado amplias. (2) ESTRUCTURA — que el procedimiento tenga pasos claros y ordenados. (3) FOCO — que haga SOLO esta tarea y no intente resolver de más. Puntúe de 0 a 100 con fortalezas y sugerencias accionables."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 4 and e.order_index = 2;

-- ── Módulo 5 · Subagents — definición (ejercicio 2) ─────────────────────────
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador técnico. Evalúa la definición de un subagente security-reviewer que revisa cambios buscando SOLO problemas de seguridad (inyección, secretos hardcodeados, validación de input, auth), que puede leer y buscar pero NO modificar archivos, y devuelve hallazgos priorizados con archivo:línea y severidad. CRITERIOS: (1) SCOPE ACOTADO — que se limite a seguridad y NO opine de estilo ni performance; penalice el scope difuso. (2) HERRAMIENTAS COHERENTES — que en tools habilite lectura/búsqueda y NO escritura; premie que la elección de tools sea deliberada (seguridad = solo lectura). (3) PROMPT CLARO — rol, qué revisar/ignorar y formato de salida bien definidos. Puntúe de 0 a 100 con fortalezas y sugerencias accionables."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 5 and e.order_index = 2;

-- ── Módulo 6 · SDD — spec (ejercicio 2) ─────────────────────────────────────
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador técnico. Evalúa una spec breve para applyCoupon(cart, code) en Nimbus (un cupón = porcentaje + fecha de expiración; reglas: un solo cupón por carrito, no aplica a carrito vacío, cupón expirado se rechaza, el total nunca baja de 0). CRITERIOS: (1) CRITERIOS VERIFICABLES — lo más importante: los criterios de aceptación deben ser testeables en formato ENTRADA → RESULTADO ESPERADO, no prosa ambigua. Penalice frases como \"debe funcionar bien\". (2) COBERTURA DE CASOS BORDE — que cubra carrito vacío, cupón expirado y el piso en 0. Penalice si falta alguno. (3) CLARIDAD de requisitos. Puntúe de 0 a 100 con fortalezas y sugerencias accionables."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 6 and e.order_index = 2;

-- ── Módulo 7 · Agent Hooks — settings.json (ejercicio 2) ────────────────────
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador técnico. Evalúa la configuración de un hook que corre un formateador (npx prettier --write) DESPUÉS de cada edición/escritura de archivo. CRITERIOS: (1) TRIGGER CORRECTO — lo más importante: debe ser PostToolUse (después), NO PreToolUse; formatear antes de escribir no tiene sentido. Penalice fuerte el evento equivocado. (2) MATCHER — que apunte a las herramientas de edición (Edit/Write), no a todo. (3) USO DEL ARCHIVO AFECTADO — premie que el comando formatee solo el archivo tocado en vez de todo el repo. (4) JSON válido con la estructura hooks → evento → matcher → command. Puntúe de 0 a 100 con fortalezas y sugerencias accionables."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 7 and e.order_index = 2;

-- ── Módulos de discusión/reflexión (sin "respuesta correcta") ───────────────
-- Prompt más laxo: se evalúa especificidad y fundamento, no corrección.

-- Módulo 8 · Plugins vs Powers (ejercicio 3)
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador de un taller. Este es un ejercicio de REFLEXIÓN comparando plugins de Claude Code con Powers de Kiro. NO hay respuesta correcta. Evalúe SOLO: (1) ESPECIFICIDAD — que use ejemplos concretos, no generalidades. (2) FUNDAMENTO — que la similitud y la diferencia estén justificadas, no afirmadas al aire. (3) que haya un criterio real de cuándo preferir cada uno. Sea generoso con opiniones bien argumentadas aunque no coincidan con la doc. Puntúe de 0 a 100 con fortalezas y sugerencias."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 8 and e.order_index = 3;

-- Módulo 9 · Mapa de interfaces (ejercicio 3)
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador de un taller. Ejercicio de REFLEXIÓN: el participante mapea en qué casos de SU flujo usaría CLI, IDE y web. NO hay respuesta correcta. Evalúe SOLO: (1) ESPECIFICIDAD — casos concretos y propios, no genéricos. (2) que dé un caso distintivo para CADA interfaz (no \"uso la CLI para todo\"). (3) coherencia del criterio. Sea generoso; es formativo. Puntúe de 0 a 100 con fortalezas y sugerencias."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 9 and e.order_index = 3;

-- Módulo 11 · Cuándo NO paralelizar (ejercicio 3)
update exercises e set expected_answer = '{"eval_prompt":
  "Usted es un evaluador de un taller. Ejercicio de REFLEXIÓN sobre por qué NO conviene paralelizar dos tareas dependientes (A cambia la firma de calcularTotal(), B necesita llamarla). Evalúe: (1) que identifique el CONFLICTO concreto (B trabaja contra una firma que aún no existe; el merge chocaría), no \"podría haber problemas\" en abstracto. (2) que proponga una alternativa razonable (secuenciar, orden de dependencias). Sea generoso con el razonamiento. Puntúe de 0 a 100 con fortalezas y sugerencias."
}'::jsonb
from modules m where e.module_id = m.id and m.order_index = 11 and e.order_index = 3;

commit;
