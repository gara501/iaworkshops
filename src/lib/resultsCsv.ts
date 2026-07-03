import type { ParticipantSummary } from '@/types'

const HEADER = [
  'nombre',
  'modulos_completados',
  'total_modulos',
  'aciertos',
  'respondidos_autocorregibles',
  'autoria_promedio_ia',
  'autoria_evaluadas',
]

/** Escapa un campo según RFC 4180: comillas si contiene , " o salto de línea. */
function escapeField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return '"' + value.replace(/"/g, '""') + '"'
  }
  return value
}

/** Serializa el resumen agregado a CSV (una fila por participante), con BOM UTF-8. */
export function toCsv(summaries: ParticipantSummary[]): string {
  const rows = summaries.map((s) =>
    [
      s.participant.name,
      String(s.modulesCompleted),
      String(s.totalModules),
      String(s.autoScore.correct),
      String(s.autoScore.answered),
      s.ai.avgPuntaje === null ? '' : String(s.ai.avgPuntaje),
      String(s.ai.count),
    ]
      .map(escapeField)
      .join(','),
  )
  return '﻿' + [HEADER.join(','), ...rows].join('\n') + '\n'
}

/** Dispara la descarga del CSV en el browser vía Blob. */
export function downloadCsv(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
