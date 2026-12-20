import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export function WorkspaceLayout<Section extends string>({ label, items, active, select, children }: {
  label: string
  items: readonly { id: Section; label: string; icon: LucideIcon }[]
  active: Section
  select: (value: Section) => void
  children: ReactNode
}) {
  return <section className="workspace-layout" aria-label={label}>
    <nav className="workspace-sidebar" aria-label={label}>
      {items.map(({ id, label: text, icon: Icon }) => <button type="button" key={id}
        aria-pressed={active === id} onClick={() => select(id)}>
        <Icon className="ui-icon" aria-hidden="true" /> {text}
      </button>)}
    </nav>
    <label className="workspace-select">Розділ кабінету
      <select value={active} onChange={(event) => {
        const item = items.find(({ id }) => id === event.target.value)
        if (item) select(item.id)
      }}>
        {items.map((item) => <option value={item.id} key={item.id}>{item.label}</option>)}
      </select>
    </label>
    <div className="workspace-body appear" key={active}>{children}</div>
  </section>
}
