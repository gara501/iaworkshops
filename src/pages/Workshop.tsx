import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { ModuleView } from '@/components/ModuleView'
import { PageTransition } from '@/components/PageTransition'
import { motion, listContainer, listItem } from '@/components/motion'
import { useModules } from '@/hooks/useModules'
import { useParticipant } from '@/hooks/useParticipant'
import { useParticipantWorkshopChannel } from '@/hooks/useParticipantWorkshopChannel'
import type { WorkshopStatus } from '@/types'
import '@/pages/Workshop.css'

/** Total de módulos del currículum (para la barra de progreso del roadmap). */
const TOTAL_MODULES = 11

/**
 * Vista principal del participante.
 *
 * - Al entrar, valida contra el backend que el workshop exista y esté activo.
 * - Se suscribe al canal del workshop: recibe el broadcast de desbloqueo y
 *   actualiza en vivo cuántos módulos están disponibles, sin recargar.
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
      <main className="ws-shell">
        <header className="ws-header">
          <h1 className="ws-title">Workshop · Claude Code</h1>
          <button className="ws-ghost-btn" onClick={logout}>
            Salir
          </button>
        </header>

        {notice && <p className="ex-feedback bad">{notice}</p>}

        {checking && !notice ? (
          <p style={{ color: 'var(--ink-soft)' }}>Cargando…</p>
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

  // El participante ahora ve el roadmap completo (metadata de los 11 módulos);
  // el CONTENIDO sigue protegido por RLS (exercises no viajan si está bloqueado).
  const { modules } = useModules(client)

  const { unlockedOrder, status } = useParticipantWorkshopChannel({
    ...props,
    currentModule: openModule,
  })

  if (status === 'finished') {
    return (
      <div className="ws-waiting">
        <div className="ws-waiting-icon">🎉</div>
        <p>El facilitador finalizó el workshop. ¡Gracias por participar!</p>
      </div>
    )
  }

  const current =
    openModule != null && openModule <= unlockedOrder
      ? modules.find((m) => m.order_index === openModule) ?? null
      : null

  if (current) {
    return (
      <div>
        <button className="ws-back-btn" onClick={() => setOpenModule(null)}>
          ← Volver a módulos
        </button>
        <PageTransition key={current.id}>
          <ModuleView client={client} participantId={participantId} module={current} />
        </PageTransition>
      </div>
    )
  }

  const pct = Math.round((Math.min(unlockedOrder, TOTAL_MODULES) / TOTAL_MODULES) * 100)

  return (
    <div>
      <p className="ws-greeting">
        ¡Hola, <strong>{props.name}</strong>! Este es el recorrido del taller.
      </p>

      {/* Progreso del roadmap */}
      <div className="ws-progress">
        <div className="ws-progress-meta">
          <span>Módulos desbloqueados</span>
          <span>
            {Math.min(unlockedOrder, TOTAL_MODULES)} / {TOTAL_MODULES}
          </span>
        </div>
        <div className="ws-progress-track">
          <motion.div
            className="ws-progress-fill"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </div>

      {unlockedOrder === 0 && (
        <div className="ws-waiting">
          <div className="ws-waiting-icon">⏳</div>
          <p>Esperando a que el facilitador desbloquee el primer módulo…</p>
        </div>
      )}

      {/* Roadmap: todos los módulos, con estado desbloqueado/bloqueado */}
      <motion.ul
        className="ws-modules"
        variants={listContainer}
        initial="hidden"
        animate="show"
      >
        {modules.map((m) => {
          const unlocked = m.order_index <= unlockedOrder
          return (
            <motion.li key={m.id} variants={listItem}>
              <button
                type="button"
                className={`ws-module ${unlocked ? 'unlocked' : 'locked'}`}
                onClick={() => unlocked && setOpenModule(m.order_index)}
                disabled={!unlocked}
                aria-label={
                  unlocked ? `Abrir módulo ${m.order_index}: ${m.title}` : `Módulo ${m.order_index} bloqueado`
                }
              >
                <span className="ws-module-index">{String(m.order_index).padStart(2, '0')}</span>
                <span className="ws-module-body">
                  <span className="ws-module-name">{m.title}</span>
                  {m.description && <span className="ws-module-desc">{m.description}</span>}
                </span>
                <span className="ws-module-status" aria-hidden>
                  {unlocked ? '→' : '🔒'}
                </span>
              </button>
            </motion.li>
          )
        })}
      </motion.ul>
    </div>
  )
}
