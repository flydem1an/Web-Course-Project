export interface Service {
  id: number
  name: string
  description: string
  price_minor: number
  duration_minutes: number
}

export interface AdminService extends Service { is_active: boolean }

export interface Barber {
  id: number
  full_name: string
  bio: string
  photo_path: string | null
}

export interface AdminBarber extends Barber { is_active: boolean; service_ids: number[] }
export interface WorkInterval { work_date: string; starts_at: string; ends_at: string }
