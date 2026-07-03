import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import { ExerciseRenderer } from '@/components/exercises/ExerciseRenderer'
import { useResponses } from '@/hooks/useResponses'
import type { Exercise, Module } from '@/types'

interface Props {
  client: SupabaseClient
  participantId: string
  module: Module
}

/** Carga y renderiza los ejercicios de un módulo para el participante. */
export function ModuleView({ client, participantId, module }: Props) {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    client
      .from('exercises')
      .select('*')
      .eq('module_id', module.id)
      .order('order_index', { ascending: true })
      .then(({ data }) => {
        if (!active) return
        setExercises((data as Exercise[]) ?? [])
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [client, module.id])

  const { byExercise, saveResponse } = useResponses(
    client,
    participantId,
    exercises.map((e) => e.id),
  )

  return (
    <div>
      <h2 style={{ marginBottom: '0.25rem' }}>
        {module.order_index}. {module.title}
      </h2>
      {module.description && (
        <p style={{ color: '#666', marginTop: 0 }}>{module.description}</p>
      )}

      {loading ? (
        <p>Cargando ejercicios…</p>
      ) : exercises.length === 0 ? (
        <p style={{ color: '#888' }}>Este módulo todavía no tiene ejercicios.</p>
      ) : (
        exercises.map((ex) => (
          <ExerciseRenderer
            key={ex.id}
            exercise={ex}
            existing={byExercise[ex.id] ?? null}
            onSave={saveResponse}
            client={client}
            participantId={participantId}
          />
        ))
      )}
    </div>
  )
}
