import { AnimatePresence } from 'motion/react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { RequireAdmin } from '@/components/RequireAdmin'
import { RequireParticipant } from '@/components/RequireParticipant'
import { Admin } from '@/pages/Admin'
import { AdminLogin } from '@/pages/AdminLogin'
import { Login } from '@/pages/Login'
import { Workshop } from '@/pages/Workshop'

/**
 * Define las rutas de la app y orquesta las transiciones de página.
 *
 * `useLocation()` da la ubicación actual; se la pasamos tanto a <Routes>
 * (para que resuelva contra esa location) como al `key` de <AnimatePresence>
 * (para que detecte el cambio de ruta y dispare enter/exit).
 */
export function AppRoutes() {
  const location = useLocation()

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        {/* Redirección raíz → acceso participante */}
        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* Participante */}
        <Route path="/login" element={<Login />} />
        <Route
          path="/workshop"
          element={
            <RequireParticipant>
              <Workshop />
            </RequireParticipant>
          }
        />

        {/* Admin */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <Admin />
            </RequireAdmin>
          }
        />

        {/* Catch-all: cualquier ruta desconocida vuelve al acceso participante.
            Evita la "pantalla en blanco" cuando se escribe mal una URL. */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AnimatePresence>
  )
}
