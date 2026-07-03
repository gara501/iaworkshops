import { createContext } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { ParticipantSession } from '@/types'

/** Clave de localStorage donde persiste la sesión del participante. */
export const PARTICIPANT_STORAGE_KEY = 'workshop_participant'

export interface ParticipantContextValue {
  /** Sesión actual, o null si no hay participante logueado. */
  session: ParticipantSession | null
  /** Cliente Supabase con header x-participant-id, o null si no hay sesión. */
  client: SupabaseClient | null
  /** Persiste la sesión (tras un login exitoso). */
  login: (session: ParticipantSession) => void
  /** Limpia la sesión (logout o revalidación fallida). */
  logout: () => void
  /** true mientras se lee localStorage al montar (evita redirects prematuros). */
  loading: boolean
}

export const ParticipantContext = createContext<ParticipantContextValue | null>(
  null,
)

/** Lee la sesión persistida desde localStorage (o null si no hay/está corrupta). */
export function readStoredSession(): ParticipantSession | null {
  try {
    const raw = localStorage.getItem(PARTICIPANT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ParticipantSession>
    if (parsed.participantId && parsed.workshopId && parsed.name) {
      return parsed as ParticipantSession
    }
    return null
  } catch {
    return null
  }
}
