import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { api, ApiError } from '../../shared/api/client'
import { useResource } from '../../shared/api/useResource'
import { formatPrice, formatVisit, kyivDate } from '../../shared/format'
import { Feedback } from '../../shared/ui/Feedback'
import { useAction } from '../../shared/ui/useAction'
import { useAuth } from '../auth/session'
import { BarberPhoto } from '../catalog/Photography'
import type { Barber, Service } from '../catalog/types'
import { availabilityPath, SlotPicker } from './SlotPicker'
import type { Appointment, BookingDraft } from './types'

const steps = ['Послуга', 'Майстер', 'Дата й час', 'Підтвердження']
const titles = ['Оберіть послугу', 'Оберіть майстра', 'Оберіть дату й час', 'Перевірте деталі']

export function BookingPage() {
  const location = useLocation()
  const data = location.state as { bookingDraft?: BookingDraft; presetServiceId?: number } | null
  const initial = data?.bookingDraft ?? { step: data?.presetServiceId ? 1 : 0, day: kyivDate(), serviceId: data?.presetServiceId }
  return <div className="content-width booking-page"><BookingFlow initial={initial} /></div>
}

export function BookingFlow({ initial, clientId, onBooked }: {
  initial?: BookingDraft; clientId?: number; onBooked?: () => void
}) {
  const { profile, token } = useAuth()
  const [draft, setDraft] = useState<BookingDraft>(initial ?? { step: 0, day: kyivDate() })
  const [confirmed, setConfirmed] = useState<Appointment>()
  const action = useAction()
  const services = useResource<Service[]>('/services')
  const barbers = useResource<Barber[]>(draft.serviceId ? `/barbers?service_id=${draft.serviceId}` : null)
  const service = services.data?.find((item) => item.id === draft.serviceId)
  const barber = barbers.data?.find((item) => item.id === draft.barberId)
  const path = draft.serviceId && draft.barberId
    ? availabilityPath(draft.barberId, draft.serviceId, draft.day, { client_id: clientId }) : null

  function go(step: number) { setDraft((value) => ({ ...value, step })) }

  function book() {
    if (!token || !draft.slot || !draft.serviceId || !draft.barberId) return
    void action.run(async () => {
      try {
        const item = await api<Appointment>(clientId ? '/admin/appointments' : '/appointments', { token, method: 'POST', body: {
          service_id: draft.serviceId, barber_id: draft.barberId, starts_at: draft.slot?.starts_at,
          expected_duration_minutes: draft.duration, expected_price_minor: draft.price,
          ...(clientId ? { client_id: clientId } : {}),
        } })
        setConfirmed(item)
        onBooked?.()
      } catch (reason) {
        if (reason instanceof ApiError && ['SLOT_UNAVAILABLE', 'SERVICE_CHANGED'].includes(reason.code)) {
          setDraft((value) => ({ ...value, slot: undefined, step: 2 }))
          services.refresh()
          barbers.refresh()
        }
        throw reason
      }
    })
  }

  if (confirmed) return <section className="panel booking-success" aria-labelledby="confirmed-booking">
    <h1 id="confirmed-booking">Ви записані</h1>
    <p>{confirmed.service_name} · {confirmed.barber_name}</p>
    <p>{formatVisit(confirmed.starts_at)} · {formatPrice(confirmed.price_minor)}</p>
    {clientId ? <button type="button" className="secondary-button justify-self-start" onClick={() => {
      setConfirmed(undefined); setDraft({ step: 0, day: kyivDate() })
    }}>Новий запис</button> : <Link className="primary-button justify-self-start" to="/account">До моїх записів</Link>}
  </section>

  return <>
    <ol className="booking-steps" aria-label="Кроки бронювання">
      {steps.map((label, index) => <li key={label} aria-current={draft.step === index ? 'step' : undefined}>
        {index < draft.step ? <button type="button" disabled={action.pending} onClick={() => go(index)}>{label}</button> : <span>{label}</span>}
      </li>)}
    </ol>
    <div className="booking-layout">
      <section aria-label={titles[draft.step]} className="grid content-start gap-5">
        <h1>{titles[draft.step]}</h1>
        <Feedback error={action.error || services.error || (draft.step === 1 ? barbers.error : undefined)}
          loading={draft.step === 0 ? services.loading : draft.step === 1 && barbers.loading} />
        {draft.step === 0 && <div className="grid gap-2">
          {services.data?.length === 0 && <p className="muted">Послуг для бронювання поки немає.</p>}
          {services.data?.map((item) => <button className="record-choice booking-choice" type="button" key={item.id}
            aria-pressed={draft.serviceId === item.id} onClick={() => setDraft({ step: 1, serviceId: item.id, day: draft.day })}>
            <span><strong>{item.name}</strong><span>{item.duration_minutes} хв</span></span><strong>{formatPrice(item.price_minor)}</strong>
          </button>)}
        </div>}
        {draft.step === 1 && <div className="booking-barbers">
          {barbers.data?.length === 0 && <p className="muted">Майстрів для обраної послуги поки немає.</p>}
          {barbers.data?.map((item) => <button type="button" key={item.id} className="barber-card booking-barber"
            aria-pressed={draft.barberId === item.id} onClick={() => setDraft((value) => ({ ...value, step: 2, barberId: item.id, slot: undefined }))}>
            <BarberPhoto barber={item} /><span>{item.full_name}</span>
          </button>)}
        </div>}
        {draft.step === 2 && path && <>
          <SlotPicker day={draft.day} setDay={(day) => setDraft((value) => ({ ...value, day, slot: undefined }))}
            path={path} token={token} selected={draft.slot?.starts_at} onSelect={(slot, quote) => {
              setDraft((value) => ({ ...value, slot, price: quote.price_minor, duration: quote.duration_minutes }))
            }} />
          <button type="button" className="primary-button justify-self-start" disabled={!draft.slot} onClick={() => go(3)}>Далі</button>
        </>}
        {draft.step === 3 && <div className="panel grid gap-4">
          <p>{draft.slot && formatVisit(draft.slot.starts_at)}</p>
          {!profile && <Link className="primary-button justify-self-start" to="/login" state={{ returnTo: '/booking', bookingDraft: draft }}>
            Увійти для підтвердження
          </Link>}
          {(profile?.role === 'client' || (profile?.role === 'admin' && clientId)) &&
            <button type="button" className="primary-button justify-self-start" disabled={action.pending || !draft.slot} onClick={book}>Підтвердити запис</button>}
          {profile && profile.role !== 'client' && !clientId && <p className="muted">Для особистого запису увійдіть як клієнт.</p>}
        </div>}
        {draft.step > 0 && <button type="button" className="secondary-button justify-self-start" disabled={action.pending}
          onClick={() => go(draft.step - 1)}>Назад</button>}
      </section>
      <aside className="panel booking-summary">
        <h2 className="panel-heading">Ваш запис</h2>
        <dl className="profile-details">
          <div><dt>Послуга</dt><dd>{service?.name ?? 'Оберіть послугу'}</dd></div>
          <div><dt>Майстер</dt><dd>{barber?.full_name ?? 'Оберіть майстра'}</dd></div>
          <div><dt>Дата й час</dt><dd>{draft.slot ? formatVisit(draft.slot.starts_at) : 'Оберіть час'}</dd></div>
          {service && <div><dt>Вартість</dt><dd>{formatPrice(draft.slot ? draft.price ?? service.price_minor : service.price_minor)}</dd></div>}
          {service && <div><dt>Тривалість</dt><dd>{draft.slot ? draft.duration ?? service.duration_minutes : service.duration_minutes} хв</dd></div>}
        </dl>
      </aside>
    </div>
  </>
}
