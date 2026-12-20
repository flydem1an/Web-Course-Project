import { useState } from 'react'
import type { FormEvent } from 'react'
import { Star } from 'lucide-react'
import { api } from '../../shared/api/client'
import { useResource } from '../../shared/api/useResource'
import type { Page } from '../../shared/api/useResource'
import { formatVisit } from '../../shared/format'
import { Feedback, Pagination } from '../../shared/ui/Feedback'
import { useAction } from '../../shared/ui/useAction'
import type { Appointment } from '../booking/types'

type Status = 'pending' | 'published' | 'hidden'
const labels: Record<Status, string> = { pending: 'На модерації', published: 'Опубліковано', hidden: 'Приховано' }
interface Review {
  id: number; author_name: string; rating: number; comment: string | null; created_at: string
  status?: Status; appointment_id?: number
}

function ReviewCard({ review }: { review: Review }) {
  return <div className="grid gap-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <strong>{review.author_name}</strong><span className="review-rating" role="img" aria-label={`Оцінка ${review.rating} з 5`}>
        {[1, 2, 3, 4, 5].map((star) => <Star key={star} className="ui-icon" fill={star <= review.rating ? 'currentColor' : 'none'} aria-hidden="true" />)}
      </span>
    </div>
    {review.comment && <p className="break-words whitespace-pre-wrap">{review.comment}</p>}
    <p className="muted text-xs">{formatVisit(review.created_at)}{review.status && ` · ${labels[review.status]}`}</p>
  </div>
}

export function PublicReviews() {
  const result = useResource<Page<Review>>('/reviews?page_size=3')
  return <section id="reviews" className="landing-section landing-panel"><div className="content-width">
    <h2>Відгуки</h2>
    <Feedback error={result.error} loading={result.loading} />
    {result.data?.items.length === 0 && <p className="muted">Опублікованих відгуків поки немає.</p>}
    <div className="photo-grid">
      {result.data?.items.map((review) => <article key={review.id} className="panel"><ReviewCard review={review} /></article>)}
    </div>
  </div></section>
}

export function ReviewsWorkspace({ token, admin = false }: { token: string; admin?: boolean }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('pending')
  const result = useResource<Page<Review>>(admin
    ? `/admin/reviews?page=${page}${status ? `&status=${status}` : ''}` : `/barber/reviews?page=${page}`, token)

  return <div className="grid gap-4">
    <h2 className="workspace-title">Відгуки</h2>
    {admin && <label className="max-w-64">Статус<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
      <option value="">Усі статуси</option>
      {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>}
    <Feedback error={result.error} loading={result.loading} />
    {result.data?.items.length === 0 && <p className="muted">Відгуків за цим фільтром немає.</p>}
    {result.data?.items.map((review) => <article className="panel grid gap-3" key={review.id}>
      <ReviewCard review={review} />
      {admin && <Moderation review={review} token={token} changed={() => { setPage(1); result.refresh() }} />}
    </article>)}
    <Pagination data={result.data} change={setPage} />
  </div>
}

function Moderation({ review, token, changed }: { review: Review; token: string; changed: () => void }) {
  const action = useAction()
  function update(status: 'published' | 'hidden') {
    void action.run(async () => {
      await api(`/admin/reviews/${review.id}`, { token, method: 'PATCH', body: { status } })
      changed()
    }, labels[status])
  }
  return <div>
    <Feedback {...action} />
    <div className="flex flex-wrap gap-2">
      {review.status !== 'published' && <button type="button" className="secondary-button" disabled={action.pending}
        onClick={() => update('published')}>Опублікувати</button>}
      {review.status !== 'hidden' && <button type="button" className="secondary-button" disabled={action.pending}
        onClick={() => update('hidden')}>Приховати</button>}
    </div>
  </div>
}

export function ReviewForm({ item, token, changed }: { item: Appointment; token: string; changed: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const action = useAction()
  if (item.review_status) return <p className="muted text-sm">Відгук · {labels[item.review_status]}</p>
  if (!item.can_review) return null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    void action.run(async () => {
      await api(`/appointments/${item.id}/review`, { token, method: 'POST', body: {
        rating: Number(data.get('rating')), comment: String(data.get('comment')).trim() || null,
      } })
      changed()
    }, 'Відгук надіслано на модерацію.')
  }

  return <div className="grid gap-3">
    <button type="button" className="secondary-button justify-self-start" aria-expanded={expanded}
      onClick={() => setExpanded(!expanded)}>Залишити відгук</button>
    {expanded && <form onSubmit={submit} className="grid gap-2">
      <Feedback {...action} />
      <fieldset className="field-stack" disabled={action.pending}>
        <label className="max-w-45">Оцінка<select name="rating" defaultValue="5">
          {[5, 4, 3, 2, 1].map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <label>Коментар<textarea name="comment" rows={3} maxLength={1000} /></label>
        <button type="submit" className="primary-button justify-self-start">Надіслати відгук</button>
      </fieldset>
    </form>}
  </div>
}
