import { Link } from 'react-router-dom'

import logoUrl from '@/assets/logo.svg'
import '@/components/AppHeader.css'

/**
 * Header global full-width, persistente en todas las rutas.
 *
 * Vive FUERA de <AnimatePresence> (montado en App.tsx), así no re-anima en
 * cada cambio de página: la marca queda fija mientras el contenido transiciona.
 *
 * El logo linkea a la raíz (→ /login). Debajo, una fina línea lima de marca
 * (--brand) ancla el color corporativo sin invadir la estética "warm paper".
 */
export function AppHeader() {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link to="/" className="app-header__brand" aria-label="Inicio">
          <img
            src={logoUrl}
            alt="IA Workshops"
            className="app-header__logo"
            width={140}
            height={28}
          />
        </Link>
      </div>
    </header>
  )
}
