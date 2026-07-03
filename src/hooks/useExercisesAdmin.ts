import { useCallback, useEffect, useState } from 'react'

import { supabase } from '@/lib/supabaseClient'
import type { Exercise } from '@/types'

/** Campos editables de un ejercicio (todo menos id/created_at). */
export type ExerciseDraft = Omit<Exercise, 'id' | 'created_at'>

interface UseExercisesAdmin {
  exercises: Exercise[]
  loading: boolean
  error: string | null
  saveExercise: (draft: ExerciseDraft, id?: string) => Promise<Exercise | null>
  deleteExercise: (id: string) => Promise<boolean>
  refresh: () => Promise<void>
}

/**
 * CRUD de ejercicios de un módulo (rol authenticated → RLS full).
 * Se re-carga cuando cambia el módulo seleccionado.
 */
export function useExercisesAdmin(moduleId: string | null): UseExercisesAdmin {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!moduleId) {
      setExercises([])
      return
    }
    setLoading(true)
    const { data, error: err } = await supabase
      .from('exercises')
      .select('*')
      .eq('module_id', moduleId)
      .order('order_index', { ascending: true })
    if (err) setError(err.message)
    else setExercises(data as Exercise[])
    setLoading(false)
  }, [moduleId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const saveExercise = useCallback(
    async (draft: ExerciseDraft, id?: string) => {
      setError(null)
      const query = id
        ? supabase.from('exercises').update(draft).eq('id', id).select().single()
        : supabase.from('exercises').insert(draft).select().single()

      const { data, error: err } = await query
      if (err) {
        setError(err.message)
        return null
      }
      const saved = data as Exercise
      setExercises((prev) => {
        const without = prev.filter((e) => e.id !== saved.id)
        return [...without, saved].sort((a, b) => a.order_index - b.order_index)
      })
      return saved
    },
    [],
  )

  const deleteExercise = useCallback(async (id: string) => {
    setError(null)
    const { error: err } = await supabase.from('exercises').delete().eq('id', id)
    if (err) {
      setError(err.message)
      return false
    }
    setExercises((prev) => prev.filter((e) => e.id !== id))
    return true
  }, [])

  return { exercises, loading, error, saveExercise, deleteExercise, refresh }
}
