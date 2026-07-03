import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Fail fast: si faltan las variables, es mejor romper en el arranque
// con un mensaje claro que arrastrar un cliente a medio configurar.
if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Faltan variables de entorno de Supabase. ' +
      'Copiá .env.example a .env y completá VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY.',
  )
}

/**
 * Cliente base (rol anon, sin identidad de participante).
 * Se usa para:
 *   - la RPC de login del participante (redeem_access_code)
 *   - Supabase Auth del admin (email/password)
 */
export const supabase = createClient(supabaseUrl, supabaseKey)

/**
 * Crea un cliente Supabase que envía el header `x-participant-id` en cada
 * request. RLS lo lee (vía current_participant_id()) para filtrar los datos
 * del participante. Sin este header, las políticas de participante devuelven
 * cero filas — por eso el cliente se construye recién cuando hay sesión.
 */
export function createParticipantClient(participantId: string): SupabaseClient {
  return createClient(supabaseUrl, supabaseKey, {
    global: {
      headers: { 'x-participant-id': participantId },
    },
    // El participante no usa Supabase Auth: no persistimos ni refrescamos sesión.
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
