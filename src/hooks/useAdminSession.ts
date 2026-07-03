import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabaseClient'

interface AdminSessionState {
  session: Session | null
  loading: boolean
}

/**
 * Sesión del admin vía Supabase Auth. Supabase persiste y refresca la sesión
 * solo; acá solo la observamos con onAuthStateChange (dispara al montar y en
 * cada cambio de auth).
 */
export function useAdminSession(): AdminSessionState {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  return { session, loading }
}
