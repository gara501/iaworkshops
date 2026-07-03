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
   'Conectá un MCP server real',
   'Conectá un MCP server siguiendo la documentación oficial y usalo para completar una tarea concreta en esta sesión. Elegí uno simple para la demo (por ejemplo el de filesystem, o algún servicio público de prueba).',
   '{"steps": [
      "Elegí un MCP server simple (p. ej. filesystem, o uno público de prueba) y buscá su comando/URL de conexión en la doc oficial",
      "Agregalo con `claude mcp add <nombre> ...` (o editá el archivo de settings correspondiente)",
      "Iniciá/reiniciá la sesión y verificá que aparece conectado (p. ej. `claude mcp list` o `/mcp`)",
      "Pedile a Claude que use una herramienta expuesta por ese server para resolver algo concreto",
      "Anotá qué herramientas del server aparecieron disponibles y qué tarea resolviste con una de ellas"
    ]}'::jsonb,
   null),

  -- ── 3. autoria_archivo: redactar la config de conexión ───────────────────
  (3, 'autoria_archivo'::exercise_type,
   'Redactá la configuración de un MCP server',
   E'Escribí la configuración para conectar un MCP server, en el formato de settings que corresponde. Que sea coherente y completa para este caso de uso.\n\nCASO: querés conectar un MCP server de filesystem que exponga SOLO la carpeta de un proyecto, para que Claude pueda leer y escribir ahí.\n- El server se levanta con el paquete oficial vía npx.\n- La ruta permitida es `/Users/tu-usuario/proyectos/nimbus`.\n- Nombrá el server `nimbus-fs`.\n\nEscribí el bloque de configuración (JSON) tal como iría en el archivo de settings de MCP.',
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
