import { useState } from 'react'
import { Printer } from 'lucide-react'
import { brand } from '../../config/brand'
import { useResource } from '../../shared/api/useResource'
import { addDays, formatPrice, formatVisit, kyivDate } from '../../shared/format'
import { DateRange, rangeQuery } from '../../shared/ui/DateRange'
import { Feedback } from '../../shared/ui/Feedback'
import { statusLabels } from '../booking/types'
import type { AppointmentStatus } from '../booking/types'

type Counts = Record<AppointmentStatus, number>
interface Report {
  generated_at: string
  date_from: string
  date_to: string
  appointments_total: number
  counts_by_status: Counts
  revenue_minor: number
  services: { service_id: number; name: string; completed_count: number }[]
  barbers: { barber_id: number; full_name: string; working_minutes: number; completed_minutes: number; utilization_percent: number | null }[]
  daily?: { date: string; counts_by_status: Counts; revenue_minor: number }[]
}

const statuses = Object.keys(statusLabels) as AppointmentStatus[]
const number = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 })
const dayLabel = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeZone: 'Europe/Kyiv' })
const formatDay = (value: string) => dayLabel.format(new Date(`${value}T12:00:00Z`))

export function Reporting({ token }: { token: string }) {
  const [period, setPeriod] = useState(() => ({ from: addDays(kyivDate(), -6), to: kyivDate() }))
  const [mode, setMode] = useState<'dashboard' | 'report'>('dashboard')
  const query = rangeQuery(period)
  const result = useResource<Report>(query ? `/admin/${mode === 'dashboard' ? 'dashboard' : 'reports/appointments'}?${query}` : null, token)

  return <section className="grid gap-4" aria-label="Статистика та звітність">
    <div className="panel report-controls">
      <nav aria-label="Режим звітності" className="workspace-nav">
        <button type="button" className="secondary-button" aria-pressed={mode === 'dashboard'} onClick={() => setMode('dashboard')}>Огляд</button>
        <button type="button" className="secondary-button" aria-pressed={mode === 'report'} onClick={() => setMode('report')}>Звіт за період</button>
      </nav>
      <DateRange value={period} change={setPeriod} />
      {mode === 'report' && <button type="button" className="secondary-button justify-self-start" disabled={!result.data} onClick={() => window.print()}>
        <Printer className="ui-icon" aria-hidden="true" /> Друкувати звіт
      </button>}
    </div>
    <Feedback error={!query ? 'Оберіть коректний період.' : result.error} loading={result.loading} />
    {result.data && <ReportContent data={result.data} printable={mode === 'report'} />}
  </section>
}

function ReportContent({ data, printable }: { data: Report; printable: boolean }) {
  return <article className={`report-content${printable ? ' report-print' : ''}`}>
    <header>
      <h2 className="workspace-title">{printable ? `Звіт барбершопу ${brand.displayName}` : 'Статистика записів'}</h2>
      <p className="muted">{formatDay(data.date_from)} — {formatDay(data.date_to)}</p>
      {printable && <p className="muted text-sm">Сформовано {formatVisit(data.generated_at)}</p>}
    </header>
    <section className="panel report-overview" aria-label="Підсумки за період">
      <dl className="report-key-figures">
        <div><dt>Усі записи</dt><dd>{number.format(data.appointments_total)}</dd></div>
        <div><dt>Дохід за послугами</dt><dd>{formatPrice(data.revenue_minor)}</dd></div>
      </dl>
      {data.appointments_total > 0 && <div className="report-distribution" aria-hidden="true">
        {statuses.filter((status) => data.counts_by_status[status] > 0).map((status) =>
          <span key={status} data-status={status} style={{ flexGrow: data.counts_by_status[status] }} />)}
      </div>}
      <dl className="report-statuses">
        {statuses.map((status) => <div key={status}>
          <dt><span className="report-status-dot" data-status={status} aria-hidden="true" />{statusLabels[status]}</dt>
          <dd>{number.format(data.counts_by_status[status])}</dd>
        </div>)}
      </dl>
    </section>
    <div className="report-breakdown">
      <section className="panel">
        <h3 className="panel-heading">Популярність послуг</h3>
        {data.services.length === 0 ? <p className="muted">Виконаних послуг за період немає.</p> :
          <ul className="ranking-list">{data.services.map((item) => <li key={item.service_id}>
            <span>{item.name}</span><strong>{item.completed_count}</strong>
          </li>)}</ul>}
      </section>
      <section className="panel">
        <h3 className="panel-heading">Завантаженість майстрів</h3>
        {data.barbers.length === 0 ? <p className="muted">Даних за період немає.</p> :
          <div className="report-scroll"><table className="report-table">
            <thead><tr><th scope="col">Майстер</th><th scope="col">Робочі хвилини</th><th scope="col">Виконані хвилини</th><th scope="col">Завантаженість</th></tr></thead>
            <tbody>{data.barbers.map((item) => <tr key={item.barber_id}>
              <th scope="row">{item.full_name}</th><td>{number.format(item.working_minutes)}</td><td>{number.format(item.completed_minutes)}</td>
              <td>{item.utilization_percent === null ? '—' : <div className="flex items-center gap-2">
                <meter className="utilization-meter" min="0" max="100" value={item.utilization_percent} aria-label="Частка виконаних хвилин" />
                {number.format(item.utilization_percent)}%</div>}</td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </div>
    {data.daily && <section className="panel">
      <h3 className="panel-heading">Записи за днями</h3>
      {data.daily.length === 0 ? <p className="muted">Записів за період немає.</p> :
        <div className="report-scroll"><table className="report-table">
          <thead><tr><th scope="col">Дата</th>{statuses.map((status) => <th key={status} scope="col">{statusLabels[status]}</th>)}<th scope="col">Дохід</th></tr></thead>
          <tbody>{data.daily.map((day) => <tr key={day.date}>
            <th scope="row">{formatDay(day.date)}</th>{statuses.map((status) => <td key={status}>{day.counts_by_status[status]}</td>)}
            <td>{formatPrice(day.revenue_minor)}</td>
          </tr>)}</tbody>
        </table></div>}
    </section>}
  </article>
}
