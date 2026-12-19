import { Link } from 'react-router'
import { brand } from '../../config/brand'
import { useResource } from '../../shared/api/useResource'
import { formatPrice } from '../../shared/format'
import { Feedback } from '../../shared/ui/Feedback'
import { BarberPhoto, Gallery } from './Photography'
import type { Barber, Service } from './types'
import { PublicReviews } from '../reviews/Reviews'

const sections = [
  ['services', 'Послуги'], ['barbers', 'Майстри'], ['gallery', 'Галерея'], ['reviews', 'Відгуки'], ['contacts', 'Контакти'],
]

export function HomePage() {
  const services = useResource<Service[]>('/services')
  const barbers = useResource<Barber[]>('/barbers')

  return <>
    <section className="content-width landing-hero">
      <div className="landing-copy">
        <h1>Стрижка<br />з характером</h1>
        <p>Чоловічі стрижки та догляд за бородою у барбершопі {brand.displayName}.</p>
        <Link className="primary-button" to="/booking">Записатися онлайн <span aria-hidden="true">↗</span></Link>
      </div>
      <img className="hero-photo" src="/images/hero.png" fetchPriority="high"
        alt="Майстер підстригає клієнта в барбершопі" />
    </section>

    <section id="services" className="landing-section landing-panel">
      <div className="content-width service-layout">
        <h2>Послуги</h2>
        <div>
          <Feedback error={services.error} loading={services.loading} />
          {services.data?.length === 0 && <p className="muted">Каталог оновлюється.</p>}
          <ul className="service-list">
            {services.data?.map((item) => <li key={item.id}>
              <span><Link className="font-bold hover:text-accent" to="/booking" state={{ presetServiceId: item.id }}>{item.name}</Link>
                <span className="service-description">{item.description}</span></span>
              <span className="muted text-sm">{item.duration_minutes} хв</span>
              <strong className="text-right">{formatPrice(item.price_minor)}</strong>
            </li>)}
          </ul>
        </div>
      </div>
    </section>

    <section id="barbers" className="landing-section content-width">
      <h2>Майстри</h2>
      <Feedback error={barbers.error} loading={barbers.loading} />
      {barbers.data?.length === 0 && <p className="muted">Готуємо профілі майстрів.</p>}
      <div className="photo-grid catalog-photos">
        {barbers.data?.map((barber) => <article className="barber-card" key={barber.id}>
          <BarberPhoto barber={barber} />
          <div><h3>{barber.full_name}</h3><p>{barber.bio}</p></div>
        </article>)}
      </div>
    </section>

    <section id="gallery" className="landing-section landing-panel">
      <div className="content-width"><h2>Галерея</h2><Gallery /></div>
    </section>

    <PublicReviews />

    <section id="contacts" className="landing-section content-width contact-section">
      <h2>Контакти</h2>
      <div>
        {brand.address && <p>{brand.address}</p>}
        {brand.phone && <p><a className="text-link" href={`tel:${brand.phone.replace(/[^+\d]/g, '')}`}>{brand.phone}</a></p>}
        <p>Робочі години залежать від графіка майстра.</p>
        <Link className="text-link" to="/booking">Перевірити доступний час</Link></div>
    </section>

    <footer className="site-footer"><div className="content-width flex flex-wrap items-center justify-between gap-5">
      <Link to="/" className="wordmark">{brand.displayName}<span aria-hidden="true" /></Link>
      <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Розділи сайту">
        {sections.map(([id, label]) => <a className="nav-link" key={id} href={`#${id}`}>{label}</a>)}
      </nav>
    </div></footer>
  </>
}
