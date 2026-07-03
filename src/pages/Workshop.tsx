import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { ModuleView } from '@/components/ModuleView'
import { PageTransition } from '@/components/PageTransition'
import { useModules } from '@/hooks/useModules'
import { useParticipant } from '@/hooks/useParticipant'
import { useParticipantWorkshopChannel } from '@/hooks/useParticipantWorkshopChannel'
import type { WorkshopStatus } from '@/types'
import '@/pages/Admin.css'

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
  const { client, participantId } = props
  const [openModule, setOpenModule] = useState<number | null>(null)

  // Los módulos se cargan con el cliente del participante: RLS solo devuelve
  // los desbloqueados (order_index <= unlocked_order).
  const { modules } = useModules(client)

  // El canal informa el order actual del módulo abierto para la Presence,
  // y actualiza unlockedOrder/status en vivo al recibir el broadcast.
  const { unlockedOrder, status } = useParticipantWorkshopChannel({
    ...props,
    currentModule: openModule,
  })

  if (status === 'finished') {
    return (
      <p className="auth-error" style={{ marginTop: '1rem' }}>
        El facilitador finalizó el workshop. ¡Gracias por participar!
      </p>
    )
  }

  if (unlockedOrder === 0) {
    return (
      <div>
        <p>¡Hola, {props.name}!</p>
        <p style={{ color: '#666' }}>
          ⏳ Esperando a que el facilitador desbloquee el primer módulo…
        </p>
      </div>
    )
  }

  // Solo los módulos desbloqueados (defensa en profundidad: RLS ya filtra,
  // pero además recortamos por unlockedOrder que llega por broadcast en vivo).
  const available = modules.filter((m) => m.order_index <= unlockedOrder)
  const current = available.find((m) => m.order_index === openModule) ?? null

  if (current) {
    return (
      <div>
        <button className="admin-btn secondary" onClick={() => setOpenModule(null)} style={{ marginBottom: '1rem' }}>
          ← Volver a módulos
        </button>
        <ModuleView client={client} participantId={participantId} module={current} />
      </div>
    )
  }

  return (
    <div>
      <p>¡Hola, {props.name}! Elegí un módulo:</p>
      {available.map((m) => (
        <div
          key={m.id}
          className="workshop-item"
          onClick={() => setOpenModule(m.order_index)}
          style={{ cursor: 'pointer' }}
        >
          <span>
            <strong>{m.order_index}.</strong> {m.title}
          </span>
          <span>→</span>
        </div>
      ))}
    </div>
  )
}
