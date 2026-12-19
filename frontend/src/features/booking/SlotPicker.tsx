import { addDays, formatTime, kyivDate } from '../../shared/format'
import { useResource } from '../../shared/api/useResource'
import { Feedback } from '../../shared/ui/Feedback'
import type { Availability, Slot } from './types'

const shortDay = new Intl.DateTimeFormat('uk-UA', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'Europe/Kyiv' })

export function availabilityPath(barber: number, service: number, day: string, extra?: { client_id?: number; appointment_id?: number }) {
  const query = new URLSearchParams({ barber_id: `${barber}`, service_id: `${service}`, date: day })
  if (extra?.appointment_id) query.set('appointment_id', String(extra.appointment_id))
  if (extra?.client_id) query.set('client_id', String(extra.client_id))
  return `/availability?${query}`
}

export function SlotPicker({ day, setDay, path, token, selected, onSelect }: {
  day: string; setDay: (day: string) => void; path: string; token?: string; selected?: string;
  onSelect: (slot: Slot, quote: Availability) => void
}) {
  const today = kyivDate()
  const result = useResource<Availability>(day ? path : null, token)

  return <div className="grid gap-4">
    <label className="max-w-60">Дата<input type="date" min={today} max={addDays(today, 29)} value={day}
      onChange={(event) => setDay(event.target.value)} /></label>
    <div className="quick-days" aria-label="Найближчі дати">
      {Array.from({ length: 7 }, (_, index) => addDays(today, index)).map((date) => <button
        key={date} type="button" className="secondary-button" aria-pressed={day === date} onClick={() => setDay(date)}>
        {shortDay.format(new Date(`${date}T12:00:00Z`))}
      </button>)}
    </div>
    <Feedback error={result.error} loading={result.loading} />
    {result.error && <button className="secondary-button justify-self-start" type="button" onClick={result.refresh}>Оновити час</button>}
    {result.data?.slots.length === 0 && <p className="muted">На цю дату вільного часу немає. Обери інший день.</p>}
    {result.data && <div className="slot-grid" aria-label="Доступні години">
      {result.data.slots.map((slot) => <button key={slot.starts_at} type="button" className="secondary-button"
        aria-pressed={selected === slot.starts_at} onClick={() => onSelect(slot, result.data!)}>{formatTime(slot.starts_at)}</button>)}
    </div>}
  </div>
}
