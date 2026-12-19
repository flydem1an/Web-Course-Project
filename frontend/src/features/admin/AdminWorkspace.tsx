import { useAuth } from '../auth/session'
import { BarbersAdmin, ServicesAdmin } from './CatalogAdmin'
import { ScheduleAdmin } from './ScheduleAdmin'
import { useState } from 'react'

const tabs = { services: 'Послуги', barbers: 'Майстри', schedule: 'Графіки' } as const
type Tab = keyof typeof tabs

export function AdminWorkspace() {
  const { token } = useAuth()
  const [tab, setTab] = useState<Tab>('services')
  if (!token) return null

  return <section className="content-width workspace" aria-label="Управління барбершопом">
    <nav className="workspace-nav" aria-label="Розділи адміністратора">
      {(Object.keys(tabs) as Tab[]).map((key) => <button type="button" key={key} className="secondary-button"
        aria-pressed={tab === key} onClick={() => setTab(key)}>{tabs[key]}</button>)}
    </nav>
    {tab === 'services' && <ServicesAdmin token={token} />}
    {tab === 'barbers' && <BarbersAdmin token={token} />}
    {tab === 'schedule' && <ScheduleAdmin token={token} />}
  </section>
}
