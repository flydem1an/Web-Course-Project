import { useState } from 'react'
import { CalendarDays, Clock, MessageSquare } from 'lucide-react'
import { useResource } from '../../shared/api/useResource'
import { addDays, formatTime, kyivDate } from '../../shared/format'
import { DateRange, rangeQuery } from '../../shared/ui/DateRange'
import { Feedback } from '../../shared/ui/Feedback'
import { useAuth } from '../auth/session'
import type { WorkInterval } from '../catalog/types'
import { ReviewsWorkspace } from '../reviews/Reviews'
import { StaffCalendar } from './StaffCalendar'
import { WorkspaceLayout } from '../../shared/ui/WorkspaceLayout'
import { formatWorkDay, groupByDay } from './days'

const tabs = [
  { id: 'calendar', label: 'Записи', icon: CalendarDays },
  { id: 'schedule', label: 'Робочий графік', icon: Clock },
  { id: 'reviews', label: 'Відгуки', icon: MessageSquare },
] as const
type Tab = typeof tabs[number]['id']

export function BarberWorkspace() {
  const { token } = useAuth()
  const [tab, setTab] = useState<Tab>('calendar')
  if (!token) return null
  return <WorkspaceLayout label="Розділи майстра" items={tabs} active={tab} select={setTab}>
    {tab === 'calendar' && <StaffCalendar token={token} />}
    {tab === 'schedule' && <BarberSchedule token={token} />}
    {tab === 'reviews' && <ReviewsWorkspace token={token} />}
  </WorkspaceLayout>
}

function BarberSchedule({ token }: { token: string }) {
  const [period, setPeriod] = useState(() => ({ from: kyivDate(), to: addDays(kyivDate(), 7) }))
  const params = rangeQuery(period)
  const result = useResource<WorkInterval[]>(params ? `/barber/schedule?${params}` : null, token)
  const days = groupByDay(result.data ?? [], (item) => item.work_date)

  return <div className="panel grid gap-4">
    <h2 className="workspace-title">Робочий графік</h2>
    <DateRange value={period} change={setPeriod} />
    <Feedback error={!params ? 'Оберіть коректний період.' : result.error} loading={result.loading} />
    {result.data?.length === 0 && <p className="muted">У цьому періоді робочих годин немає.</p>}
    <dl className="work-days">
      {[...days].map(([date, items]) => <div className="work-day" key={date}>
        <dt><time dateTime={date}>{formatWorkDay(date)}</time></dt>
        <dd>{items.map((item) => <span className="work-interval" key={item.starts_at}>{formatTime(item.starts_at)}–{formatTime(item.ends_at)}</span>)}</dd>
      </div>)}
    </dl>
  </div>
}
