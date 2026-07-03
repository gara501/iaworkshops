import type { ModuleProgress } from '@/hooks/useWorkshopProgress'

interface Props {
  rows: ModuleProgress[]
  /** Cantidad de participantes conectados, para dar contexto al conteo. */
  connectedCount: number
}

/**
 * Progreso agregado por módulo. Con los ejercicios aún sin cargar (fase 5),
 * muestra la estructura con ceros; al haber ejercicios y entregas, se llena
 * en tiempo real (empujado por Postgres Changes sobre responses).
 */
export function ProgressTable({ rows, connectedCount }: Props) {
  return (
    <section className="admin-section">
      <h2>Progreso por módulo</h2>

      <table className="progress-table">
        <thead>
          <tr>
            <th style={{ width: 40 }}>#</th>
            <th>Módulo</th>
            <th style={{ width: 90 }}>Ejercicios</th>
            <th style={{ width: 110 }}>Completados</th>
            <th style={{ width: 140 }}>Avance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ module, exerciseCount, completedResponses }) => {
            // Denominador estimado: ejercicios × participantes conectados.
            const target = exerciseCount * Math.max(connectedCount, 1)
            const pct = target > 0 ? Math.round((completedResponses / target) * 100) : 0
            return (
              <tr key={module.id}>
                <td>{module.order_index}</td>
                <td>{module.title}</td>
                <td>{exerciseCount}</td>
                <td>{completedResponses}</td>
                <td>
                  <div className="progress-bar">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {rows.every((r) => r.exerciseCount === 0) && (
        <p style={{ color: '#888', fontSize: '0.85rem', marginTop: '0.75rem' }}>
          Todavía no hay ejercicios cargados. La estructura de progreso está lista;
          se llenará cuando cargues los ejercicios (fase siguiente).
        </p>
      )}
    </section>
  )
}
