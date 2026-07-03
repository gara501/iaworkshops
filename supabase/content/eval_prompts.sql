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
