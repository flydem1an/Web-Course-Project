import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Navigate } from 'react-router'

import { errorMessage } from '../../shared/api/client'
import { roleLabels, rolePaths } from '../auth/auth-api'
import type { Profile, Role } from '../auth/auth-api'
import { useAuth } from '../auth/session'

const headings = {
  client: 'Особистий кабінет',
  barber: 'Кабінет барбера',
  admin: 'Кабінет адміністратора',
} as const

export function AccountPage({ role, children }: { role: Role; children?: ReactNode }) {
  const { profile } = useAuth()
  if (!profile) return <Navigate replace to="/login" />
  if (profile.role !== role) return <Navigate replace to={rolePaths[profile.role]} />

  return (
    <><div className={`content-width auth-layout${children ? ' has-workspace' : ''}`}>
      <div className="auth-intro">
        <h1>{headings[role]}</h1>
        <p>{profile.full_name}</p>
      </div>
      <section className="panel" aria-labelledby="profile-heading">
        <h2 id="profile-heading" className="panel-heading">Профіль</h2>
        <dl className="profile-details mb-6">
          <div><dt>Електронна пошта</dt><dd>{profile.email}</dd></div>
          <div><dt>Роль</dt><dd>{roleLabels[profile.role]}</dd></div>
        </dl>
        {role === 'client' && <ProfileForm key={profile.id} profile={profile} />}
      </section>
    </div>{children}</>
  )
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { saveProfile } = useAuth()
  const [name, setName] = useState(profile.full_name)
  const [phone, setPhone] = useState(profile.phone ?? '')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setStatus('')

    try {
      const saved = await saveProfile({ full_name: name.trim(), phone: phone.trim() || null })
      setName(saved.full_name)
      setPhone(saved.phone ?? '')
      setStatus('Профіль збережено.')
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} aria-busy={pending}>
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {status && <p className="notice" role="status">{status}</p>}
      <fieldset className="field-stack" disabled={pending}>
        <label>
          Ім’я та прізвище
          <input name="full_name" required maxLength={120} autoComplete="name"
            value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          Телефон <span className="muted">(необов’язково)</span>
          <input name="phone" type="tel" maxLength={32} autoComplete="tel"
            value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <button className="primary-button" type="submit">
          {pending ? 'Збереження…' : 'Зберегти профіль'}
        </button>
      </fieldset>
    </form>
  )
}
