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
  return <div className="photo-grid catalog-photos">
    {gallery.map((label, index) => <SheetPhoto key={label} label={label} tile={index + 3} />)}
  </div>
}
