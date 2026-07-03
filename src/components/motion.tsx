import { motion, useReducedMotion, type Variants } from 'motion/react'
import type { ReactNode } from 'react'

/**
 * Helpers de animación reutilizables (Motion), todos sutiles y todos con
 * respeto por prefers-reduced-motion: si el usuario pide menos movimiento,
 * las animaciones se colapsan a un simple cambio de opacidad instantáneo.
 */

/** Aparición de feedback (quiz correcto/incorrecto, feedback de IA). */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

/** Lista con entrada escalonada suave (módulos, ejercicios). */
export const listContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
}
export const listItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } },
}

/** Pulso corto de acierto: un "check" que aparece con escala. */
export function CheckPulse({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.span
      initial={reduce ? { opacity: 0 } : { scale: 0.4, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 18 }}
      style={{ display: 'inline-block' }}
    >
      {children}
    </motion.span>
  )
}

export { motion }
