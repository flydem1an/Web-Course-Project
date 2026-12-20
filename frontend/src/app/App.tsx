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
import { HomePage, homeSections } from '../features/catalog/HomePage'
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
    </>
  )
}

function SiteHeader({ home }: { home: boolean }) {
  const { profile, logout } = useAuth()
  const [expanded, setExpanded] = useState(false)
  const closeMenu = () => setExpanded(false)

  return <header className="site-header" onKeyDown={(event) => {
    if (event.key === 'Escape' && expanded) {
      closeMenu()
      event.currentTarget.querySelector<HTMLButtonElement>('.mobile-menu-toggle')?.focus()
    }
  }}>
    <div className="content-width site-nav">
      <BrandLink onClick={closeMenu} />
      {home && <nav className="section-nav" aria-label="Розділи головної">
        {homeSections.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
      </nav>}
      <nav className="site-actions" aria-label="Керування акаунтом">
        {profile ? <>
          <Link className="nav-link" to={rolePaths[profile.role]}>Кабінет</Link>
          <button className="nav-link" type="button" onClick={logout}>Вийти</button>
        </> : <Link className="nav-link" to="/login">Увійти</Link>}
        {home && <Link className="secondary-button header-booking" to="/booking">Записатися <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>}
        {home && <button type="button" className="icon-button mobile-menu-toggle" aria-expanded={expanded}
          aria-controls="mobile-sections" aria-label={expanded ? 'Закрити меню' : 'Відкрити меню'}
          onClick={() => setExpanded(!expanded)}>{expanded ? <X className="ui-icon" /> : <Menu className="ui-icon" />}</button>}
      </nav>
    </div>
    {home && <nav id="mobile-sections" className="mobile-sections" hidden={!expanded} aria-label="Розділи сайту">
      {homeSections.map(([id, label]) => <a key={id} href={`#${id}`} onClick={closeMenu}>{label}</a>)}
      <Link className="primary-button" onClick={closeMenu} to="/booking">Записатися <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>
    </nav>}
  </header>
}
