import { Link } from 'react-router'
import { ArrowDown, ArrowUpRight } from 'lucide-react'
import { brand } from '../../config/brand'
import { useResource } from '../../shared/api/useResource'
import { formatPrice } from '../../shared/format'
import { Feedback } from '../../shared/ui/Feedback'
import { BarberPhoto, Gallery } from './Photography'
import type { Barber, Service } from './types'
import { PublicReviews } from '../reviews/Reviews'
import { BrandLink } from '../../shared/ui/Brand'

export const homeSections = [
  ['services', 'Послуги'], ['barbers', 'Майстри'], ['gallery', 'Галерея'], ['reviews', 'Відгуки'], ['contacts', 'Контакти'],
]

export function HomePage() {
  const services = useResource<Service[]>('/services')
  const barbers = useResource<Barber[]>('/barbers')

  return <>
    <section className="landing-hero">
      <div className="content-width hero-layout">
        <div className="landing-copy">
          <h1>Чітка форма.<br />Свій стиль.</h1>
          <p>Чоловічі стрижки та догляд за бородою в {brand.displayName}.</p>
          <div className="hero-actions">
            <Link className="primary-button" to="/booking">Записатися онлайн <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>
            <a className="hero-link" href="#services">Послуги й ціни <ArrowDown className="ui-icon" aria-hidden="true" /></a>
          </div>
        </div>
        <div className="hero-visual">
          <img className="hero-photo" src="/images/hero.jpg" width={1536} height={1024} fetchPriority="high" alt="Барбер машинкою підстригає клієнта" />
        </div>
      </div>
    </section>

    <section id="services" className="landing-section landing-panel">
      <div className="content-width service-layout">
        <h2>Послуги</h2>
        <div>
          <Feedback error={services.error} loading={services.loading} />
          {services.data?.length === 0 && <p className="muted">Послуги поки недоступні.</p>}
          <ul className="service-list">
            {services.data?.map((item) => <li key={item.id}>
              <Link className="service-link" to="/booking" state={{ presetServiceId: item.id }}>
                <span className="service-info"><strong>{item.name}</strong><span className="service-description">{item.description}</span></span>
                <span className="service-duration">{item.duration_minutes} хв</span>
                <strong className="service-price">{formatPrice(item.price_minor)}</strong>
                <ArrowUpRight className="ui-icon service-arrow" aria-hidden="true" />
              </Link>
            </li>)}
          </ul>
        </div>
      </div>
    </section>

    <section id="barbers" className="landing-section content-width">
      <h2>Майстри</h2>
      <Feedback error={barbers.error} loading={barbers.loading} />
      {barbers.data?.length === 0 && <p className="muted">Доступних майстрів поки немає.</p>}
      <div className="photo-grid team-grid">
        {barbers.data?.map((barber) => <article className="barber-card" key={barber.id}>
          <BarberPhoto barber={barber} />
          <div className="barber-caption"><h3>{barber.full_name}</h3><p>{barber.bio}</p></div>
        </article>)}
      </div>
    </section>

    <section id="gallery" className="landing-section gallery-section">
      <div className="content-width"><h2>Галерея</h2><Gallery /></div>
    </section>

    <PublicReviews />

    <section id="contacts" className="landing-section content-width contact-section">
      <h2>Контакти</h2>
      <div>
        {brand.address && <p>{brand.address}</p>}
        {brand.phone && <p><a className="text-link" href={`tel:${brand.phone.replace(/[^+\d]/g, '')}`}>{brand.phone}</a></p>}
        <p>Робочі години за графіком майстрів</p>
        <Link className="secondary-button" to="/booking">Перевірити доступний час <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>
      </div>
    </section>

    <footer className="site-footer"><div className="content-width footer-inner">
      <BrandLink />
      <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Розділи сайту">
        {homeSections.map(([id, label]) => <a className="nav-link" key={id} href={`#${id}`}>{label}</a>)}
      </nav>
    </div></footer>
  </>
}
