import type {
  AiFeedback,
  AiSummary,
  AutoScore,
  Exercise,
  Module,
  ParticipantSummary,
  Response,
  ResponseDetail,
} from '@/types'

/** Parsea el JSON string de ai_feedback; null si falta o es inválido. */
export function parseAiFeedback(raw: string | null): AiFeedback | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (typeof parsed?.puntaje !== 'number') return null
    // Normaliza los arrays: los consumidores (ParticipantDetail) hacen .length
    // sobre ellos, así que garantizamos el shape aunque el JSON venga incompleto.
    return {
      puntaje: parsed.puntaje,
      fortalezas: Array.isArray(parsed.fortalezas) ? parsed.fortalezas : [],
      sugerencias_de_mejora: Array.isArray(parsed.sugerencias_de_mejora)
        ? parsed.sugerencias_de_mejora
        : [],
    }
  } catch {
    return null
  }
}

interface ComputeInput {
  modules: Module[]
  exercises: Exercise[]
  participants: { id: string; name: string }[]
  responses: Response[]
}

/**
 * Cruza modules/exercises/participants/responses en memoria (índices Map, O(1))
 * y produce el resumen por participante. Cero N+1: se llama una vez sobre datos
 * ya traídos en paralelo.
 */
export function computeSummaries({
  modules,
  exercises,
  participants,
  responses,
}: ComputeInput): ParticipantSummary[] {
  // Índices derivados (una sola vez).
  const exercisesById = new Map<string, Exercise>()
  const exercisesByModule = new Map<string, Exercise[]>()
  for (const ex of exercises) {
    exercisesById.set(ex.id, ex)
    const list = exercisesByModule.get(ex.module_id) ?? []
    list.push(ex)
    exercisesByModule.set(ex.module_id, list)
  }

  const moduleOrderByExercise = new Map<string, number>()
  const orderByModuleId = new Map(modules.map((m) => [m.id, m.order_index]))
  for (const ex of exercises) {
    moduleOrderByExercise.set(ex.id, orderByModuleId.get(ex.module_id) ?? 0)
  }

  const responsesByParticipant = new Map<string, Response[]>()
  for (const r of responses) {
    const list = responsesByParticipant.get(r.participant_id) ?? []
    list.push(r)
    responsesByParticipant.set(r.participant_id, list)
  }

  // Módulos que cuentan para el denominador: los que tienen ≥1 ejercicio.
  const modulesWithExercises = modules.filter(
    (m) => (exercisesByModule.get(m.id) ?? []).length > 0,
  )

  return participants.map((participant) => {
    const own = responsesByParticipant.get(participant.id) ?? []
    const completedExerciseIds = new Set(
      own.filter((r) => r.completed_at != null).map((r) => r.exercise_id),
    )

    // Módulos completados: todos los ejercicios del módulo están completados.
    let modulesCompleted = 0
    for (const m of modulesWithExercises) {
      const exs = exercisesByModule.get(m.id) ?? []
      if (exs.every((ex) => completedExerciseIds.has(ex.id))) modulesCompleted++
    }

    // Aciertos: solo quiz/calculo respondidos.
    let correct = 0
    let answered = 0
    for (const r of own) {
      const ex = exercisesById.get(r.exercise_id)
      if (!ex || (ex.type !== 'quiz' && ex.type !== 'calculo')) continue
      if (r.is_correct === null || r.is_correct === undefined) continue
      answered++
      if (r.is_correct === true) correct++
    }
    const autoScore: AutoScore = { correct, answered }

    // Feedback IA: promedio de puntaje sobre responses parseables.
    const puntajes: number[] = []
    for (const r of own) {
      const fb = parseAiFeedback(r.ai_feedback)
      if (fb) puntajes.push(fb.puntaje)
    }
    const ai: AiSummary = {
      count: puntajes.length,
      avgPuntaje:
        puntajes.length > 0
          ? Math.round(puntajes.reduce((a, b) => a + b, 0) / puntajes.length)
          : null,
    }

    // Detalle: cada response resuelta contra su ejercicio + orden de módulo.
    const detail: ResponseDetail[] = own
      .map((response) => {
        const exercise = exercisesById.get(response.exercise_id)
        if (!exercise) return null
        return {
          exercise,
          response,
          moduleOrder: moduleOrderByExercise.get(exercise.id) ?? 0,
        }
      })
      .filter((d): d is ResponseDetail => d !== null)
      .sort(
        (a, b) =>
          a.moduleOrder - b.moduleOrder ||
          a.exercise.order_index - b.exercise.order_index,
      )

    return {
      participant,
      modulesCompleted,
      totalModules: modulesWithExercises.length,
      autoScore,
      ai,
      detail,
    }
  })
}
