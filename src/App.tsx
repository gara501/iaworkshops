import { BrowserRouter } from 'react-router-dom'

import { ParticipantProvider } from '@/components/ParticipantProvider'
import { AppRoutes } from '@/router'

export function App() {
  return (
    <ParticipantProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ParticipantProvider>
  )
}
