// ═══════════════════════════════════════════════════════════════════════════
// Edge Function: evaluate-submission
//
// Intermediario seguro entre el participante y Groq. La GROQ_KEY vive SOLO acá
// (secreto del entorno de la función), nunca llega al bundle del cliente.
//
// Flujo:
//   1. Recibe { exercise_id, participant_id, content }.
//   2. Con service-role (salta RLS) lee el ejercicio → saca su eval_prompt.
//   3. Llama a evaluarConIA (capa LLM desacoplada).
//   4. Persiste el feedback (JSON) en responses.ai_feedback + is_correct=true.
//   5. Devuelve el feedback estructurado al cliente.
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

  // ── Traer el ejercicio y su prompt de evaluación (configurable por ejercicio)
  const { data: exercise, error: exErr } = await admin
    .from('exercises')
    .select('type, expected_answer')
    .eq('id', exercise_id)
    .maybeSingle()

  if (exErr || !exercise) return json({ error: 'exercise_not_found' }, 404)
  if (exercise.type !== 'autoria_archivo') {
    return json({ error: 'not_evaluable' }, 400)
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
