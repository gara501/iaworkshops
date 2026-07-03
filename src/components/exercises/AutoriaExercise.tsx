import { useState } from 'react'

import type {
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
}

/**
 * Autoría de archivo: editor de texto simple. Solo guarda el contenido
 * (is_correct = null). La evaluación con la API de Claude es la fase siguiente;
 * acá queda el placeholder.
 */
export function AutoriaExercise({ exercise, existing, onSave }: Props) {
  const config = exercise.config as AutoriaConfig
  const initial =
    (existing?.content as AutoriaContent | undefined)?.text ?? config.template ?? ''

  const [text, setText] = useState(initial)
  const [saved, setSaved] = useState(existing?.completed_at != null)

  const tooShort =
    config.min_length != null && text.trim().length < config.min_length

  async function submit() {
    const content: AutoriaContent = { text }
    await onSave(exercise.id, {
      content,
      is_correct: null, // sin evaluación automática todavía
      completed_at: new Date().toISOString(),
    })
    setSaved(true)
  }

  return (
    <div>
      {config.filename && <div className="filename-tag">{config.filename}</div>}

      <textarea
        className="ex-textarea"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          setSaved(false)
        }}
        placeholder={config.template ? '' : 'Escribí tu contenido acá…'}
      />

      {config.min_length != null && (
        <p style={{ fontSize: '0.8rem', color: tooShort ? '#991b1b' : '#6b7280', margin: '0.4rem 0 0' }}>
          {text.trim().length} / {config.min_length} caracteres mínimos
        </p>
      )}

      <button className="ex-btn" onClick={submit} disabled={tooShort || text.trim() === ''}>
        {saved ? 'Guardado ✓ — guardar de nuevo' : 'Guardar'}
      </button>

      <div className="ex-feedback info">
        ℹ El feedback automático con la API de Claude llegará en la próxima fase.
        Por ahora tu contenido queda guardado.
      </div>
    </div>
  )
}
