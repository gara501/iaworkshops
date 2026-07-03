import { describe, it, expect } from 'vitest'

import { toCsv } from '@/lib/resultsCsv'
import type { ParticipantSummary } from '@/types'

function summary(over: Partial<ParticipantSummary>): ParticipantSummary {
  return {
    participant: { id: 'p1', name: 'Ana' },
    modulesCompleted: 2,
    totalModules: 3,
    autoScore: { correct: 4, answered: 5 },
    ai: { avgPuntaje: 88, count: 2 },
    detail: [],
    ...over,
  }
}

describe('toCsv', () => {
  it('incluye header con BOM y una fila por participante', () => {
    const csv = toCsv([summary({})])
    expect(csv.startsWith('﻿')).toBe(true)
    const lines = csv.replace('﻿', '').trim().split('\n')
    expect(lines[0]).toBe(
      'nombre,modulos_completados,total_modulos,aciertos,respondidos_autocorregibles,autoria_promedio_ia,autoria_evaluadas',
    )
    expect(lines[1]).toBe('Ana,2,3,4,5,88,2')
  })

  it('escapa nombres con coma según RFC 4180', () => {
    const csv = toCsv([summary({ participant: { id: 'p2', name: 'Doe, John' } })])
    const row = csv.replace('﻿', '').trim().split('\n')[1]
    expect(row.startsWith('"Doe, John",')).toBe(true)
  })

  it('promedio IA null se exporta vacío', () => {
    const csv = toCsv([summary({ ai: { avgPuntaje: null, count: 0 } })])
    const row = csv.replace('﻿', '').trim().split('\n')[1]
    expect(row).toBe('Ana,2,3,4,5,,0')
  })
})
