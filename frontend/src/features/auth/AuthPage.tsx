import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'

import { studioPhoto } from '../../config/brand'
import { errorMessage } from '../../shared/api/client'
import { register, rolePaths } from './auth-api'
import { useAuth } from './session'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const isRegistration = mode === 'register'
  const registeredEmail: string | undefined = location.state?.registeredEmail
  const bookingState = location.state?.returnTo === '/booking'
    ? { returnTo: '/booking', bookingDraft: location.state.bookingDraft } : undefined

  if (profile) return <Navigate replace to={profile.role === 'client' && bookingState ? '/booking' : rolePaths[profile.role]}
    state={bookingState} />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const credentials = {
      email: String(fields.get('email')).trim(),
      password: String(fields.get('password')),
    }
    setPending(true)
    setError('')

    try {
      if (isRegistration) {
        const newProfile = await register({
          ...credentials,
          full_name: String(fields.get('full_name')).trim(),
          phone: String(fields.get('phone')).trim() || null,
        })
        navigate('/login', { replace: true, state: { ...bookingState, registeredEmail: newProfile.email } })
      } else {
        const current = await login(credentials)
        navigate(current.role === 'client' && bookingState ? '/booking' : rolePaths[current.role],
          { replace: true, state: bookingState })
      }
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="content-width auth-layout">
      <div className="auth-visual" aria-hidden="true">
        <img {...studioPhoto} loading="lazy" alt="" />
      </div>
      <section className="auth-form panel appear" aria-label={isRegistration ? 'Форма реєстрації' : 'Форма входу'}>
        <header className="auth-intro"><h1 className="display-heading">{isRegistration ? 'Створіть обліковий запис' : 'Вхід до кабінету'}</h1>
          {bookingState && <p className="muted">Вибрані послуга й час збережені до підтвердження.</p>}
        </header>
        {registeredEmail && <p className="notice" role="status">Обліковий запис створено. Тепер увійдіть.</p>}
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        <form onSubmit={submit} aria-busy={pending}>
          <fieldset disabled={pending} className="field-stack">
            {isRegistration && (
              <label>
                Ім’я та прізвище
                <input name="full_name" autoComplete="name" required maxLength={120} />
              </label>
            )}
            <label>
              Електронна пошта
              <input name="email" type="email" autoComplete="username" required maxLength={254}
                defaultValue={registeredEmail} />
            </label>
            {isRegistration && (
              <label>
                Телефон <span className="muted">(необов’язково)</span>
                <input name="phone" type="tel" autoComplete="tel" maxLength={32} />
              </label>
            )}
            <div>
              <label htmlFor="password">Пароль</label>
              <div className="password-field">
                <input id="password" name="password" type={passwordVisible ? 'text' : 'password'} required maxLength={128}
                  autoComplete={isRegistration ? 'new-password' : 'current-password'}
                  minLength={isRegistration ? 12 : undefined}
                  aria-describedby={isRegistration ? 'password-hint' : undefined} />
                <button type="button" aria-label={passwordVisible ? 'Приховати пароль' : 'Показати пароль'}
                  onClick={() => setPasswordVisible(!passwordVisible)}>
                  {passwordVisible ? <EyeOff className="ui-icon" aria-hidden="true" /> : <Eye className="ui-icon" aria-hidden="true" />}
                </button>
              </div>
              {isRegistration && <p className="muted mt-2 text-sm" id="password-hint">Від 12 символів</p>}
            </div>
            <button className="primary-button" type="submit">
              {pending ? 'Зачекайте…' : isRegistration ? 'Зареєструватися' : 'Увійти'}
              <ArrowRight className="ui-icon" aria-hidden="true" />
            </button>
          </fieldset>
        </form>
        <p className="form-footer">
          {isRegistration ? 'Вже маєте обліковий запис?' : 'Ще не маєте облікового запису?'}{' '}
          <Link className="text-link" to={isRegistration ? '/login' : '/register'} state={bookingState}>
            {isRegistration ? 'Увійти' : 'Зареєструватися'}
          </Link>
        </p>
      </section>
    </div>
  )
}
