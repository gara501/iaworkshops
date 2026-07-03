import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { supabase } from '@/lib/supabaseClient'
import { useParticipant } from '@/hooks/useParticipant'
import type { RedeemError, RedeemResult } from '@/types'
import '@/components/AuthForm.css'

// Mensajes claros por cada estado de error que devuelve la RPC.
const ERROR_MESSAGES: Record<RedeemError, string> = {
  invalid_code: 'El código no es válido. Revíselo e intente de nuevo.',
  invalid_name: 'Ingrese su nombre para continuar.',
  not_started: 'El taller todavía no comenzó. Espere a que el facilitador lo active.',
  finished: 'Este taller ya finalizó.',
}

/** Vista de acceso del participante: nombre + código compartido del workshop. */
export function Login() {
  const navigate = useNavigate()
  const { login } = useParticipant()

  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    // La RPC valida el código, chequea el estado del workshop y crea la fila
    // del participante — todo del lado del servidor (SECURITY DEFINER).
    const { data, error: rpcError } = await supabase.rpc('redeem_access_code', {
      p_code: code,
      p_name: name,
    })

    setSubmitting(false)

    if (rpcError) {
      setError('No pudimos conectar con el servidor. Intente de nuevo.')
      return
    }

    const result = data as RedeemResult
    if (!result.ok) {
      setError(ERROR_MESSAGES[result.error])
      return
    }

    login({
      participantId: result.participant_id,
      workshopId: result.workshop_id,
      name: result.name,
    })
    navigate('/workshop', { replace: true })
  }

  return (
    <PageTransition>
      <div className="auth-shell">
        <form className="auth-card" onSubmit={handleSubmit}>
          <h1>Entrar al <mark>taller</mark></h1>
          <p className="subtitle">Ingrese su nombre y el código del taller.</p>

          {error && <p className="auth-error">{error}</p>}

          <div className="auth-field">
            <label htmlFor="name">Su nombre</label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="code">Código de acceso</label>
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoCapitalize="characters"
              required
            />
          </div>

          <button className="auth-button" type="submit" disabled={submitting}>
            {submitting ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </PageTransition>
  )
}
