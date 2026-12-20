import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight, Clock } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { api, ApiError } from '../../shared/api/client'
import { useResource } from '../../shared/api/useResource'
import { formatPrice, formatTime, formatVisit, kyivDate } from '../../shared/format'
import { Feedback } from '../../shared/ui/Feedback'
import { useAction } from '../../shared/ui/useAction'
import { BrandMark } from '../../shared/ui/Brand'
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
  const heading = useRef<HTMLHeadingElement>(null)
  const action = useAction()
  const services = useResource<Service[]>('/services')
  const barbers = useResource<Barber[]>(draft.serviceId ? `/barbers?service_id=${draft.serviceId}` : null)
  const service = services.data?.find((item) => item.id === draft.serviceId)
  const barber = barbers.data?.find((item) => item.id === draft.barberId)
  const path = draft.serviceId && draft.barberId
    ? availabilityPath(draft.barberId, draft.serviceId, draft.day, { client_id: clientId }) : null
  const time = draft.slot ? formatVisit(draft.slot.starts_at) : undefined
  const duration = draft.slot ? draft.duration ?? service?.duration_minutes : service?.duration_minutes
  const price = draft.slot ? draft.price ?? service?.price_minor : service?.price_minor

  useEffect(() => heading.current?.focus({ preventScroll: true }), [draft.step, confirmed])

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

  if (confirmed) return <section className="panel booking-success appear" aria-labelledby="confirmed-booking">
    <span className="booking-check" aria-hidden="true"><Check className="ui-icon" /></span>
    <h1 id="confirmed-booking" className="display-heading" ref={heading} tabIndex={-1}>{clientId ? 'Запис створено' : 'Ви записані'}</h1>
    <BookingSummary service={confirmed.service_name} barber={confirmed.barber_name} time={formatVisit(confirmed.starts_at)}
      duration={confirmed.duration_minutes} price={confirmed.price_minor} />
    {clientId ? <button type="button" className="secondary-button justify-self-start" onClick={() => {
      setConfirmed(undefined); setDraft({ step: 0, day: kyivDate() })
    }}>Новий запис</button> : <Link className="primary-button justify-self-start" to="/account">До моїх записів</Link>}
  </section>

  return <div className="booking-flow">
    <ol className="booking-steps" aria-label="Кроки бронювання">
      {steps.map((label, index) => {
        const done = index < draft.step
        const content = <><span className="booking-step-index" aria-hidden="true">{done ? <Check className="ui-icon" /> : index + 1}</span><span>{label}</span></>
        return <li key={label} data-done={done} aria-current={draft.step === index ? 'step' : undefined}>
          {done ? <button type="button" disabled={action.pending} onClick={() => go(index)}>{content}</button> : <span>{content}</span>}
        </li>
      })}
    </ol>
    <div className={`booking-layout${draft.step === 3 ? ' booking-layout-final' : ''}`}>
      <section key={draft.step} aria-label={titles[draft.step]} className="booking-main appear">
        <h1 className="display-heading" ref={heading} tabIndex={-1}>{titles[draft.step]}</h1>
        <Feedback error={action.error || services.error || (draft.step === 1 ? barbers.error : undefined)}
          loading={draft.step === 0 ? services.loading : draft.step === 1 && barbers.loading} />
        {draft.step === 0 && <div className="grid gap-2">
          {services.data?.length === 0 && <p className="muted">Послуг для бронювання поки немає.</p>}
          {services.data?.map((item) => <button className="record-choice booking-choice" type="button" key={item.id}
            aria-pressed={draft.serviceId === item.id} onClick={() => setDraft({ step: 1, serviceId: item.id, day: draft.day })}>
            <span className="booking-service-text"><strong>{item.name}</strong><span>{item.description}</span></span>
            <span className="booking-service-values"><strong>{formatPrice(item.price_minor)}</strong><span>{item.duration_minutes} хв</span></span>
            <ChevronRight className="ui-icon" aria-hidden="true" />
          </button>)}
        </div>}
        {draft.step === 1 && <div className="booking-barbers">
          {barbers.data?.length === 0 && <p className="muted">Майстрів для обраної послуги поки немає.</p>}
          {barbers.data?.map((item) => <button type="button" key={item.id} className="barber-card booking-barber"
            aria-pressed={draft.barberId === item.id} onClick={() => setDraft((value) => ({ ...value, step: 2, barberId: item.id, slot: undefined }))}>
            <BarberPhoto barber={item} /><span>{item.full_name}<ChevronRight className="ui-icon" aria-hidden="true" /></span>
          </button>)}
        </div>}
        {draft.step === 2 && path && <>
          <SlotPicker day={draft.day} setDay={(day) => setDraft((value) => ({ ...value, day, slot: undefined }))}
            path={path} token={token} selected={draft.slot?.starts_at} onSelect={(slot, quote) => {
              setDraft((value) => ({ ...value, slot, price: quote.price_minor, duration: quote.duration_minutes }))
            }} />
          <div className="booking-next" data-ready={Boolean(draft.slot)}>
            {draft.slot && <span className="booking-next-time">Обрано <strong>{formatTime(draft.slot.starts_at)}</strong></span>}
            <button type="button" className="primary-button" disabled={!draft.slot} onClick={() => go(3)}>Далі <ArrowRight className="ui-icon" aria-hidden="true" /></button>
          </div>
        </>}
        {draft.step === 3 && <div className="grid gap-4">
          <BookingSummary service={service?.name} barber={barber?.full_name} time={time} duration={duration} price={price} />
          {!profile && <Link className="primary-button justify-self-start" to="/login" state={{ returnTo: '/booking', bookingDraft: draft }}>
            Увійти для підтвердження
          </Link>}
          {(profile?.role === 'client' || (profile?.role === 'admin' && clientId)) &&
            <button type="button" className="primary-button justify-self-start" disabled={action.pending || !draft.slot} onClick={book}>{action.pending ? 'Підтверджуємо…' : 'Підтвердити запис'}</button>}
          {profile && profile.role !== 'client' && !clientId && <p className="muted">Для особистого запису увійдіть як клієнт.</p>}
        </div>}
        {draft.step > 0 && <button type="button" className="back-button" disabled={action.pending}
          onClick={() => go(draft.step - 1)}><ArrowLeft className="ui-icon" aria-hidden="true" /> Назад</button>}
      </section>
      {draft.step !== 3 && <aside className="booking-aside">
        <BookingSummary service={service?.name} barber={barber?.full_name} time={time} duration={duration} price={price} />
      </aside>}
    </div>
  </div>
}

function BookingSummary({ service, barber, time, duration, price }: {
  service?: string; barber?: string; time?: string; duration?: number; price?: number
}) {
  return <div className="booking-summary">
    <div className="booking-summary-heading"><h2>Ваш запис</h2><BrandMark /></div>
    <dl className="summary-details">
      <div><dt>Послуга</dt><dd>{service ?? '—'}</dd></div>
      <div><dt>Майстер</dt><dd>{barber ?? '—'}</dd></div>
      <div><dt><CalendarDays className="ui-icon" aria-hidden="true" />Дата й час</dt><dd>{time ?? '—'}</dd></div>
      {duration !== undefined && <div><dt><Clock className="ui-icon" aria-hidden="true" />Тривалість</dt><dd>{duration} хв</dd></div>}
      {price !== undefined && <div className="summary-total"><dt>Вартість</dt><dd>{formatPrice(price)}</dd></div>}
    </dl>
  </div>
}
