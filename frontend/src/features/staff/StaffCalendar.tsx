import { useState } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { useResource } from '../../shared/api/useResource'
import type { Page } from '../../shared/api/useResource'
import { addDays, kyivDate } from '../../shared/format'
import { DateRange, rangeQuery } from '../../shared/ui/DateRange'
import { Feedback, Pagination } from '../../shared/ui/Feedback'
import type { ClientProfile } from '../admin/ClientsAdmin'
import { AppointmentActions, AppointmentRecord, FinishActions } from '../booking/AppointmentRecord'
import { BookingFlow } from '../booking/BookingPage'
import { statusLabels } from '../booking/types'
import type { Appointment } from '../booking/types'
import type { Barber } from '../catalog/types'
import { formatWorkDay, groupByDay } from './days'

export function StaffCalendar({ token, admin = false }: { token: string; admin?: boolean }) {
  const [period, setPeriod] = useState(() => ({ from: addDays(kyivDate(), -1), to: addDays(kyivDate(), 7) }))
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [barber, setBarber] = useState('')
  const [create, setCreate] = useState(false)
  const barbers = useResource<Barber[]>(admin ? '/barbers' : null)
  const params = rangeQuery(period)
  params?.set('page', String(page))
  if (status) params?.set('status', status)
  if (barber) params?.set('barber_id', barber)
  const list = useResource<Page<Appointment>>(params ? `/${admin ? 'admin' : 'barber'}/appointments?${params}` : null, token)
  const days = groupByDay(list.data?.items ?? [], (item) => kyivDate(new Date(item.starts_at)))

  return <div className="grid gap-4">
    <div className="section-heading">
      <h2 className="workspace-title">Календар записів</h2>
      {admin && <button type="button" className={create ? 'secondary-button' : 'primary-button'} aria-expanded={create} onClick={() => setCreate(!create)}>
        {create ? 'До календаря' : <><Plus className="ui-icon" aria-hidden="true" /> Записати клієнта</>}
      </button>}
    </div>
    {create ? <BookingForClient token={token} created={list.refresh} /> : <>
      <div className="panel grid gap-4 md:grid-cols-2">
        <DateRange value={period} change={(range) => { setPeriod(range); setPage(1) }} />
        <div className="field-pair">
          <label>Статус<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
            <option value="">Усі статуси</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          {admin && <label>Майстер<select value={barber} onChange={(event) => { setBarber(event.target.value); setPage(1) }}>
            <option value="">Усі майстри</option>
            {barbers.data?.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}
          </select></label>}
        </div>
      </div>
      <Feedback error={!params ? 'Оберіть коректний період.' : list.error || barbers.error} loading={list.loading} />
      {list.data?.items.length === 0 && <div className="panel empty-state"><CalendarDays className="ui-icon" aria-hidden="true" />
        <p>У цьому періоді записів немає.</p></div>}
      {[...days].map(([date, items]) => <section className="calendar-day" key={date} aria-label={formatWorkDay(date)}>
        <h3><time dateTime={date}>{formatWorkDay(date)}</time></h3>
        {items.map((item) => <AppointmentRecord key={item.id} item={item}>
          <FinishActions item={item} token={token} admin={admin} changed={list.refresh} />
          {admin && <AppointmentActions item={item} token={token} changed={list.refresh} />}
        </AppointmentRecord>)}
      </section>)}
      <Pagination data={list.data} change={setPage} />
    </>}
  </div>
}

function BookingForClient({ token, created }: { token: string; created: () => void }) {
  const [search, setSearch] = useState('')
  const [client, setClient] = useState<ClientProfile>()
  const [page, setPage] = useState(1)
  const query = new URLSearchParams({ search, page: String(page), is_active: 'true' })
  const results = useResource<Page<ClientProfile>>(client ? null : `/admin/clients?${query}`, token)

  if (client) return <div className="panel grid gap-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><p>Клієнт · <strong>{client.full_name}</strong></p>
      <button type="button" className="secondary-button" onClick={() => setClient(undefined)}>Змінити клієнта</button></div>
    <BookingFlow clientId={client.id} onBooked={created} />
  </div>

  return <div className="panel grid gap-3">
    <label>Знайти клієнта<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></label>
    <Feedback error={results.error} loading={results.loading} />
    {results.data?.items.length === 0 && <p className="muted">Активних клієнтів не знайдено.</p>}
    {results.data?.items.map((item) => <button key={item.id} type="button" className="record-choice" onClick={() => setClient(item)}>
      <strong>{item.full_name}</strong><span className="break-all">{item.email}</span>
    </button>)}
    <Pagination data={results.data} change={setPage} />
  </div>
}
