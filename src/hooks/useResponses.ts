import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { Response } from '@/types'

/**
 * Respuestas del participante para un conjunto de ejercicios. Usa el cliente
 * con header x-participant-id (RLS solo devuelve/permite las propias).
 * Guarda con upsert sobre la constraint (participant_id, exercise_id).
 */
export function useResponses(
  client: SupabaseClient | null,
  participantId: string,
  exerciseIds: string[],
) {
  const [byExercise, setByExercise] = useState<Record<string, Response>>({})
  const [loading, setLoading] = useState(true)

  const key = exerciseIds.join(',')

  useEffect(() => {
    if (!client || exerciseIds.length === 0) {
      setLoading(false)
      return
    }
    let active = true
    client
      .from('responses')
      .select('*')
      .in('exercise_id', exerciseIds)
      .then(({ data }) => {
        if (!active) return
        const map: Record<string, Response> = {}
        for (const r of (data as Response[]) ?? []) map[r.exercise_id] = r
        setByExercise(map)
        setLoading(false)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, key])

  const saveResponse = useCallback(
    async (
      exerciseId: string,
      patch: Partial<Pick<Response, 'content' | 'is_correct' | 'completed_at'>>,
    ) => {
      if (!client) return null
      const { data, error } = await client
        .from('responses')
        .upsert(
          { participant_id: participantId, exercise_id: exerciseId, ...patch },
          { onConflict: 'participant_id,exercise_id' },
        )
        .select()
        .single()
      if (error) return null
      const saved = data as Response
      setByExercise((prev) => ({ ...prev, [exerciseId]: saved }))
      return saved
    },
    [client, participantId],
  )

  return { byExercise, loading, saveResponse }
}
