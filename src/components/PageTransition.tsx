import { motion } from 'motion/react'
import type { ReactNode } from 'react'

interface PageTransitionProps {
  children: ReactNode
}

/**
 * Envoltorio de transición de página (fade + slide vertical sutil).
 *
 * Funciona en conjunto con <AnimatePresence> en el router: al cambiar de
 * ruta, la página saliente corre `exit` y la entrante corre `initial -> animate`.
 * La `key` del AnimatePresence es la que dispara el ciclo (ver router.tsx).
 */
export function PageTransition({ children }: PageTransitionProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      style={{ height: '100%' }}
    >
      {children}
    </motion.div>
  )
}
