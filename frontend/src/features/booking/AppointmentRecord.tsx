import { useState } from 'react'
import type { ReactNode } from 'react'
import { CalendarDays, Clock, Scissors } from 'lucide-react'
import { api } from '../../shared/api/client'
import { formatPrice, formatVisit, kyivDate } from '../../shared/format'
import { Feedback } from '../../shared/ui/Feedback'
import { useAction } from '../../shared/ui/useAction'
import { availabilityPath, SlotPicker } from './SlotPicker'
import { statusLabels } from './types'
import type { Appointment, Slot } from './types'

export function AppointmentRecord({ item, children }: { item: Appointment; children?: ReactNode }) {
  return <article className="panel visit-card">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <h3>{item.service_name}</h3>
      <span className="visit-status" data-status={item.status}>{statusLabels[item.status]}</span>
    </div>
    <div className="visit-details">
      <span><CalendarDays className="ui-icon" aria-hidden="true" /><time dateTime={item.starts_at}>{formatVisit(item.starts_at)}</time></span>
      <span><Clock className="ui-icon" aria-hidden="true" />{item.duration_minutes} хв</span>
      <strong>{formatPrice(item.price_minor)}</strong>
    </div>
    <div className="visit-details">
      <span><Scissors className="ui-icon" aria-hidden="true" />{item.barber_name}</span>
      {item.client_name && <span>Клієнт {item.client_name}</span>}
    </div>
    {item.status === 'booked' && item.ends_at && Date.parse(item.ends_at) <= Date.now() &&
      <p className="muted text-sm">Запис очікує закриття.</p>}
    {(item.can_cancel || item.can_reschedule || item.can_complete || item.can_review || item.review_status) &&
      <div className="visit-actions">{children}</div>}
  </article>
}

export function AppointmentActions({ item, token, changed }: { item: Appointment; token: string; changed: () => void }) {
  const [mode, setMode] = useState<'cancel' | 'move'>()
  const action = useAction()
  if (!item.can_cancel && !item.can_reschedule) return null

  function cancel() {
    void action.run(async () => {
      await api(`/appointments/${item.id}/cancel`, { token, method: 'POST' })
      setMode(undefined)
      changed()
    }, 'Запис скасовано.')
  }

  return <div className="grid gap-3">
    <Feedback {...action} />
    <div className="flex flex-wrap gap-2">
      {item.can_reschedule && <button type="button" className="secondary-button" aria-pressed={mode === 'move'}
        disabled={action.pending} onClick={() => setMode(mode === 'move' ? undefined : 'move')}>Перенести</button>}
      {item.can_cancel && <button type="button" className="secondary-button" aria-pressed={mode === 'cancel'}
        disabled={action.pending} onClick={() => setMode(mode === 'cancel' ? undefined : 'cancel')}>Скасувати</button>}
    </div>
    {mode === 'cancel' && <div className="notice grid gap-2"><p>Скасувати цей запис?</p>
      <button type="button" className="secondary-button justify-self-start" disabled={action.pending} onClick={cancel}>Так, скасувати</button>
    </div>}
    {mode === 'move' && <RescheduleForm item={item} token={token} saved={() => { setMode(undefined); changed() }} />}
  </div>
}

export function FinishActions({ item, token, admin, changed }: {
  item: Appointment; token: string; admin?: boolean; changed: () => void
}) {
  const action = useAction()
  if (!item.can_complete) return null

  function finish(status: 'complete' | 'no-show') {
    void action.run(async () => {
      await api(`/appointments/${item.id}/${status}`, { token, method: 'POST' })
      changed()
    }, status === 'complete' ? 'Запис позначено виконаним.' : 'Зафіксовано неявку.')
  }

  return <div>
    <Feedback {...action} />
    <div className="flex flex-wrap gap-2">
      <button type="button" className="secondary-button" disabled={action.pending} onClick={() => finish('complete')}>Позначити виконаним</button>
      {admin && <button type="button" className="secondary-button" disabled={action.pending} onClick={() => finish('no-show')}>Позначити неявку</button>}
    </div>
  </div>
}

function RescheduleForm({ item, token, saved }: { item: Appointment; token: string; saved: () => void }) {
  const [day, setDay] = useState(() => kyivDate(new Date(item.starts_at)))
  const [slot, setSlot] = useState<Slot>()
  const [reload, setReload] = useState(0)
  const action = useAction()

  return <div className="grid gap-3 border-t border-line pt-3">
    <Feedback {...action} />
    <SlotPicker key={reload} day={day} setDay={(next) => { setDay(next); setSlot(undefined) }}
      path={availabilityPath(item.barber_id, item.service_id, day, { appointment_id: item.id })}
      token={token} selected={slot?.starts_at} onSelect={setSlot} />
    <button type="button" className="primary-button justify-self-start" disabled={!slot || action.pending} onClick={() => {
      void action.run(async () => {
        try {
          await api(`/appointments/${item.id}/reschedule`, { token, method: 'POST', body: { starts_at: slot?.starts_at } })
          saved()
        } catch (reason) {
          setSlot(undefined)
          setReload((value) => value + 1)
          throw reason
        }
      })
    }}>Підтвердити перенесення</button>
  </div>
}
