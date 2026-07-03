import { useNavigate } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { supabase } from '@/lib/supabaseClient'
import { useAdminSession } from '@/hooks/useAdminSession'

/** Panel del facilitador. El control de módulos es de la fase siguiente. */
export function Admin() {
  const navigate = useNavigate()
  const { session } = useAdminSession()

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/admin/login', { replace: true })
  }

  return (
    <PageTransition>
      <main style={{ padding: '2rem', maxWidth: 720, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1>Panel facilitador</h1>
          <button onClick={handleLogout} style={{ cursor: 'pointer' }}>
            Cerrar sesión
          </button>
        </header>
        <p>Sesión iniciada como {session?.user.email}.</p>
        <p>El control de módulos del workshop aparecerá acá. (Fase siguiente)</p>
      </main>
    </PageTransition>
  )
}
