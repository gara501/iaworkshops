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
