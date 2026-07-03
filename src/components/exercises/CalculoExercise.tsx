import { useState } from 'react'

import { CheckPulse, Reveal } from '@/components/motion'
import { validateCalculo } from '@/lib/exerciseValidation'
import type {
  CalculoAnswer,
  CalculoConfig,
  CalculoContent,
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

/** Cálculo: input numérico/texto validado contra la respuesta esperada. */
export function CalculoExercise({ exercise, existing, onSave }: Props) {
  const config = exercise.config as CalculoConfig
  const answer = exercise.expected_answer as CalculoAnswer

  const initial = (existing?.content as CalculoContent | undefined)?.value ?? ''
  const [value, setValue] = useState(initial)
  const [result, setResult] = useState<boolean | null>(existing?.is_correct ?? null)

  async function submit() {
    const content: CalculoContent = { value }
    const isCorrect = validateCalculo(answer, content)
    setResult(isCorrect)
    await onSave(exercise.id, {
      content,
      is_correct: isCorrect,
      completed_at: new Date().toISOString(),
    })
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          className="ex-input"
          type={config.input_type === 'number' ? 'number' : 'text'}
          step="any"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={result !== null}
          style={{ maxWidth: 220 }}
        />
        {config.unit && <span>{config.unit}</span>}
      </div>

      {result === null ? (
        <button className="ex-btn" onClick={submit} disabled={value.trim() === ''}>
          Verificar
        </button>
      ) : (
        <Reveal className={`ex-feedback ${result ? 'ok' : 'bad'}`}>
          {result ? (
            <span>
              <CheckPulse>✓</CheckPulse> ¡Correcto!
            </span>
          ) : (
            '✗ Incorrecto. Revise su cálculo.'
          )}
        </Reveal>
      )}
    </div>
  )
}
