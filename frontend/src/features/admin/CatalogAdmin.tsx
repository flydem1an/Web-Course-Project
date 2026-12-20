import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../shared/api/client'
import { useResource } from '../../shared/api/useResource'
import type { Page } from '../../shared/api/useResource'
import { formatPrice } from '../../shared/format'
import { Feedback, Pagination } from '../../shared/ui/Feedback'
import { useAction } from '../../shared/ui/useAction'
import type { AdminBarber, AdminService } from '../catalog/types'

export function ServicesAdmin({ token }: { token: string }) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<number>()
  const list = useResource<Page<AdminService>>(`/admin/services?page=${page}`, token)
  const item = list.data?.items.find((service) => service.id === selected)

  return <div className="admin-split">
    <div className="panel grid content-start gap-4">
      <h2 className="workspace-title">Каталог послуг</h2>
      <Feedback error={list.error} loading={list.loading} />
      <button className="secondary-button" type="button" onClick={() => setSelected(undefined)}>Додати послугу</button>
      {list.data?.items.map((service) => <button key={service.id} type="button" className="record-choice"
        aria-pressed={selected === service.id} onClick={() => setSelected(service.id)}>
        <strong>{service.name}</strong><span>{formatPrice(service.price_minor)} · {service.is_active ? 'Активна' : 'Прихована'}</span>
      </button>)}
      <Pagination data={list.data} change={(value) => { setPage(value); setSelected(undefined) }} />
    </div>
    {(item || selected === undefined) && <ServiceForm key={item?.id ?? 'new'} token={token} service={item}
      saved={list.refresh} />}
  </div>
}

function ServiceForm({ token, service, saved }: { token: string; service?: AdminService; saved: () => void }) {
  const action = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    void action.run(async () => {
      await api<AdminService>(service ? `/admin/services/${service.id}` : '/admin/services', {
        token, method: service ? 'PATCH' : 'POST', body: {
          name: fields.get('name'), description: fields.get('description'),
          price_minor: Math.round(Number(fields.get('price')) * 100),
          duration_minutes: Number(fields.get('duration')), is_active: fields.has('active'),
        },
      })
      if (!service) form.reset()
      saved()
    }, 'Послугу збережено.')
  }

  return <form className="panel" onSubmit={submit}>
    <h2 className="panel-heading">{service ? 'Редагувати послугу' : 'Нова послуга'}</h2>
    <Feedback {...action} />
    <fieldset className="field-stack" disabled={action.pending}>
      <label>Назва<input name="name" required maxLength={120} defaultValue={service?.name} /></label>
      <label>Опис<textarea name="description" rows={3} maxLength={2000} defaultValue={service?.description} /></label>
      <div className="field-pair">
        <label>Ціна, грн<input name="price" type="number" min="0" step="0.01" required
          defaultValue={service ? service.price_minor / 100 : undefined} /></label>
        <label>Тривалість, хв<input name="duration" type="number" min="1" max="720" required
          defaultValue={service?.duration_minutes} /></label>
      </div>
      <label className="check-label"><input type="checkbox" name="active" defaultChecked={service?.is_active ?? true} /> Активна</label>
      <button type="submit" className="primary-button">Зберегти послугу</button>
    </fieldset>
  </form>
}

export function BarbersAdmin({ token }: { token: string }) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<number>()
  const list = useResource<Page<AdminBarber>>(`/admin/barbers?page=${page}`, token)
  const item = list.data?.items.find((barber) => barber.id === selected)

  return <div className="admin-split">
    <div className="panel grid content-start gap-4">
      <h2 className="workspace-title">Майстри</h2>
      <Feedback error={list.error} loading={list.loading} />
      <button className="secondary-button" type="button" onClick={() => setSelected(undefined)}>Додати майстра</button>
      {list.data?.items.map((barber) => <button key={barber.id} type="button" className="record-choice"
        aria-pressed={selected === barber.id} onClick={() => setSelected(barber.id)}>
        <strong>{barber.full_name}</strong><span>{barber.is_active ? 'Активний' : 'Деактивований'}</span>
      </button>)}
      <Pagination data={list.data} change={(value) => { setPage(value); setSelected(undefined) }} />
    </div>
    {(item || selected === undefined) && <div className="grid gap-4">
      <BarberForm key={item?.id ?? 'new'} token={token} barber={item} saved={list.refresh} />
      {item && <Assignments key={item.id} token={token} barber={item} saved={list.refresh} />}
    </div>}
  </div>
}

function BarberForm({ token, barber, saved }: { token: string; barber?: AdminBarber; saved: () => void }) {
  const action = useAction()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const body = { full_name: fields.get('full_name'), bio: fields.get('bio'), photo_path: fields.get('photo_path') || null }
    void action.run(async () => {
      await api<AdminBarber>(barber ? `/admin/barbers/${barber.id}` : '/admin/barbers', {
        token, method: barber ? 'PATCH' : 'POST', body: barber ? { ...body, is_active: fields.has('active') }
          : { ...body, email: fields.get('email'), password: fields.get('password') },
      })
      if (!barber) form.reset()
      saved()
    }, 'Профіль майстра збережено.')
  }

  return <form className="panel" onSubmit={submit}>
    <h2 className="panel-heading">{barber ? 'Редагувати майстра' : 'Новий майстер'}</h2>
    <Feedback {...action} />
    <fieldset className="field-stack" disabled={action.pending}>
      <label>Ім’я та прізвище<input name="full_name" required maxLength={120} defaultValue={barber?.full_name} /></label>
      {!barber && <div className="field-pair">
        <label>Електронна пошта<input name="email" type="email" autoComplete="off" required /></label>
        <label>Пароль<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128} /></label>
      </div>}
      <label>Опис<textarea name="bio" rows={3} maxLength={2000} defaultValue={barber?.bio} /></label>
      <label>Шлях до фото<input name="photo_path" placeholder="/images/portrait.png" maxLength={512} defaultValue={barber?.photo_path ?? ''} /></label>
      {barber && <label className="check-label"><input type="checkbox" name="active" defaultChecked={barber.is_active} /> Активний</label>}
      <button type="submit" className="primary-button">Зберегти майстра</button>
    </fieldset>
  </form>
}

function Assignments({ token, barber, saved }: { token: string; barber: AdminBarber; saved: () => void }) {
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(new Set(barber.service_ids))
  const services = useResource<Page<AdminService>>(`/admin/services?page=${page}`, token)
  const action = useAction()
  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return <form className="panel" onSubmit={(event) => {
    event.preventDefault()
    void action.run(async () => {
      await api(`/admin/barbers/${barber.id}/services`, { token, method: 'PUT', body: { service_ids: [...selected] } })
      saved()
    }, 'Перелік послуг збережено.')
  }}>
    <h2 className="panel-heading">Послуги майстра</h2>
    <Feedback error={action.error || services.error} message={action.message} loading={services.loading} />
    <fieldset className="field-stack" disabled={action.pending || services.loading || Boolean(services.error)}>
      {services.data?.items.map((service) => <label className="check-label" key={service.id}>
        <input type="checkbox" checked={selected.has(service.id)} onChange={() => toggle(service.id)} />
        {service.name}{!service.is_active && ' (прихована)'}
      </label>)}
      <Pagination data={services.data} change={setPage} />
      <button type="submit" className="primary-button">Зберегти послуги майстра</button>
    </fieldset>
  </form>
}
