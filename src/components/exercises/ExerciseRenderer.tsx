import type { SupabaseClient } from '@supabase/supabase-js'

import { AutoriaExercise } from '@/components/exercises/AutoriaExercise'
import { CalculoExercise } from '@/components/exercises/CalculoExercise'
import { GuiadoExercise } from '@/components/exercises/GuiadoExercise'
import { QuizExercise } from '@/components/exercises/QuizExercise'
import type { Exercise, Response } from '@/types'
import '@/components/exercises/exercises.css'

interface Props {
  exercise: Exercise
  existing: Response | null
  onSave: (
    exerciseId: string,
    patch: Partial<Pick<Response, 'content' | 'is_correct' | 'completed_at'>>,
  ) => Promise<Response | null>
  // Solo autoría los usa (invoca la Edge Function de evaluación con IA).
  client: SupabaseClient
  participantId: string
}

/** Envuelve un ejercicio en su card y delega el render según el tipo. */
export function ExerciseRenderer({
  exercise,
  existing,
  onSave,
  client,
  participantId,
}: Props) {
  return (
    <div className="exercise-card">
      {exercise.title && <h3>{exercise.title}</h3>}
      <p className="exercise-prompt">{exercise.prompt}</p>

      {exercise.type === 'quiz' && (
        <QuizExercise exercise={exercise} existing={existing} onSave={onSave} />
      )}
      {exercise.type === 'calculo' && (
        <CalculoExercise exercise={exercise} existing={existing} onSave={onSave} />
      )}
      {exercise.type === 'autoria_archivo' && (
        <AutoriaExercise
          exercise={exercise}
          existing={existing}
          onSave={onSave}
          client={client}
          participantId={participantId}
        />
      )}
      {exercise.type === 'guiado_local' && (
        <GuiadoExercise exercise={exercise} existing={existing} onSave={onSave} />
      )}
    </div>
  )
}
