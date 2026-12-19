import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'

import { brand } from '../config/brand'
import { AccountPage } from '../features/account/AccountPage'
import { AuthPage } from '../features/auth/AuthPage'
import { rolePaths } from '../features/auth/auth-api'
import { useAuth } from '../features/auth/session'

const pageTitles: Record<string, string> = {
  '/': 'Барбершоп',
  '/login': 'Вхід',
  '/register': 'Реєстрація',
  '/account': 'Особистий кабінет',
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
        <div className="content-width flex min-h-18 items-center justify-between gap-4">
          <Link className="wordmark" to="/" aria-label={`${brand.displayName} — головна`}>
            {brand.displayName}<span aria-hidden="true" />
          </Link>
          <nav className="flex items-center gap-4 sm:gap-7" aria-label="Головна навігація">
            {profile ? (
              <>
                <Link className="nav-link" to={rolePaths[profile.role]}>Кабінет</Link>
                <button className="nav-link" type="button" onClick={logout}>Вийти</button>
              </>
            ) : <Link className="nav-link" to="/login">Увійти</Link>}
          </nav>
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/account" element={<AccountPage role="client" />} />
          <Route path="/barber" element={<AccountPage role="barber" />} />
          <Route path="/admin" element={<AccountPage role="admin" />} />
          <Route path="*" element={<div className="content-width home-intro">
            <h1>Сторінку не знайдено</h1>
            <Link className="text-link" to="/">На головну</Link>
          </div>} />
        </Routes>
      </main>
    </>
  )
}

function HomePage() {
  const { profile } = useAuth()
  return (
    <div className="content-width home-intro">
      <h1>Барбершоп {brand.displayName}</h1>
      <Link className="primary-button" to={profile ? rolePaths[profile.role] : '/login'}>
        {profile ? 'Відкрити кабінет' : 'Увійти до кабінету'}
      </Link>
    </div>
  )
}
