import { useCallback, useEffect, useState } from 'react'

import { supabase } from '@/lib/supabaseClient'
import { computeSummaries } from '@/lib/workshopResults'
import type { Exercise, Module, ParticipantSummary, Response } from '@/types'

/**
 * Resumen agregado por participante para un workshop. Trae 4 conjuntos planos
 * en paralelo (modules/exercises/participants/responses) y los cruza en memoria
 * vía computeSummaries — sin N+1. Se refresca cuando cambia `version`
 * (empujado por Postgres Changes desde el canal admin, igual que useWorkshopProgress).
 */
export function useWorkshopResults(
  workshopId: string | null,
  version: number,
): { summaries: ParticipantSummary[]; loading: boolean } {
  const [summaries, setSummaries] = useState<ParticipantSummary[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (active: () => boolean) => {
    if (!workshopId) {
      if (active()) {
        setSummaries([])
        setLoading(false)
      }
      return
    }
    if (active()) setLoading(true)

    const [modulesRes, exercisesRes, participantsRes] = await Promise.all([
      supabase.from('modules').select('*').order('order_index', { ascending: true }),
      supabase.from('exercises').select('*'),
      supabase
        .from('participants')
        .select('id, name')
        .eq('workshop_id', workshopId),
    ])

    const modules = (modulesRes.data as Module[]) ?? []
    const exercises = (exercisesRes.data as Exercise[]) ?? []
    const participants = (participantsRes.data as { id: string; name: string }[]) ?? []

    // Responses de los participantes de este workshop. Igual que useWorkshopProgress,
    // traemos y filtramos por el set de participant_id (RLS admin ya autoriza).
    const participantIds = new Set(participants.map((p) => p.id))
    let responses: Response[] = []
    if (participantIds.size > 0) {
      const { data } = await supabase
        .from('responses')
        .select('*')
        .in('participant_id', [...participantIds])
      responses = (data as Response[]) ?? []
    }

    if (active()) {
      setSummaries(computeSummaries({ modules, exercises, participants, responses }))
      setLoading(false)
    }
  }, [workshopId])

  useEffect(() => {
    let active = true
    load(() => active)
    return () => {
      active = false
    }
  }, [load, version])

  return { summaries, loading }
}
