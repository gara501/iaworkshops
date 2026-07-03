import { parseAiFeedback } from '@/lib/workshopResults'
import type { ParticipantSummary, ResponseDetail } from '@/types'

interface Props {
  summary: ParticipantSummary
  onClose: () => void
}

/** Renderiza el contenido crudo de una respuesta según su tipo de ejercicio. */
function renderContent(detail: ResponseDetail) {
  const { content } = detail.response
  if (!content) return <em style={{ color: '#888' }}>Sin respuesta</em>
  return (
    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: '0.85rem' }}>
      {JSON.stringify(content, null, 2)}
    </pre>
  )
}

/** Panel de detalle: todas las respuestas de un participante, ordenadas por módulo. */
export function ParticipantDetail({ summary, onClose }: Props) {
  return (
    <section className="admin-section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Detalle — {summary.participant.name}</h2>
        <button className="admin-btn secondary" onClick={onClose}>
          Cerrar
        </button>
      </div>

      {summary.detail.length === 0 ? (
        <p style={{ color: '#888' }}>Este participante no entregó respuestas.</p>
      ) : (
        summary.detail.map((d) => {
          const fb = parseAiFeedback(d.response.ai_feedback)
          return (
            <div
              key={d.response.id}
              style={{ borderTop: '1px solid #eee', padding: '0.75rem 0' }}
            >
              <strong>
                Módulo {d.moduleOrder} · {d.exercise.title ?? d.exercise.type}
              </strong>{' '}
              {d.response.is_correct === true && <span style={{ color: 'green' }}>✓</span>}
              {d.response.is_correct === false && <span style={{ color: 'crimson' }}>✗</span>}

              <div style={{ marginTop: '0.4rem' }}>{renderContent(d)}</div>

              {fb && (
                <div style={{ marginTop: '0.4rem', fontSize: '0.85rem' }}>
                  <div>IA — puntaje: {fb.puntaje}</div>
                  {fb.fortalezas.length > 0 && (
                    <div>Fortalezas: {fb.fortalezas.join('; ')}</div>
                  )}
                  {fb.sugerencias_de_mejora.length > 0 && (
                    <div>Sugerencias: {fb.sugerencias_de_mejora.join('; ')}</div>
                  )}
                </div>
              )}
              {!fb && d.response.ai_feedback && (
                <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', color: '#888' }}>
                  IA (crudo): {d.response.ai_feedback}
                </div>
              )}
            </div>
          )
        })
      )}
    </section>
  )
}
