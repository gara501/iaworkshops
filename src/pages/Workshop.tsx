import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { useParticipant } from '@/hooks/useParticipant'
import { useParticipantWorkshopChannel } from '@/hooks/useParticipantWorkshopChannel'
import type { WorkshopStatus } from '@/types'

/**
 * Vista principal del participante.
 *
 * - Al entrar, valida contra el backend que el workshop exista y esté activo.
 * - Se suscribe al canal del workshop: recibe el broadcast de desbloqueo y
 *   actualiza en vivo cuántos módulos están disponibles, sin recargar.
 * (El contenido de los módulos es de la fase siguiente.)
 */
export function Workshop() {
  const navigate = useNavigate()
  const { session, client, logout } = useParticipant()

  const [checking, setChecking] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const [initial, setInitial] = useState<{
    unlockedOrder: number
    status: WorkshopStatus
  } | null>(null)

  // Validación + carga del estado inicial del workshop.
  useEffect(() => {
    if (!session || !client) return
    let active = true

    async function load() {
      const { data, error } = await client!
        .from('workshops')
        .select('unlocked_order, status')
        .eq('id', session!.workshopId)
        .maybeSingle()

      if (!active) return

      if (error || !data || data.status !== 'active') {
        setNotice('El workshop ya no está activo. Volvé a ingresar cuando el facilitador lo reactive.')
        logout()
        setTimeout(() => navigate('/login', { replace: true }), 1800)
        return
      }
      setInitial({ unlockedOrder: data.unlocked_order, status: data.status })
      setChecking(false)
    }

    load()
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
        ) : initial && session && client ? (
          <LiveWorkshop
            client={client}
            workshopId={session.workshopId}
            participantId={session.participantId}
            name={session.name}
            initialUnlockedOrder={initial.unlockedOrder}
            initialStatus={initial.status}
          />
        ) : null}
      </main>
    </PageTransition>
  )
}

/**
 * Subcomponente que solo se monta cuando ya hay sesión + estado inicial válidos,
 * para poder llamar al hook de canal con valores garantizados (no condicional).
 */
function LiveWorkshop(props: {
  client: NonNullable<ReturnType<typeof useParticipant>['client']>
  workshopId: string
  participantId: string
  name: string
  initialUnlockedOrder: number
  initialStatus: WorkshopStatus
}) {
  // currentModule: por ahora null (sin navegación de módulos hasta la fase 5).
  const { unlockedOrder, status } = useParticipantWorkshopChannel({
    ...props,
    currentModule: null,
  })

  if (status === 'finished') {
    return (
      <p className="auth-error" style={{ marginTop: '1rem' }}>
        El facilitador finalizó el workshop. ¡Gracias por participar!
      </p>
    )
  }

  return (
    <div>
      <p>¡Hola, {props.name}!</p>
      {unlockedOrder === 0 ? (
        <p style={{ color: '#666' }}>
          ⏳ Esperando a que el facilitador desbloquee el primer módulo…
        </p>
      ) : (
        <p>
          Módulos disponibles: <strong>{unlockedOrder}</strong>. (El contenido
          aparecerá acá en la fase siguiente.)
        </p>
      )}
    </div>
  )
}
