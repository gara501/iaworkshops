import { useCallback, useEffect, useState } from 'react'

import { supabase } from '@/lib/supabaseClient'
import { generateAccessCode } from '@/lib/realtime'
import type { Workshop, WorkshopStatus } from '@/types'

/** Cantidad total de módulos del workshop (currículum fijo). */
export const TOTAL_MODULES = 11

interface UseWorkshopAdmin {
  workshops: Workshop[]
  loading: boolean
  error: string | null
  createWorkshop: (title: string, sessionDate: string | null) => Promise<Workshop | null>
  updateWorkshop: (id: string, patch: Partial<Workshop>) => Promise<Workshop | null>
  refresh: () => Promise<void>
}

/**
 * Carga y muta workshops desde el panel admin (rol authenticated → RLS full).
 * No maneja Realtime; eso vive en useAdminWorkshopChannel.
 */
export function useWorkshopAdmin(): UseWorkshopAdmin {
  const [workshops, setWorkshops] = useState<Workshop[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    const { data, error: err } = await supabase
      .from('workshops')
      .select('*')
      .order('created_at', { ascending: false })
    if (err) setError(err.message)
    else setWorkshops(data as Workshop[])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const createWorkshop = useCallback(
    async (title: string, sessionDate: string | null) => {
      setError(null)
      const { data, error: err } = await supabase
        .from('workshops')
        .insert({
          title,
          session_date: sessionDate,
          status: 'draft' as WorkshopStatus,
          access_code: generateAccessCode(),
          unlocked_order: 0,
        })
        .select()
        .single()

      if (err) {
        setError(err.message)
        return null
      }
      const created = data as Workshop
      setWorkshops((prev) => [created, ...prev])
      return created
    },
    [],
  )

  const updateWorkshop = useCallback(
    async (id: string, patch: Partial<Workshop>) => {
      setError(null)
      const { data, error: err } = await supabase
        .from('workshops')
        .update(patch)
        .eq('id', id)
        .select()
        .single()

      if (err) {
        setError(err.message)
        return null
      }
      const updated = data as Workshop
      setWorkshops((prev) => prev.map((w) => (w.id === id ? updated : w)))
      return updated
    },
    [],
  )

  return { workshops, loading, error, createWorkshop, updateWorkshop, refresh }
}
