import { useCallback, useEffect, useState } from 'react'

import { supabase } from '@/lib/supabaseClient'
import type { Module } from '@/types'

/** Progreso agregado de un módulo: cuántas entregas completadas tiene. */
export interface ModuleProgress {
  module: Module
  exerciseCount: number
  /** Total de responses completadas (completed_at != null) en los ejercicios del módulo. */
  completedResponses: number
}

/**
 * Progreso agregado por módulo para un workshop. Se recalcula cuando cambia
 * `version` (empujado por Postgres Changes sobre responses desde el canal admin).
 *
 * Los ejercicios se cargan en la fase siguiente; hasta entonces exerciseCount=0
 * y la UI muestra la estructura lista con ceros.
 */
export function useWorkshopProgress(
  workshopId: string | null,
  version: number,
): { rows: ModuleProgress[]; loading: boolean } {
  const [rows, setRows] = useState<ModuleProgress[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    // Módulos (currículum fijo, iguales para todos los workshops).
    const { data: modules } = await supabase
      .from('modules')
      .select('*')
      .order('order_index', { ascending: true })

    if (!modules) {
      setRows([])
      setLoading(false)
      return
    }

    // Ejercicios (por ahora probablemente vacío; estructura lista para la fase 5).
    const { data: exercises } = await supabase
      .from('exercises')
      .select('id, module_id')

    // Entregas completadas del workshop, contadas por ejercicio.
    // (Filtramos por participantes de este workshop vía join implícito.)
    const { data: participants } = await supabase
      .from('participants')
      .select('id')
      .eq('workshop_id', workshopId ?? '')

    const participantIds = new Set((participants ?? []).map((p) => p.id))

    let completedByExercise: Record<string, number> = {}
    if (participantIds.size > 0) {
      const { data: responses } = await supabase
        .from('responses')
        .select('exercise_id, participant_id, completed_at')
        .not('completed_at', 'is', null)

      completedByExercise = (responses ?? [])
        .filter((r) => participantIds.has(r.participant_id))
        .reduce<Record<string, number>>((acc, r) => {
          acc[r.exercise_id] = (acc[r.exercise_id] ?? 0) + 1
          return acc
        }, {})
    }

    const exByModule = (exercises ?? []).reduce<Record<string, string[]>>(
      (acc, e) => {
        ;(acc[e.module_id] ??= []).push(e.id)
        return acc
      },
      {},
    )

    setRows(
      (modules as Module[]).map((m) => {
        const exIds = exByModule[m.id] ?? []
        return {
          module: m,
          exerciseCount: exIds.length,
          completedResponses: exIds.reduce(
            (sum, id) => sum + (completedByExercise[id] ?? 0),
            0,
          ),
        }
      }),
    )
    setLoading(false)
  }, [workshopId])

  useEffect(() => {
    if (!workshopId) return
    load()
  }, [workshopId, version, load])

  return { rows, loading }
}
