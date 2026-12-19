import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from '../../shared/api/client'
import { useResource } from '../../shared/api/useResource'
import { addDays, formatTime, kyivDate, kyivInstant } from '../../shared/format'
import { Feedback } from '../../shared/ui/Feedback'
import { useAction } from '../../shared/ui/useAction'
import type { Barber, WorkInterval } from '../catalog/types'

export function ScheduleAdmin({ token }: { token: string }) {
  const [barber, setBarber] = useState('')
  const [day, setDay] = useState(kyivDate)
  const barbers = useResource<Barber[]>('/barbers')
  const schedule = useResource<WorkInterval[]>(barber && day
    ? `/admin/barbers/${barber}/schedule?date_from=${day}&date_to=${day}` : null, token)

  return <div className="panel max-w-3xl">
    <h2 className="panel-heading">Графік майстра</h2>
    <div className="field-pair mb-5">
      <label>Майстер<select value={barber} onChange={(event) => setBarber(event.target.value)}>
        <option value="">Оберіть майстра</option>
        {barbers.data?.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}
      </select></label>
      <label>Дата<input type="date" value={day} onChange={(event) => setDay(event.target.value)} /></label>
    </div>
    <Feedback error={barbers.error || schedule.error} loading={barbers.loading || schedule.loading} />
    {barber && day && schedule.data && <DayForm key={`${barber}-${day}`} token={token} barber={barber}
      day={day} initial={schedule.data} refresh={schedule.refresh} />}
  </div>
}

function DayForm({ token, barber, day, initial, refresh }: {
  token: string; barber: string; day: string; initial: WorkInterval[]; refresh: () => void
}) {
  const [rows, setRows] = useState(() => initial.map((item, id) => ({ id, start: formatTime(item.starts_at), end: formatTime(item.ends_at) })))
  const [nextId, setNextId] = useState(rows.length)
  const action = useAction()
  const locked = day < kyivDate() || initial.some((item) => Date.parse(item.starts_at) <= Date.now())

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void action.run(async () => {
      const intervals = rows.map(({ start, end }) => ({ starts_at: kyivInstant(day, start),
        ends_at: kyivInstant(end === '00:00' ? addDays(day, 1) : day, end) }))
      await api(`/admin/barbers/${barber}/schedule/${day}`, { token, method: 'PUT', body: { intervals } })
      refresh()
    }, rows.length ? 'Графік збережено.' : 'Збережено вихідний.')
  }

  return <form onSubmit={submit}>
    <Feedback {...action} />
    {locked && <p className="notice">Графік цього дня вже почався.</p>}
    <fieldset className="field-stack" disabled={action.pending || locked}>
      {rows.length === 0 && <p className="muted">Вихідний — робочих інтервалів немає.</p>}
      {rows.map(({ id, start, end }) => <div className="interval-row" key={id}>
        <label>Початок<input type="time" required value={start} onChange={(event) => {
          setRows(rows.map((row) => row.id === id ? { ...row, start: event.target.value } : row))
        }} /></label>
        <label>Кінець<input type="time" required value={end} onChange={(event) => {
          setRows(rows.map((row) => row.id === id ? { ...row, end: event.target.value } : row))
        }} /></label>
        <button type="button" className="secondary-button" onClick={() => setRows(rows.filter((row) => row.id !== id))}>Прибрати</button>
      </div>)}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="secondary-button" disabled={rows.length >= 24} onClick={() => {
          setRows([...rows, { id: nextId, start: '10:00', end: '18:00' }]); setNextId(nextId + 1)
        }}>Додати інтервал</button>
        <button type="submit" className="primary-button">Зберегти графік</button>
      </div>
    </fieldset>
  </form>
}
