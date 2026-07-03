import { useState } from 'react'

import { downloadCsv, toCsv } from '@/lib/resultsCsv'
import type { ParticipantSummary } from '@/types'
import { ParticipantDetail } from '@/components/admin/ParticipantDetail'

interface Props {
  summaries: ParticipantSummary[]
  workshopTitle: string
}

/** Convierte un título a slug apto para nombre de archivo. */
function slugify(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita marcas diacríticas combinantes
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'workshop'
}

/** Resumen por participante + export CSV + apertura del detalle. */
export function ResultsTable({ summaries, workshopTitle }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = summaries.find((s) => s.participant.id === selectedId) ?? null

  function handleExport() {
    downloadCsv(toCsv(summaries), `resultados-${slugify(workshopTitle)}.csv`)
  }

  return (
    <>
      <section className="admin-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Resultados por participante</h2>
          <button
            className="admin-btn"
            onClick={handleExport}
            disabled={summaries.length === 0}
          >
            Exportar CSV
          </button>
        </div>

        {summaries.length === 0 ? (
          <p style={{ color: '#888', margin: 0 }}>
            Todavía no hay participantes con resultados en este workshop.
          </p>
        ) : (
          <table className="progress-table">
            <thead>
              <tr>
                <th>Participante</th>
                <th style={{ width: 130 }}>Módulos</th>
                <th style={{ width: 110 }}>Aciertos</th>
                <th style={{ width: 120 }}>Promedio IA</th>
                <th style={{ width: 110 }} />
              </tr>
            </thead>
            <tbody>
              {summaries.map((s) => (
                <tr key={s.participant.id}>
                  <td>{s.participant.name}</td>
                  <td>
                    {s.modulesCompleted}/{s.totalModules}
                  </td>
                  <td>
                    {s.autoScore.correct}/{s.autoScore.answered}
                  </td>
                  <td>{s.ai.avgPuntaje === null ? '—' : `${s.ai.avgPuntaje} (${s.ai.count})`}</td>
                  <td>
                    <button
                      className="admin-btn secondary"
                      onClick={() => setSelectedId(s.participant.id)}
                    >
                      Ver detalle
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {selected && (
        <ParticipantDetail summary={selected} onClose={() => setSelectedId(null)} />
      )}
    </>
  )
}
