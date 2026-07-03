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

/** Nombre del evento de broadcast que sincroniza el desbloqueo de módulos. */
export const UNLOCK_EVENT = 'unlock_changed' as const

/** Payload del broadcast de desbloqueo. */
export interface UnlockChangedPayload {
  unlocked_order: number
  status: WorkshopStatus
}
