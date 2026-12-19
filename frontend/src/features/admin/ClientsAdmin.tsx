import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../shared/api/client'
import { useResource } from '../../shared/api/useResource'
import type { Page } from '../../shared/api/useResource'
import { Feedback, Pagination } from '../../shared/ui/Feedback'
import { useAction } from '../../shared/ui/useAction'
import type { Profile } from '../auth/auth-api'

export interface ClientProfile extends Profile { is_active: boolean }

export function ClientsAdmin({ token }: { token: string }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<number>()
  const params = new URLSearchParams({ page: String(page), search })
  if (status) params.set('is_active', status)
  const results = useResource<Page<ClientProfile>>(`/admin/clients?${params}`, token)
  const current = results.data?.items.find((item) => item.id === selected)

  return <div className="admin-split">
    <section className="panel grid content-start gap-3">
      <h2 className="text-2xl font-bold">Клієнти</h2>
      <label>Пошук за ім’ям або поштою<input type="search" maxLength={254} value={search} onChange={(event) => {
        setSearch(event.target.value); setPage(1); setSelected(undefined)
      }} /></label>
      <label>Статус<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); setSelected(undefined) }}>
        <option value="">Усі</option><option value="true">Активні</option><option value="false">Деактивовані</option>
      </select></label>
      <Feedback error={results.error} loading={results.loading} />
      {results.data?.items.length === 0 && <p className="muted">Клієнтів не знайдено.</p>}
      {results.data?.items.map((item) => <button type="button" className="record-choice" key={item.id}
        aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
        <strong>{item.full_name}</strong><span className="break-all">{item.email}</span>
      </button>)}
      <Pagination data={results.data} change={(value) => { setPage(value); setSelected(undefined) }} />
    </section>
    {current && <ClientForm key={current.id} token={token} client={current} saved={results.refresh} />}
  </div>
}

function ClientForm({ token, client, saved }: { token: string; client: ClientProfile; saved: () => void }) {
  const action = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void action.run(async () => {
      await api(`/admin/clients/${client.id}`, { token, method: 'PATCH', body: {
        full_name: form.get('full_name'), phone: String(form.get('phone')).trim() || null, is_active: form.has('active'),
      } })
      saved()
    }, 'Профіль клієнта збережено.')
  }
  return <form className="panel" onSubmit={submit}>
    <h2 className="panel-heading">Профіль клієнта</h2>
    <Feedback {...action} />
    <fieldset className="field-stack" disabled={action.pending}>
      <label>Ім’я та прізвище<input name="full_name" required maxLength={120} defaultValue={client.full_name} /></label>
      <label>Телефон<input name="phone" type="tel" maxLength={32} defaultValue={client.phone ?? ''} /></label>
      <label className="check-label"><input type="checkbox" name="active" defaultChecked={client.is_active} /> Активний акаунт</label>
      <button type="submit" className="primary-button">Зберегти профіль</button>
    </fieldset>
  </form>
}
