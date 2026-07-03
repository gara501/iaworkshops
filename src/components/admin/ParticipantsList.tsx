import type { ParticipantPresence } from '@/types'

interface Props {
  connected: ParticipantPresence[]
}

/** Lista en vivo de participantes conectados (Realtime Presence). */
export function ParticipantsList({ connected }: Props) {
  return (
    <section className="admin-section">
      <h2>
        Conectados ahora <span className="code-pill">{connected.length}</span>
      </h2>

      {connected.length === 0 ? (
        <p style={{ color: '#888', margin: 0 }}>
          Nadie conectado todavía. Cuando los participantes entren con el código,
          aparecerán aquí en tiempo real.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {connected.map((p) => (
            <li key={p.participantId} style={{ padding: '0.35rem 0' }}>
              <span className="presence-dot" />
              {p.name}
              {p.currentModule != null && (
                <span style={{ color: '#888', marginLeft: 8, fontSize: '0.85rem' }}>
                  · módulo {p.currentModule}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
