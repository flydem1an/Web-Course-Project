import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { Link, Route, Routes, useLocation } from 'react-router'

import { brand } from '../config/brand'
import { AccountPage } from '../features/account/AccountPage'
import { ClientAppointments } from '../features/account/ClientAppointments'
import { AdminWorkspace } from '../features/admin/AdminWorkspace'
import { AuthPage } from '../features/auth/AuthPage'
import { rolePaths } from '../features/auth/auth-api'
import { useAuth } from '../features/auth/session'
import { BookingPage } from '../features/booking/BookingPage'
import { HomeFooter, HomePage, SectionLinks } from '../features/catalog/HomePage'
import { BarberWorkspace } from '../features/staff/BarberWorkspace'
import { BrandLink } from '../shared/ui/Brand'

const pageTitles: Record<string, string> = {
  '/': 'Барбершоп',
  '/login': 'Вхід',
  '/register': 'Реєстрація',
  '/account': 'Особистий кабінет',
  '/booking': 'Бронювання',
  '/barber': 'Кабінет барбера',
  '/admin': 'Кабінет адміністратора',
}

export function App() {
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = `${pageTitles[pathname] ?? 'Сторінку не знайдено'} · ${brand.displayName}`
    document.querySelector('meta[name="application-name"]')?.setAttribute('content', brand.displayName)
  }, [pathname])

  return (
    <>
      <a className="skip-link" href="#main-content">До основного вмісту</a>
      <SiteHeader key={pathname} home={pathname === '/'} />
      <main id="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/account" element={<AccountPage role="client"><ClientAppointments /></AccountPage>} />
          <Route path="/barber" element={<AccountPage role="barber"><BarberWorkspace /></AccountPage>} />
          <Route path="/admin" element={<AccountPage role="admin"><AdminWorkspace /></AccountPage>} />
          <Route path="*" element={<div className="content-width home-intro">
            <h1>Сторінку не знайдено</h1>
            <Link className="text-link" to="/">На головну</Link>
          </div>} />
        </Routes>
      </main>
      {pathname === '/' && <HomeFooter />}
    </>
  )
}

function SiteHeader({ home }: { home: boolean }) {
  const { profile, logout } = useAuth()
  const [expanded, setExpanded] = useState(false)
  const closeMenu = () => setExpanded(false)

  return <header id={home ? 'site-top' : undefined} tabIndex={home ? -1 : undefined} className={`site-header${home ? ' home-header' : ''}`} onKeyDown={(event) => {
    const toggle = event.currentTarget.querySelector<HTMLButtonElement>('.section-toggle')
    if (event.key === 'Escape' && expanded && toggle?.offsetWidth) {
      closeMenu()
      toggle.focus()
    }
  }}>
    <div className="content-width site-nav">
      <BrandLink onClick={closeMenu} />
      {home && <>
        <button type="button" className="icon-button section-toggle" aria-expanded={expanded}
          aria-controls="site-sections" aria-label={expanded ? 'Закрити меню' : 'Відкрити меню'}
          onClick={() => setExpanded(!expanded)}>{expanded ? <X className="ui-icon" aria-hidden="true" /> : <Menu className="ui-icon" aria-hidden="true" />}</button>
        <nav id="site-sections" className="section-nav" data-open={expanded} aria-label="Розділи головної">
          <SectionLinks onSelect={closeMenu} />
          <Link className="section-booking" to="/booking" onClick={closeMenu}>Записатися <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>
        </nav>
      </>}
      <nav className="site-actions" aria-label="Керування акаунтом">
        {profile ? <>
          <Link className="nav-link" to={rolePaths[profile.role]}>Кабінет</Link>
          <button className="nav-link" type="button" onClick={logout}>Вийти</button>
        </> : <Link className="nav-link" to="/login">Увійти</Link>}
        {home && <Link className="header-booking" to="/booking">Записатися <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>}
      </nav>
    </div>
  </header>
}
