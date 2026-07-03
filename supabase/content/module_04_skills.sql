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
   E'Querés que, CADA VEZ que Claude vaya a escribir un mensaje de commit, siga automáticamente el formato Conventional Commits de tu equipo — sin que tengas que pedírselo, y sin gastar un contexto aparte. ¿Qué encaja mejor?',
   '{"multiple": false, "options": [
      {"id": "a", "text": "Un slash command: lo invocás manualmente escribiendo /commit cada vez que lo necesitás"},
      {"id": "b", "text": "Un subagente: delegás la tarea a un rol separado que corre con su propio contexto aislado"},
      {"id": "c", "text": "Una Skill: un procedimiento con una descripción que hace que Claude la consulte solo cuando el momento (redactar un commit) es relevante"},
      {"id": "d", "text": "Da igual: los tres hacen exactamente lo mismo de fondo"}
    ]}'::jsonb,
   '{"correct": ["c"]}'::jsonb),

  -- ── 2. autoria_archivo: escribir un SKILL.md completo ───────────────────
  (2, 'autoria_archivo'::exercise_type,
   'Escribí un SKILL.md',
   E'Escribí un SKILL.md completo para esta tarea. Prestá especial atención a la DESCRIPCIÓN: tiene que hacer que la Skill se dispare en el momento correcto y NO en otros.\n\nTAREA: generar un changelog a partir de los commits desde el último tag de git.\n- Debe agrupar los cambios por tipo de Conventional Commit (feat, fix, etc.).\n- Ignora commits de tipo chore y los de merge.\n- El resultado va a un archivo CHANGELOG.md, con la versión y la fecha arriba.\n\nEscribí el SKILL.md: frontmatter (name + description) y el procedimiento paso a paso. Mantenelo enfocado en ESTA sola tarea.',
   E'{"filename": "SKILL.md", "min_length": 150, "template": "---\\nname: \\ndescription: \\n---\\n\\n## Cuándo se activa\\n\\n## Procedimiento\\n\\n1. \\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: crear la Skill y probar activación ─────────────────
  (3, 'guiado_local'::exercise_type,
   'Probá que se activa (y que no)',
   'Creá la Skill real en un proyecto y probá dos casos: uno donde DEBERÍA activarse y uno donde NO. Registrá si el comportamiento fue el esperado — eso te dice si la descripción está bien calibrada.',
   '{"steps": [
      "Creá la Skill en la carpeta que corresponde (p. ej. .claude/skills/<nombre>/SKILL.md) con su frontmatter name + description",
      "Iniciá una sesión nueva para que Claude Code la registre",
      "CASO POSITIVO: pedí algo que debería dispararla (p. ej. \"generá el changelog de esta versión\") y confirmá que la Skill se invoca",
      "CASO NEGATIVO: pedí algo cercano pero distinto (p. ej. \"mostrame los últimos commits\") y confirmá que NO se dispara",
      "Anotá el resultado de ambos casos. Si se activó cuando no debía (o al revés), ajustá la description y volvé a probar"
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
