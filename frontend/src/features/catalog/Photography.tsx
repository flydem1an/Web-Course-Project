import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'
import type { Barber } from './types'

const gallery = [
  { label: 'Текстурований фейд', image: { src: '/images/gallery-textured-fade.jpg', width: 900, height: 600 }, tone: 'grayscale(1) brightness(.8)' },
  { label: 'Помпадур', image: { src: '/images/gallery-pompadour.jpg', width: 900, height: 600 } },
  { label: 'Кучері середньої довжини', image: { src: '/images/gallery-curly.jpg', width: 900, height: 967 }, position: 'center 8%', tone: 'grayscale(1) brightness(1.48) contrast(.88)' },
]

export function BarberPhoto({ barber }: { barber: Barber }) {
  const legacy = barber.photo_path?.startsWith('/images/portfolio.png#')
  if (barber.photo_path && !legacy) return <img className="barber-photo" src={barber.photo_path}
    loading="lazy" alt="" />
  return <div className="barber-initial" aria-hidden="true">{barber.full_name.charAt(0)}</div>
}

export function Gallery() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState(0)
  const photo = gallery[selected]

  function move(step: number) {
    setSelected((index) => (index + step + gallery.length) % gallery.length)
  }

  return <>
    <div className="gallery-grid">
      {gallery.map((frame, index) => <button className="gallery-photo" type="button" key={frame.image.src}
        aria-label={`Відкрити фото. ${frame.label}`} onClick={() => { setSelected(index); dialog.current?.showModal() }}>
        <span className="gallery-figure">
          <img className="gallery-thumb" {...frame.image} style={{ objectPosition: frame.position, filter: frame.tone }} loading="lazy" alt="" />
          <span className="gallery-enlarge" aria-hidden="true"><Expand className="ui-icon" /></span>
        </span>
        <span className="gallery-caption">{frame.label}</span>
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
      <img className="gallery-view" {...photo.image} style={{ filter: photo.tone }} loading="lazy" alt={photo.label} />
      <div className="gallery-dialog-controls">
        <button type="button" className="icon-button" aria-label="Попереднє фото" onClick={() => move(-1)}><ChevronLeft className="ui-icon" /></button>
        <p aria-live="polite">{photo.label}</p>
        <button type="button" className="icon-button" aria-label="Наступне фото" onClick={() => move(1)}><ChevronRight className="ui-icon" /></button>
        <button type="button" className="icon-button" aria-label="Закрити фото" onClick={() => dialog.current?.close()} autoFocus><X className="ui-icon" /></button>
      </div>
    </dialog>
  </>
}
