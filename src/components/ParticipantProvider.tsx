import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { createParticipantClient } from '@/lib/supabaseClient'
import {
  ParticipantContext,
  PARTICIPANT_STORAGE_KEY,
  readStoredSession,
} from '@/lib/participantSession'
import type { ParticipantSession } from '@/types'

/**
 * Provee la sesión del participante a toda la app.
 *
 * - Al montar, rehidrata la sesión desde localStorage (sobrevive reloads).
 * - Deriva un cliente Supabase con header x-participant-id cuando hay sesión.
 * - login/logout persisten y limpian localStorage.
 */
export function ParticipantProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ParticipantSession | null>(null)
  const [loading, setLoading] = useState(true)

  // Rehidratación: una sola vez al montar.
  useEffect(() => {
    setSession(readStoredSession())
    setLoading(false)
  }, [])

  const login = useCallback((next: ParticipantSession) => {
    localStorage.setItem(PARTICIPANT_STORAGE_KEY, JSON.stringify(next))
    setSession(next)
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(PARTICIPANT_STORAGE_KEY)
    setSession(null)
  }, [])

  // El cliente con identidad se recrea solo cuando cambia el participantId.
  const client = useMemo(
    () => (session ? createParticipantClient(session.participantId) : null),
    [session],
  )

  const value = useMemo(
    () => ({ session, client, login, logout, loading }),
    [session, client, login, logout, loading],
  )

  return (
    <ParticipantContext.Provider value={value}>
      {children}
    </ParticipantContext.Provider>
  )
}
