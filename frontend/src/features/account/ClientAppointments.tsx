import { useState } from 'react'
import { Link } from 'react-router'
import { CalendarDays, Plus } from 'lucide-react'
import { useResource } from '../../shared/api/useResource'
import type { Page } from '../../shared/api/useResource'
import { Feedback, Pagination } from '../../shared/ui/Feedback'
import { useAuth } from '../auth/session'
import { AppointmentActions, AppointmentRecord } from '../booking/AppointmentRecord'
import type { Appointment } from '../booking/types'
import { ReviewForm } from '../reviews/Reviews'

export function ClientAppointments() {
  const { token } = useAuth()
  const [view, setView] = useState<'upcoming' | 'history'>('upcoming')
  const [page, setPage] = useState(1)
  const records = useResource<Page<Appointment>>(`/appointments?view=${view}&page=${page}`, token)
  if (!token) return null

  return <section className="client-visits" aria-labelledby="my-appointments">
    <div className="section-heading">
      <h2 id="my-appointments">Мої записи</h2>
      <Link className="primary-button" to="/booking"><Plus className="ui-icon" aria-hidden="true" /> Записатися</Link>
    </div>
    <nav className="workspace-nav" aria-label="Списки записів">
      <button type="button" className="secondary-button" aria-pressed={view === 'upcoming'}
        onClick={() => { setPage(1); setView('upcoming') }}>Майбутні</button>
      <button type="button" className="secondary-button" aria-pressed={view === 'history'}
        onClick={() => { setPage(1); setView('history') }}>Історія</button>
    </nav>
    <Feedback error={records.error} loading={records.loading} />
    {records.data?.items.length === 0 && <div className="panel empty-state">
      <CalendarDays className="ui-icon" aria-hidden="true" />
      <p>{view === 'upcoming' ? 'Майбутніх записів немає.' : 'Історія записів порожня.'}</p>
    </div>}
    {records.data?.items.map((item) => <AppointmentRecord key={item.id} item={item}>
      <AppointmentActions item={item} token={token} changed={() => { setPage(1); records.refresh() }} />
      <ReviewForm item={item} token={token} changed={records.refresh} />
    </AppointmentRecord>)}
    <Pagination data={records.data} change={setPage} />
  </section>
}
