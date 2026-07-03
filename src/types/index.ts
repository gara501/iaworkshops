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
