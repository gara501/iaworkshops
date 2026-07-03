import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'

import { useParticipant } from '@/hooks/useParticipant'

/**
 * Guard de rutas de participante. Sin sesión → redirige a /login.
 * Espera a que termine la rehidratación de localStorage para no expulsar
 * a un participante válido durante el primer render tras un reload.
 */
export function RequireParticipant({ children }: { children: ReactNode }) {
  const { session, loading } = useParticipant()

  if (loading) return null // breve; evita flash de redirect en el reload

  if (!session) return <Navigate to="/login" replace />

  return <>{children}</>
}
