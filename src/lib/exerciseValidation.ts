// Validación client-side de quiz y calculo (Nivel B: la respuesta esperada
// viaja al browser; ver nota de hardening en el diseño). Funciones puras.

import type {
  CalculoAnswer,
  CalculoContent,
  QuizAnswer,
  QuizContent,
} from '@/types'

/** Compara la selección del quiz contra el set correcto (orden-independiente). */
export function validateQuiz(
  answer: QuizAnswer,
  content: QuizContent,
): boolean {
  const correct = [...answer.correct].sort()
  const selected = [...content.selected].sort()
  return (
    correct.length === selected.length &&
    correct.every((id, i) => id === selected[i])
  )
}

/** Normaliza texto para comparación laxa (trim + lower + colapsa espacios). */
function normalizeText(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * Valida cálculo. Si expected.value es número, compara por tolerancia
 * (default 0). Si es texto, compara normalizado.
 */
export function validateCalculo(
  answer: CalculoAnswer,
  content: CalculoContent,
): boolean {
  if (typeof answer.value === 'number') {
    const got = Number(content.value)
    if (Number.isNaN(got)) return false
    const tol = answer.tolerance ?? 0
    return Math.abs(got - answer.value) <= tol
  }
  return normalizeText(String(answer.value)) === normalizeText(content.value)
}
