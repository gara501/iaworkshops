-- ═══════════════════════════════════════════════════════════════════════════
-- Módulo 8 — Plugins · ejercicios
--
-- Objetivo: entender el sistema de plugins de Claude Code (paquetes que agrupan
-- comandos, skills, subagentes y hooks para distribuir en equipo) e instalar
-- uno real. Un plugin empaqueta y comparte todo lo de los módulos 4-7.
--
-- NOTA para el facilitador: el ejercicio 3 compara con "Powers" de Kiro (u otra
-- herramienta). Revisá ese módulo con info ACTUALIZADA de ambas herramientas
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
   'Un plugin de Claude Code sirve para empaquetar y compartir configuración con todo el equipo. ¿Qué puede agrupar? (marcá todas las que apliquen)',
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
   'Instalá un plugin',
   'Instalá un plugin desde un marketplace o repositorio y listá qué comandos o capacidades nuevas quedaron disponibles después de instalarlo.',
   '{"steps": [
      "Agregá un marketplace de plugins (p. ej. `/plugin marketplace add <repo>`) o abrí el gestor de plugins con `/plugin`",
      "Elegí un plugin simple e instalalo",
      "Iniciá/reiniciá la sesión para que se registre",
      "Listá qué quedó nuevo: comandos, skills, subagentes o hooks que trajo el plugin",
      "Usá una de las capacidades nuevas y anotá qué hacía ANTES de tenerla (qué te ahorró el plugin)"
    ]}'::jsonb,
   null),

  -- ── 3. autoria_archivo (discusión): plugin vs. Powers de Kiro ───────────
  (3, 'autoria_archivo'::exercise_type,
   'Plugins vs. "Powers" (discusión)',
   E'Ejercicio de reflexión, no de "respuesta correcta". Compará el concepto de PLUGIN de Claude Code con el de "Powers" en Kiro (o con el sistema equivalente de otra herramienta que conozca el grupo).\n\nEscribí una comparación breve y FUNDAMENTADA:\n- ¿Qué empaqueta cada uno? ¿Qué se comparte y qué no?\n- Una similitud concreta y una diferencia concreta (con ejemplo, no en abstracto).\n- ¿En qué caso preferirías uno sobre el otro?\n\nLo que importa es que sea específico y con ejemplos, no la extensión.',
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
