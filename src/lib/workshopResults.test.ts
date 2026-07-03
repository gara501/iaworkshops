import { describe, it, expect } from 'vitest'

import { computeSummaries, parseAiFeedback } from '@/lib/workshopResults'
import type { Exercise, Module, Response } from '@/types'

// ── Fixtures ─────────────────────────────────────────────────────────────
const modules: Module[] = [
  { id: 'm1', order_index: 1, title: 'Mod 1', description: null, primary_exercise_type: 'quiz' },
  { id: 'm2', order_index: 2, title: 'Mod 2', description: null, primary_exercise_type: 'autoria_archivo' },
]

// Módulo 1: dos ejercicios auto-corregibles. Módulo 2: uno de autoría.
const exercises: Exercise[] = [
  { id: 'e1', module_id: 'm1', order_index: 1, type: 'quiz', title: 'Q1', prompt: '', config: { options: [], multiple: false }, expected_answer: null, created_at: '' },
  { id: 'e2', module_id: 'm1', order_index: 2, type: 'calculo', title: 'C1', prompt: '', config: { input_type: 'number' }, expected_answer: null, created_at: '' },
  { id: 'e3', module_id: 'm2', order_index: 1, type: 'autoria_archivo', title: 'A1', prompt: '', config: {}, expected_answer: null, created_at: '' },
]

const participants = [{ id: 'p1', name: 'Ana' }]

function resp(over: Partial<Response>): Response {
  return {
    id: 'r' + Math.random(),
    participant_id: 'p1',
    exercise_id: 'e1',
    content: null,
    is_correct: null,
    ai_feedback: null,
    completed_at: '2026-07-03T00:00:00Z',
    created_at: '',
    ...over,
  }
}

describe('parseAiFeedback', () => {
  it('parsea un JSON válido', () => {
    const raw = JSON.stringify({ puntaje: 80, fortalezas: ['a'], sugerencias_de_mejora: ['b'] })
    expect(parseAiFeedback(raw)).toEqual({ puntaje: 80, fortalezas: ['a'], sugerencias_de_mejora: ['b'] })
  })
  it('devuelve null ante basura o null', () => {
    expect(parseAiFeedback('no-json')).toBeNull()
    expect(parseAiFeedback(null)).toBeNull()
  })
  it('normaliza a [] los arrays faltantes o mal tipados (evita crash en .length)', () => {
    const raw = JSON.stringify({ puntaje: 75 }) // sin fortalezas ni sugerencias
    expect(parseAiFeedback(raw)).toEqual({
      puntaje: 75,
      fortalezas: [],
      sugerencias_de_mejora: [],
    })
  })
})

describe('computeSummaries', () => {
  it('cuenta módulos completados, aciertos y promedio IA', () => {
    const responses: Response[] = [
      resp({ exercise_id: 'e1', is_correct: true }),
      resp({ exercise_id: 'e2', is_correct: false }),
      resp({ exercise_id: 'e3', ai_feedback: JSON.stringify({ puntaje: 90, fortalezas: [], sugerencias_de_mejora: [] }) }),
    ]
    const [s] = computeSummaries({ modules, exercises, participants, responses })

    expect(s.participant.name).toBe('Ana')
    expect(s.totalModules).toBe(2)
    expect(s.modulesCompleted).toBe(2) // ambos módulos con todos sus ejercicios completos
    expect(s.autoScore).toEqual({ correct: 1, answered: 2 })
    expect(s.ai).toEqual({ avgPuntaje: 90, count: 1 })
    expect(s.detail).toHaveLength(3)
  })

  it('un módulo con un ejercicio sin entregar no cuenta como completado', () => {
    const responses: Response[] = [
      resp({ exercise_id: 'e1', is_correct: true }), // e2 del módulo 1 falta
      resp({ exercise_id: 'e3', ai_feedback: JSON.stringify({ puntaje: 50, fortalezas: [], sugerencias_de_mejora: [] }) }),
    ]
    const [s] = computeSummaries({ modules, exercises, participants, responses })
    expect(s.modulesCompleted).toBe(1) // solo el módulo 2
    expect(s.autoScore).toEqual({ correct: 1, answered: 1 })
  })

  it('ignora ai_feedback no parseable en el promedio', () => {
    const responses: Response[] = [resp({ exercise_id: 'e3', ai_feedback: 'roto' })]
    const [s] = computeSummaries({ modules, exercises, participants, responses })
    expect(s.ai).toEqual({ avgPuntaje: null, count: 0 })
  })

  it('participante sin responses: todo en cero', () => {
    const [s] = computeSummaries({ modules, exercises, participants, responses: [] })
    expect(s.modulesCompleted).toBe(0)
    expect(s.autoScore).toEqual({ correct: 0, answered: 0 })
    expect(s.ai).toEqual({ avgPuntaje: null, count: 0 })
    expect(s.detail).toEqual([])
  })
})
