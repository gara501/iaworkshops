import { TOTAL_MODULES } from '@/hooks/useWorkshopAdmin'
import type { UnlockChangedPayload, Workshop } from '@/types'

interface Props {
  workshop: Workshop
  onChange: (patch: Partial<Workshop>, broadcast: UnlockChangedPayload) => void
}

/**
 * Control de avance del workshop. Cada acción:
 *  1) persiste en la DB (vía onChange → updateWorkshop)
 *  2) emite un broadcast para que los participantes actualicen sin recargar.
 */
export function UnlockControls({ workshop, onChange }: Props) {
  const { unlocked_order, status } = workshop
  const atMax = unlocked_order >= TOTAL_MODULES

  function apply(nextOrder: number, nextStatus = status) {
    onChange(
      { unlocked_order: nextOrder, status: nextStatus },
      { unlocked_order: nextOrder, status: nextStatus },
    )
  }

  return (
    <section className="admin-section">
      <h2>Control de avance</h2>

      <p style={{ margin: '0 0 1rem' }}>
        Estado: <span className={`badge ${status}`}>{status}</span>
        {'  '}
        Módulos desbloqueados:{' '}
        <strong>
          {unlocked_order} / {TOTAL_MODULES}
        </strong>
      </p>

      <div className="admin-row">
        <button
          className="admin-btn"
          disabled={atMax || status !== 'active'}
          onClick={() => apply(unlocked_order + 1)}
        >
          Desbloquear siguiente →
        </button>

        <button
          className="admin-btn secondary"
          disabled={unlocked_order === 0}
          onClick={() => apply(0)}
        >
          Bloquear todo (modo espera)
        </button>

        {status === 'draft' && (
          <button className="admin-btn" onClick={() => apply(unlocked_order, 'active')}>
            Activar workshop
          </button>
        )}
        {status === 'active' && (
          <button
            className="admin-btn danger"
            onClick={() => apply(unlocked_order, 'finished')}
          >
            Finalizar workshop
          </button>
        )}
      </div>

      {status !== 'active' && (
        <p style={{ color: '#888', fontSize: '0.85rem', marginTop: '0.75rem' }}>
          {status === 'draft'
            ? 'Activá el workshop para que los participantes puedan entrar.'
            : 'El workshop está finalizado. Los participantes no pueden entrar.'}
        </p>
      )}
    </section>
  )
}
