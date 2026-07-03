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
