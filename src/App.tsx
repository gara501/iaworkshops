import { BrowserRouter } from 'react-router-dom'

import { AppHeader } from '@/components/AppHeader'
import { ParticipantProvider } from '@/components/ParticipantProvider'
import { AppRoutes } from '@/router'

export function App() {
  return (
    <ParticipantProvider>
      <BrowserRouter>
        {/* El header vive fuera de <AppRoutes> (y de su AnimatePresence): es
            persistente y no re-anima al cambiar de ruta. El <main> envuelve el
            contenido que sí transiciona. */}
        <AppHeader />
        <main className="app-main">
          <AppRoutes />
        </main>
      </BrowserRouter>
    </ParticipantProvider>
  )
}
