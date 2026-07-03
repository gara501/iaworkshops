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
   'Escribí una spec',
   E'Escribí una spec breve para esta feature. Lo que se evalúa es que los criterios de aceptación sean VERIFICABLES (no ambiguos) y que cubras los casos borde relevantes.\n\nFEATURE: función `applyCoupon(cart, code)` para el carrito de Nimbus.\n- Un cupón tiene un porcentaje de descuento y una fecha de expiración.\n- Reglas: solo un cupón por carrito; no se aplica a carritos vacíos; un cupón expirado se rechaza; el descuento nunca deja el total por debajo de 0.\n\nEscribí: (a) requisitos en una línea cada uno, y (b) criterios de aceptación testeables (formato dado ENTRADA → RESULTADO ESPERADO), incluyendo casos borde.',
   E'{"filename": "spec-apply-coupon.md", "min_length": 180, "template": "# Spec — applyCoupon\\n\\n## Requisitos\\n\\n- \\n\\n## Criterios de aceptación\\n\\n- [ ] ENTRADA:  → ESPERADO: \\n\\n## Casos borde\\n\\n- [ ] \\n"}'::jsonb,
   null),

  -- ── 3. guiado_local: generar desde la spec y validar ────────────────────
  (3, 'guiado_local'::exercise_type,
   'Generá desde la spec y validá',
   'Usá la spec que escribiste para que Claude Code genere la implementación, y después corré un mecanismo de validación (tests o checklist) que confirme si cumple lo especificado. Documentá si hubo que iterar y por qué.',
   '{"steps": [
      "Pasale la spec a Claude Code y pedile que genere la implementación guiándose SOLO por ella",
      "Pedile también los tests derivados de los criterios de aceptación (o escribí un checklist a partir de ellos)",
      "Corré los tests / recorré el checklist y anotá cuáles pasan y cuáles no",
      "Si algo no cumple, iterá: ¿fue el código, o la spec era ambigua? Corregí lo que corresponda",
      "Documentá: cuántas iteraciones hicieron falta y si el problema estuvo en la generación o en la spec"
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
