// Tipos compartidos del dominio del workshop.

export type WorkshopStatus = 'draft' | 'active' | 'finished'

export type ExerciseType =
  | 'quiz'
  | 'calculo'
  | 'autoria_archivo'
  | 'guiado_local'

/** Sesión del participante que persiste en localStorage. */
export interface ParticipantSession {
  participantId: string
  workshopId: string
  name: string
}

/** Códigos de error que devuelve la RPC redeem_access_code. */
export type RedeemError =
  | 'invalid_code'
  | 'invalid_name'
  | 'not_started'
  | 'finished'

/** Forma discriminada del resultado de redeem_access_code. */
export type RedeemResult =
  | { ok: true; participant_id: string; workshop_id: string; name: string }
  | { ok: false; error: RedeemError }

/** Fila de la tabla workshops (los campos que usa el frontend). */
export interface Workshop {
  id: string
  title: string
  session_date: string | null
  status: WorkshopStatus
  unlocked_order: number
  access_code: string | null
  created_at: string
}

/** Fila de la tabla modules. */
export interface Module {
  id: string
  order_index: number
  title: string
  description: string | null
  primary_exercise_type: ExerciseType | null
}

/** Estado que cada participante publica vía Realtime Presence. */
export interface ParticipantPresence {
  participantId: string
  name: string
  /** order_index del módulo que está viendo, o null si está en el índice. */
  currentModule: number | null
}

// ─── Ejercicios ─────────────────────────────────────────────────────────────

/** Opción de un quiz. */
export interface QuizOption {
  id: string
  text: string
}

/** config por tipo: lo que ve el participante (sin secretos de corrección). */
export interface QuizConfig {
  options: QuizOption[]
  multiple: boolean
}
export interface CalculoConfig {
  input_type: 'number' | 'text'
  unit?: string
}
export interface AutoriaConfig {
  filename?: string
  template?: string
  min_length?: number
}
export interface GuiadoConfig {
  steps: string[]
}
export type ExerciseConfig =
  | QuizConfig
  | CalculoConfig
  | AutoriaConfig
  | GuiadoConfig

/** expected_answer por tipo: solo criterio de corrección (null si no aplica). */
export interface QuizAnswer {
  correct: string[]
}
export interface CalculoAnswer {
  value: number | string
  tolerance?: number
}
/**
 * Para autoría: el prompt de evaluación es configurable POR ejercicio (cada
 * módulo evalúa cosas distintas). Vive acá, en expected_answer, que es el
 * hogar semántico de "criterio de corrección". Si falta, la función usa un
 * prompt genérico por defecto.
 */
export interface AutoriaAnswer {
  eval_prompt?: string
}

/** content por tipo: lo que entrega el participante. */
export interface QuizContent {
  selected: string[]
}
export interface CalculoContent {
  value: string
}
export interface AutoriaContent {
  text: string
}
export interface GuiadoContent {
  checked: boolean[]
  notes: string
}

/** Fila de la tabla exercises. */
export interface Exercise {
  id: string
  module_id: string
  order_index: number
  type: ExerciseType
  title: string | null
  prompt: string
  config: ExerciseConfig
  expected_answer: QuizAnswer | CalculoAnswer | AutoriaAnswer | null
  created_at: string
}

/**
 * Feedback estructurado de la IA para ejercicios de autoría. Se serializa como
 * JSON string en responses.ai_feedback. La forma es proveedor-agnóstica: no
 * refleja el shape de Groq, sino lo que la UI necesita pintar.
 */
export interface AiFeedback {
  puntaje: number // 0-100
  fortalezas: string[]
  sugerencias_de_mejora: string[]
}

/** Fila de la tabla responses. */
export interface Response {
  id: string
  participant_id: string
  exercise_id: string
  content: QuizContent | CalculoContent | AutoriaContent | GuiadoContent | null
  is_correct: boolean | null
  ai_feedback: string | null
  completed_at: string | null
  created_at: string
}

/** Nombre del evento de broadcast que sincroniza el desbloqueo de módulos. */
export const UNLOCK_EVENT = 'unlock_changed' as const

/** Payload del broadcast de desbloqueo. */
export interface UnlockChangedPayload {
  unlocked_order: number
  status: WorkshopStatus
}

// ─── Resultados agregados (revisión post-workshop) ──────────────────────────

/** Aciertos en ejercicios auto-corregibles (quiz + calculo). */
export interface AutoScore {
  correct: number
  answered: number
}

/** Agregado de feedback de IA (ejercicios de autoría). */
export interface AiSummary {
  avgPuntaje: number | null
  count: number
}

/** Una respuesta ya resuelta contra su ejercicio y módulo (sin lookup extra). */
export interface ResponseDetail {
  exercise: Exercise
  moduleOrder: number
  response: Response
}

/** Fila del resumen por participante + payload para la vista de detalle. */
export interface ParticipantSummary {
  participant: { id: string; name: string }
  modulesCompleted: number
  totalModules: number
  autoScore: AutoScore
  ai: AiSummary
  detail: ResponseDetail[]
}
