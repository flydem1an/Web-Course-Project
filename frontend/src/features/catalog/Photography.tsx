import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'
import { studioPhoto } from '../../config/brand'
import type { Barber } from './types'

const gallery = [
  { label: 'Барбер за роботою', crop: 'scene' },
  { label: 'Оформлення бороди крупним планом', crop: 'beard' },
  { label: 'Крісло барбера', crop: 'chair' },
]

function GalleryFrame({ frame, describe = false }: { frame: typeof gallery[number]; describe?: boolean }) {
  return <div className="gallery-frame" data-crop={frame.crop}>
    <img {...studioPhoto} loading="lazy" alt={describe ? frame.label : ''} />
  </div>
}

export function BarberPhoto({ barber }: { barber: Barber }) {
  const legacy = barber.photo_path?.startsWith('/images/portfolio.png#')
  if (barber.photo_path && !legacy) return <img className="barber-photo" src={barber.photo_path}
    loading="lazy" alt="" />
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
      {gallery.map((frame, index) => <button className="gallery-photo" type="button" key={frame.crop}
        aria-label={`Відкрити фото. ${frame.label}`} onClick={() => { setSelected(index); dialog.current?.showModal() }}>
        <GalleryFrame frame={frame} />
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
      <GalleryFrame frame={gallery[selected]} describe />
      <div className="gallery-dialog-controls">
        <button type="button" className="icon-button" aria-label="Попереднє фото" onClick={() => move(-1)}><ChevronLeft className="ui-icon" /></button>
        <p aria-live="polite">{gallery[selected].label}</p>
        <button type="button" className="icon-button" aria-label="Наступне фото" onClick={() => move(1)}><ChevronRight className="ui-icon" /></button>
        <button type="button" className="icon-button" aria-label="Закрити фото" onClick={() => dialog.current?.close()} autoFocus><X className="ui-icon" /></button>
      </div>
    </dialog>
  </>
}
