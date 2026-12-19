import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'

import { brand } from '../config/brand'
import { AccountPage } from '../features/account/AccountPage'
import { ClientAppointments } from '../features/account/ClientAppointments'
import { AdminWorkspace } from '../features/admin/AdminWorkspace'
import { AuthPage } from '../features/auth/AuthPage'
import { rolePaths } from '../features/auth/auth-api'
import { useAuth } from '../features/auth/session'
import { BookingPage } from '../features/booking/BookingPage'
import { HomePage } from '../features/catalog/HomePage'
import { BarberWorkspace } from '../features/staff/BarberWorkspace'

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
  const { profile, logout } = useAuth()
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = `${pageTitles[pathname] ?? 'Сторінку не знайдено'} · ${brand.displayName}`
    document.querySelector('meta[name="application-name"]')?.setAttribute('content', brand.displayName)
  }, [pathname])

  return (
    <>
      <header className="site-header">
        <div className="content-width site-nav">
          <Link className="wordmark" to="/" aria-label={`${brand.displayName} — головна`}>
            {brand.displayName}<span aria-hidden="true" />
          </Link>
          {pathname === '/' && <nav className="section-nav" aria-label="Розділи головної сторінки">
            <a href="#services">Послуги</a><a href="#barbers">Майстри</a>
            <a href="#gallery">Галерея</a><a href="#reviews">Відгуки</a><a href="#contacts">Контакти</a>
          </nav>}
          <nav className="flex items-center gap-4 sm:gap-7" aria-label="Головна навігація">
            {profile ? (
              <>
                <Link className="nav-link" to={rolePaths[profile.role]}>Кабінет</Link>
                <button className="nav-link" type="button" onClick={logout}>Вийти</button>
              </>
            ) : <Link className="nav-link" to="/login">Увійти</Link>}
            {pathname === '/' && <Link className="primary-button hidden sm:inline-flex" to="/booking">Записатися</Link>}
          </nav>
        </div>
      </header>
      <main>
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
