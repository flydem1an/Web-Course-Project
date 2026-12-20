import { useAuth } from '../auth/session'
import { BarbersAdmin, ServicesAdmin } from './CatalogAdmin'
import { ScheduleAdmin } from './ScheduleAdmin'
import { useState } from 'react'
import { BarChart3, CalendarDays, Clock, MessageSquare, Scissors, UserRound, UsersRound } from 'lucide-react'
import { ClientsAdmin } from './ClientsAdmin'
import { StaffCalendar } from '../staff/StaffCalendar'
import { ReviewsWorkspace } from '../reviews/Reviews'
import { Reporting } from './Reporting'
import { WorkspaceLayout } from '../../shared/ui/WorkspaceLayout'

const tabs = [
  { id: 'services', label: 'Послуги', icon: Scissors },
  { id: 'barbers', label: 'Майстри', icon: UserRound },
  { id: 'schedule', label: 'Графіки', icon: Clock },
  { id: 'appointments', label: 'Записи', icon: CalendarDays },
  { id: 'clients', label: 'Клієнти', icon: UsersRound },
  { id: 'reviews', label: 'Відгуки', icon: MessageSquare },
  { id: 'dashboard', label: 'Статистика', icon: BarChart3 },
] as const
type Tab = typeof tabs[number]['id']

export function AdminWorkspace() {
  const { token } = useAuth()
  const [tab, setTab] = useState<Tab>('services')
  if (!token) return null

  return <WorkspaceLayout label="Розділи адміністратора" items={tabs} active={tab} select={setTab}>
    {tab === 'services' && <ServicesAdmin token={token} />}
    {tab === 'barbers' && <BarbersAdmin token={token} />}
    {tab === 'schedule' && <ScheduleAdmin token={token} />}
    {tab === 'appointments' && <StaffCalendar token={token} admin />}
    {tab === 'clients' && <ClientsAdmin token={token} />}
    {tab === 'reviews' && <ReviewsWorkspace token={token} admin />}
    {tab === 'dashboard' && <Reporting token={token} />}
  </WorkspaceLayout>
}
