import { useState } from 'react'
import { useResource } from '../../shared/api/useResource'
import { addDays, formatTime, kyivDate } from '../../shared/format'
import { DateRange, rangeQuery } from '../../shared/ui/DateRange'
import { Feedback } from '../../shared/ui/Feedback'
import { useAuth } from '../auth/session'
import type { WorkInterval } from '../catalog/types'
import { ReviewsWorkspace } from '../reviews/Reviews'
import { StaffCalendar } from './StaffCalendar'

const tabs = { calendar: 'Записи', schedule: 'Робочий графік', reviews: 'Відгуки' } as const
type Tab = keyof typeof tabs

export function BarberWorkspace() {
  const { token } = useAuth()
  const [tab, setTab] = useState<Tab>('calendar')
  if (!token) return null
  return <section className="content-width workspace" aria-label="Робота майстра">
    <nav className="workspace-nav" aria-label="Розділи майстра">
      {(Object.keys(tabs) as Tab[]).map((key) => <button type="button" key={key} className="secondary-button"
        aria-pressed={tab === key} onClick={() => setTab(key)}>{tabs[key]}</button>)}
    </nav>
    {tab === 'calendar' && <StaffCalendar token={token} />}
    {tab === 'schedule' && <BarberSchedule token={token} />}
    {tab === 'reviews' && <ReviewsWorkspace token={token} />}
  </section>
}

function BarberSchedule({ token }: { token: string }) {
  const [period, setPeriod] = useState(() => ({ from: kyivDate(), to: addDays(kyivDate(), 7) }))
  const params = rangeQuery(period)
  const result = useResource<WorkInterval[]>(params ? `/barber/schedule?${params}` : null, token)
  const formatter = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'full', timeZone: 'Europe/Kyiv' })

  return <div className="panel grid gap-4">
    <h2 className="text-2xl font-bold">Робочий графік</h2>
    <DateRange value={period} change={setPeriod} />
    <Feedback error={!params ? 'Оберіть коректний період.' : result.error} loading={result.loading} />
    {result.data?.length === 0 && <p className="muted">У цьому періоді робочих годин немає.</p>}
    <div className="grid gap-3">
      {result.data?.map((item) => <div key={item.starts_at} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
        <span>{formatter.format(new Date(`${item.work_date}T12:00:00Z`))}</span>
        <strong>{formatTime(item.starts_at)}–{formatTime(item.ends_at)}</strong>
      </div>)}
    </div>
  </div>
}
