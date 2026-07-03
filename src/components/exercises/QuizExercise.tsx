import { useState } from 'react'

import { CheckPulse, Reveal } from '@/components/motion'
import { validateQuiz } from '@/lib/exerciseValidation'
import type {
  Exercise,
  QuizAnswer,
  QuizConfig,
  QuizContent,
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

/** Quiz: selección (única o múltiple) con validación inmediata en cliente. */
export function QuizExercise({ exercise, existing, onSave }: Props) {
  const config = exercise.config as QuizConfig
  const answer = exercise.expected_answer as QuizAnswer

  const initial = (existing?.content as QuizContent | undefined)?.selected ?? []
  const [selected, setSelected] = useState<string[]>(initial)
  const [result, setResult] = useState<boolean | null>(existing?.is_correct ?? null)

  function toggle(id: string) {
    if (result !== null) return // ya respondido; bloquea cambios
    if (config.multiple) {
      setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
    } else {
      setSelected([id])
    }
  }

  async function submit() {
    const content: QuizContent = { selected }
    const isCorrect = validateQuiz(answer, content)
    setResult(isCorrect)
    await onSave(exercise.id, {
      content,
      is_correct: isCorrect,
      completed_at: new Date().toISOString(),
    })
  }

  return (
    <div>
      {config.options.map((opt) => {
        const isChosen = selected.includes(opt.id)
        const showCorrect = result !== null && answer.correct.includes(opt.id)
        const showWrong = result !== null && isChosen && !answer.correct.includes(opt.id)
        return (
          <label
            key={opt.id}
            className={`opt-row ${result !== null ? 'locked' : ''} ${showCorrect ? 'correct' : ''} ${showWrong ? 'incorrect' : ''}`}
          >
            <input
              type={config.multiple ? 'checkbox' : 'radio'}
              name={exercise.id}
              checked={isChosen}
              onChange={() => toggle(opt.id)}
              disabled={result !== null}
            />
            <strong>{opt.id.toUpperCase()}.</strong> {opt.text}
          </label>
        )
      })}

      {result === null ? (
        <button className="ex-btn" onClick={submit} disabled={selected.length === 0}>
          Responder
        </button>
      ) : (
        <Reveal className={`ex-feedback ${result ? 'ok' : 'bad'}`}>
          {result ? (
            <span>
              <CheckPulse>✓</CheckPulse> ¡Correcto!
            </span>
          ) : (
            '✗ Incorrecto. La respuesta correcta está marcada en verde.'
          )}
        </Reveal>
      )}
    </div>
  )
}
