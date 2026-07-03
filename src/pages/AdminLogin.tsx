import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { supabase } from '@/lib/supabaseClient'
import { useAdminSession } from '@/hooks/useAdminSession'
import '@/components/AuthForm.css'

/** Acceso del facilitador vía Supabase Auth (email/password). */
export function AdminLogin() {
  const navigate = useNavigate()
  const { session } = useAdminSession()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Si ya hay sesión (o se acaba de crear), al panel.
  useEffect(() => {
    if (session) navigate('/admin', { replace: true })
  }, [session, navigate])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    setSubmitting(false)

    if (authError) {
      setError('Email o contraseña incorrectos.')
      return
    }
    // El redirect lo maneja el useEffect al detectar la sesión.
  }

  return (
    <PageTransition>
      <div className="auth-shell">
        <form className="auth-card" onSubmit={handleSubmit}>
          <h1>Acceso facilitador</h1>
          <p className="subtitle">Ingrese con su cuenta de administrador.</p>

          {error && <p className="auth-error">{error}</p>}

          <div className="auth-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          <button className="auth-button" type="submit" disabled={submitting}>
            {submitting ? 'Ingresando…' : 'Ingresar'}
          </button>

          <p className="auth-hint">
            La cuenta se crea desde el dashboard de Supabase (Authentication → Add user).
          </p>
        </form>
      </div>
    </PageTransition>
  )
}
