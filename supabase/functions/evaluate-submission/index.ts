// ═══════════════════════════════════════════════════════════════════════════
// Edge Function: evaluate-submission
//
// Intermediario seguro entre el participante y Groq. La GROQ_KEY vive SOLO acá
// (secreto del entorno de la función), nunca llega al bundle del cliente.
//
// Flujo:
//   1. Recibe { exercise_id, participant_id, content }.
//   2. Con service-role (salta RLS) VALIDA que el participante exista, que su
//      workshop esté activo y que el ejercicio pertenezca a un módulo
//      desbloqueado — las mismas reglas que RLS aplica en el path normal.
//   3. Lee el ejercicio → saca su eval_prompt.
//   4. Llama a evaluarConIA (capa LLM desacoplada).
//   5. Persiste el feedback (JSON) en responses.ai_feedback + is_correct=true.
//   6. Devuelve el feedback estructurado al cliente.
//
// IMPORTANTE — por qué la validación vive acá y no en RLS:
//   Esta función usa service-role, que BYPASSA Row Level Security. Es el único
//   punto de la app donde el código elude RLS a propósito (para leer el
//   eval_prompt y persistir a nombre del participante). Ese poder obliga a
//   replicar a mano las reglas que RLS aplicaría sola: sin esto, cualquiera
//   podría invocar la función con el participant_id de otro y marcarle
//   ejercicios como completados con feedback arbitrario.
//
// Deploy:  supabase functions deploy evaluate-submission
// Secreto: supabase secrets set GROQ_KEY=...   (o vía dashboard)
// ═══════════════════════════════════════════════════════════════════════════

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { evaluarConIA, LlmError, type AiFeedback } from './llm.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-participant-id',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })

// Prompt genérico de reserva si el ejercicio no define uno propio.
const DEFAULT_EVAL_PROMPT =
  'Sos un evaluador técnico de un taller sobre Claude Code. Evaluá el contenido ' +
  'del participante con criterio formativo y constructivo: claridad, especificidad, ' +
  'foco (que no intente hacer demasiado) y ausencia de redundancia. Puntuá de 0 a 100.'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  // ── Parseo y validación del body ──────────────────────────────────────────
  let body: { exercise_id?: string; participant_id?: string; content?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid_json' }, 400)
  }
  const { exercise_id, participant_id, content } = body
  if (!exercise_id || !participant_id || typeof content !== 'string') {
    return json({ error: 'missing_fields' }, 400)
  }
  if (content.trim().length < 20) {
    return json({ error: 'content_too_short' }, 400)
  }

  // ── Cliente service-role: salta RLS para leer el ejercicio y escribir la
  //    respuesta. Vive solo en el servidor, con el secreto del entorno.
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // ── Autorización: replicamos a mano lo que RLS haría, porque service-role la
  //    bypassa. El participante debe existir y su workshop estar activo.
  const { data: participant, error: pErr } = await admin
    .from('participants')
    .select('id, workshop:workshops!inner(id, status, unlocked_order)')
    .eq('id', participant_id)
    .maybeSingle()

  if (pErr || !participant) return json({ error: 'participant_not_found' }, 404)

  // supabase-js tipa la relación !inner como array o objeto según el join;
  // normalizamos para leer status/unlocked_order de forma segura.
  const workshop = Array.isArray(participant.workshop)
    ? participant.workshop[0]
    : participant.workshop
  if (!workshop || workshop.status !== 'active') {
    return json({ error: 'workshop_not_active' }, 403)
  }

  // ── Traer el ejercicio junto al order_index de su módulo, para exigir que
  //    esté DESBLOQUEADO en el workshop del participante (mismo criterio que la
  //    policy participant_insert_own_responses).
  const { data: exercise, error: exErr } = await admin
    .from('exercises')
    .select('type, expected_answer, module:modules!inner(order_index)')
    .eq('id', exercise_id)
    .maybeSingle()

  if (exErr || !exercise) return json({ error: 'exercise_not_found' }, 404)
  if (exercise.type !== 'autoria_archivo') {
    return json({ error: 'not_evaluable' }, 400)
  }

  const module = Array.isArray(exercise.module)
    ? exercise.module[0]
    : exercise.module
  if (!module || module.order_index > workshop.unlocked_order) {
    return json({ error: 'module_locked' }, 403)
  }

  const evalPrompt =
    (exercise.expected_answer as { eval_prompt?: string } | null)?.eval_prompt?.trim() ||
    DEFAULT_EVAL_PROMPT

  // ── Llamada al LLM (capa desacoplada) con manejo de errores clasificado ────
  let feedback: AiFeedback
  try {
    feedback = await evaluarConIA(evalPrompt, content)
  } catch (e) {
    if (e instanceof LlmError) {
      // 503 para fallos transitorios (el cliente puede reintentar); 500 para config.
      const ret60 = e.kind === 'config' ? 500 : 503
      console.error(`LlmError[${e.kind}]: ${e.message}`)
      return json({ error: 'llm_failed', kind: e.kind }, ret60)
    }
    console.error('Error inesperado:', e)
    return json({ error: 'unexpected' }, 500)
  }

  // ── Persistir: JSON serializado en ai_feedback, is_correct=true (completado)
  const feedbackStr = JSON.stringify(feedback)
  const { error: upErr } = await admin
    .from('responses')
    .upsert(
      {
        participant_id,
        exercise_id,
        content: { text: content },
        ai_feedback: feedbackStr,
        is_correct: true, // formativo: enviar = completado
        completed_at: new Date().toISOString(),
      },
      { onConflict: 'participant_id,exercise_id' },
    )

  if (upErr) {
    console.error('Error al guardar la respuesta:', upErr)
    // El feedback se generó bien; devolvémoslo igual para no perder el trabajo,
    // pero avisamos que no persistió.
    return json({ feedback, warning: 'not_persisted' }, 200)
  }

  return json({ feedback }, 200)
})
