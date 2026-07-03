import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { useParticipant } from '@/hooks/useParticipant'

/**
 * Vista principal del participante.
 *
 * Al entrar, revalida contra el backend que el workshop siga activo: cubre el
 * caso en que el facilitador finaliza el workshop mientras el participante
 * tiene la pestaña abierta. Si ya no está activo → logout + vuelta al login.
 * (El contenido de los módulos es de la fase siguiente.)
 */
export function Workshop() {
  const navigate = useNavigate()
  const { session, client, logout } = useParticipant()
  const [checking, setChecking] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (!session || !client) return
    let active = true

    async function revalidate() {
      // Con el header x-participant-id, RLS solo devuelve el workshop propio
      // si sigue visible para el participante.
      const { data, error } = await client!
        .from('workshops')
        .select('status')
        .eq('id', session!.workshopId)
        .maybeSingle()

      if (!active) return

      if (error || !data || data.status !== 'active') {
        setNotice('El workshop ya no está activo. Volvé a ingresar cuando el facilitador lo reactive.')
        logout()
        setTimeout(() => navigate('/login', { replace: true }), 1800)
        return
      }
      setChecking(false)
    }

    revalidate()
    return () => {
      active = false
    }
  }, [session, client, logout, navigate])

  return (
    <PageTransition>
      <main style={{ padding: '2rem', maxWidth: 720, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1>Workshop</h1>
          <button onClick={logout} style={{ cursor: 'pointer' }}>
            Salir
          </button>
        </header>

        {notice && <p className="auth-error" style={{ marginTop: '1rem' }}>{notice}</p>}

        {checking && !notice ? (
          <p>Cargando…</p>
        ) : (
          <p>
            ¡Hola, {session?.name}! Los módulos aparecerán acá. (Contenido: fase siguiente)
          </p>
        )}
      </main>
    </PageTransition>
  )
}
