import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabaseClient'
import type { Module } from '@/types'

/**
 * Carga los módulos ordenados. Acepta un cliente opcional: el admin usa el
 * cliente base (ve todos), el participante pasa su cliente con header para que
 * RLS filtre solo los desbloqueados.
 */
export function useModules(client: SupabaseClient = supabase): {
  modules: Module[]
  loading: boolean
} {
  const [modules, setModules] = useState<Module[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    client
      .from('modules')
      .select('*')
      .order('order_index', { ascending: true })
      .then(({ data }) => {
        if (!active) return
        setModules((data as Module[]) ?? [])
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [client])

  return { modules, loading }
}
