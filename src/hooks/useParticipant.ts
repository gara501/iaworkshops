import { useContext } from 'react'

import {
  ParticipantContext,
  type ParticipantContextValue,
} from '@/lib/participantSession'

/** Accede a la sesión del participante. Debe usarse dentro del provider. */
export function useParticipant(): ParticipantContextValue {
  const ctx = useContext(ParticipantContext)
  if (!ctx) {
    throw new Error('useParticipant debe usarse dentro de <ParticipantProvider>')
  }
  return ctx
}
