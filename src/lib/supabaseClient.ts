import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Fail fast: si faltan las variables, es mejor romper en el arranque
// con un mensaje claro que arrastrar un cliente a medio configurar.
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Faltan variables de entorno de Supabase. ' +
      'Copiá .env.example a .env.local y completá VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.',
  )
}

/**
 * Cliente único de Supabase para toda la app.
 * Aún no definimos schema ni tablas: esto es solo la conexión.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey)
