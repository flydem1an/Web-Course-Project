import type { Page } from '../api/useResource'

export function Feedback({ error, message, loading }: { error?: string; message?: string; loading?: boolean }) {
  return <>
    {error && <p className="notice notice-error" role="alert">{error}</p>}
    {message && <p className="notice" role="status">{message}</p>}
    {loading && <p className="muted" role="status">Завантаження…</p>}
  </>
}

export function Pagination({ data, change }: { data?: Page<unknown>; change: (page: number) => void }) {
  if (!data || data.total <= data.page_size) return null
  return <nav className="flex flex-wrap items-center gap-3" aria-label="Сторінки списку">
    <button type="button" className="secondary-button" disabled={data.page <= 1} onClick={() => change(data.page - 1)}>Назад</button>
    <span className="muted text-sm">{data.page} / {Math.ceil(data.total / data.page_size)}</span>
    <button type="button" className="secondary-button" disabled={data.page * data.page_size >= data.total}
      onClick={() => change(data.page + 1)}>Далі</button>
  </nav>
}
