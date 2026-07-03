import { useState } from 'react'

import type {
  Exercise,
  GuiadoConfig,
  GuiadoContent,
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

/** Guiado local: checklist de pasos + notas opcionales + marcar completado. */
export function GuiadoExercise({ exercise, existing, onSave }: Props) {
  const config = exercise.config as GuiadoConfig
  const prev = existing?.content as GuiadoContent | undefined

  const [checked, setChecked] = useState<boolean[]>(
    prev?.checked ?? config.steps.map(() => false),
  )
  const [notes, setNotes] = useState(prev?.notes ?? '')
  const [done, setDone] = useState(existing?.completed_at != null)

  const allChecked = checked.every(Boolean)

  function toggle(i: number) {
    setChecked((c) => c.map((v, j) => (j === i ? !v : v)))
    setDone(false)
  }

  async function complete() {
    const content: GuiadoContent = { checked, notes }
    await onSave(exercise.id, {
      content,
      is_correct: null, // no hay corrección; es un ejercicio de seguir pasos
      completed_at: new Date().toISOString(),
    })
    setDone(true)
  }

  return (
    <div>
      {config.steps.map((step, i) => (
        <label key={i} className="step-row">
          <input type="checkbox" checked={checked[i]} onChange={() => toggle(i)} />
          <span style={{ textDecoration: checked[i] ? 'line-through' : 'none' }}>
            {step}
          </span>
        </label>
      ))}

      <textarea
        className="ex-textarea"
        style={{ minHeight: 90, marginTop: '0.75rem' }}
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value)
          setDone(false)
        }}
        placeholder="Notas u output (opcional)…"
      />

      <button className="ex-btn" onClick={complete} disabled={!allChecked}>
        {done ? 'Completado ✓' : 'Marcar como completado'}
      </button>

      {!allChecked && (
        <p style={{ fontSize: '0.8rem', color: '#6b7280', marginTop: '0.4rem' }}>
          Marcá todos los pasos para poder completar el ejercicio.
        </p>
      )}
    </div>
  )
}
