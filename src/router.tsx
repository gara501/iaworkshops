import { AnimatePresence } from 'motion/react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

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
        <Route path="/workshop" element={<Workshop />} />

        {/* Admin */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </AnimatePresence>
  )
}
