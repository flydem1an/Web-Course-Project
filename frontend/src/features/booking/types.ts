export type AppointmentStatus = 'booked' | 'cancelled' | 'completed' | 'no_show'

export const statusLabels: Record<AppointmentStatus, string> = {
  booked: 'Заплановано', cancelled: 'Скасовано', completed: 'Виконано', no_show: 'Неявка',
}

export interface Slot { starts_at: string; ends_at: string }
export interface Availability {
  date: string
  timezone: string
  duration_minutes: number
  price_minor: number
  slots: Slot[]
}

export interface Appointment extends Slot {
  id: number
  service_id: number
  service_name: string
  barber_id: number
  barber_name: string
  status: AppointmentStatus
  duration_minutes: number
  price_minor: number
  can_cancel: boolean
  can_reschedule: boolean
  can_complete: boolean
  can_review: boolean
  review_status?: 'pending' | 'published' | 'hidden'
  client_name?: string
  client_id?: number
}

export interface BookingDraft {
  step: number
  serviceId?: number
  barberId?: number
  day: string
  slot?: Slot
  price?: number
  duration?: number
}
