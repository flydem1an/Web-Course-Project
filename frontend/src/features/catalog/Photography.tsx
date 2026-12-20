import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'
import type { Barber } from './types'

const gallery = [
  'Текстурована коротка стрижка збоку',
  'Стрижка з плавним переходом збоку',
  'Коротка стрижка з переходом на потилиці',
]

function SheetPhoto({ tile, label }: { tile: number; label: string }) {
  return <div className="sheet-photo" role="img" aria-label={label}
    style={{ backgroundPosition: `${(tile % 3) * 50}% ${tile >= 3 ? 100 : 0}%` }} />
}

export function BarberPhoto({ barber }: { barber: Barber }) {
  const portrait = barber.photo_path?.match(/^\/images\/portfolio\.png#([1-3])$/)
  if (portrait) return <SheetPhoto tile={Number(portrait[1]) - 1} label={`Портрет майстра ${barber.full_name}`} />
  if (barber.photo_path) return <img className="aspect-square w-full object-cover" src={barber.photo_path}
    loading="lazy" alt={`Портрет майстра ${barber.full_name}`} />
  return <div className="barber-initial" aria-hidden="true">{barber.full_name.charAt(0)}</div>
}

export function Gallery() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState(0)

  function move(step: number) {
    setSelected((index) => (index + step + gallery.length) % gallery.length)
  }

  return <>
    <div className="gallery-grid">
      {gallery.map((label, index) => <button className="gallery-photo" type="button" key={label}
        aria-label={`Відкрити фото. ${label}`} onClick={() => { setSelected(index); dialog.current?.showModal() }}>
        <SheetPhoto label={label} tile={index + 3} />
        <span className="gallery-enlarge" aria-hidden="true"><Expand className="ui-icon" /></span>
      </button>)}
    </div>
    <dialog ref={dialog} className="gallery-dialog" aria-label="Фото з галереї"
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close() }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}>
      <div className="gallery-dialog-body">
        <SheetPhoto tile={selected + 3} label={gallery[selected]} />
        <div className="gallery-dialog-controls">
          <button type="button" className="icon-button" aria-label="Попереднє фото" onClick={() => move(-1)}><ChevronLeft className="ui-icon" /></button>
          <p aria-live="polite">{gallery[selected]}</p>
          <button type="button" className="icon-button" aria-label="Наступне фото" onClick={() => move(1)}><ChevronRight className="ui-icon" /></button>
          <button type="button" className="icon-button" aria-label="Закрити фото" onClick={() => dialog.current?.close()} autoFocus><X className="ui-icon" /></button>
        </div>
      </div>
    </dialog>
  </>
}
