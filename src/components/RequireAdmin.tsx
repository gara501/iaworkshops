import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'

import { useAdminSession } from '@/hooks/useAdminSession'

/** Guard de rutas de admin. Sin sesión de Supabase Auth → /admin/login. */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, loading } = useAdminSession()

  if (loading) return null

  if (!session) return <Navigate to="/admin/login" replace />

  return <>{children}</>
}
