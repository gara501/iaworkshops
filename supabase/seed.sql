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
