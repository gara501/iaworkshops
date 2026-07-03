import { useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import { Reveal } from '@/components/motion'
import { useAiEvaluation } from '@/hooks/useAiEvaluation'
import type {
  AiFeedback,
  AutoriaConfig,
  AutoriaContent,
  Exercise,
  Response,
} from '@/types'

interface Props {
  exercise: Exercise
  existing: Response | null
  onSave: (
    exerciseId: string,
    patch: Partial<Pick<Response, 'content' | 'is_correct' | 'completed_at'>>,
  ) => Promise<Response | null>
  client: SupabaseClient
  participantId: string
}

/** Feedback previamente guardado (viene serializado como JSON en ai_feedback). */
function parseSaved(existing: Response | null): AiFeedback | null {
  if (!existing?.ai_feedback) return null
  try {
    return JSON.parse(existing.ai_feedback) as AiFeedback
  } catch {
    return null
  }
}

/**
 * Autoría de archivo con evaluación por IA.
 *
 * Al enviar, la Edge Function `evaluate-submission` manda el contenido a Groq
 * con el prompt de evaluación específico del ejercicio, guarda el resultado en
 * responses.ai_feedback y lo devuelve. Este componente solo maneja la UI:
 * carga, feedback estructurado y reintento ante error. No conoce a Groq.
 */
export function AutoriaExercise({ exercise, existing, participantId, client }: Props) {
  const config = exercise.config as AutoriaConfig
  const initial =
    (existing?.content as AutoriaContent | undefined)?.text ?? config.template ?? ''

  const [text, setText] = useState(initial)
  const { status, feedback, errorMsg, evaluate, setFeedback } = useAiEvaluation(
    client,
    participantId,
  )

  // Feedback a mostrar: el recién evaluado, o el que ya estaba guardado.
  const shown = feedback ?? parseSaved(existing)

  const tooShort =
    config.min_length != null && text.trim().length < config.min_length
  const loading = status === 'loading'

  async function submit() {
    // Limpiamos el feedback previo mientras re-evaluamos.
    setFeedback(null)
    await evaluate(exercise.id, text)
  }

  return (
    <div>
      {config.filename && <div className="filename-tag">{config.filename}</div>}

      <textarea
        className="ex-textarea"
        value={text}
        disabled={loading}
        onChange={(e) => setText(e.target.value)}
        placeholder={config.template ? '' : 'Escriba su contenido aquí…'}
      />

      {config.min_length != null && (
        <p className="hint" style={{ color: tooShort ? 'var(--bad)' : undefined }}>
          {text.trim().length} / {config.min_length} caracteres mínimos
        </p>
      )}

      <button
        className="ex-btn"
        onClick={submit}
        disabled={tooShort || text.trim() === '' || loading}
      >
        {loading ? 'Evaluando…' : shown ? 'Volver a evaluar' : 'Enviar para evaluación'}
      </button>

      {loading && (
        <div className="ex-feedback info">⏳ La IA está revisando su archivo…</div>
      )}

      {status === 'error' && (
        <div className="ex-feedback bad">
          {errorMsg}
          <button className="ex-btn secondary" onClick={submit} style={{ marginTop: '0.5rem' }}>
            Reintentar
          </button>
        </div>
      )}

      {shown && !loading && <FeedbackCard fb={shown} />}
    </div>
  )
}

/** Render del feedback estructurado: puntaje + fortalezas + sugerencias. */
function FeedbackCard({ fb }: { fb: AiFeedback }) {
  const tone = fb.puntaje >= 70 ? 'ok' : fb.puntaje >= 40 ? 'info' : 'bad'
  return (
    <Reveal className={`ex-feedback ${tone}`}>
      <div style={{ fontWeight: 600, fontSize: 'var(--text-lg)', fontFamily: 'var(--font-serif)' }}>
        Puntaje: {fb.puntaje}/100
      </div>

      {fb.fortalezas.length > 0 && (
        <div style={{ marginTop: 'var(--space-3)' }}>
          <strong>✓ Fortalezas</strong>
          <ul style={{ margin: 'var(--space-1) 0 0', paddingLeft: '1.2rem' }}>
            {fb.fortalezas.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {fb.sugerencias_de_mejora.length > 0 && (
        <div style={{ marginTop: 'var(--space-3)' }}>
          <strong>→ Sugerencias de mejora</strong>
          <ul style={{ margin: 'var(--space-1) 0 0', paddingLeft: '1.2rem' }}>
            {fb.sugerencias_de_mejora.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </Reveal>
  )
}
