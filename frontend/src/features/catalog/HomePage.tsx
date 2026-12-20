import { Link } from 'react-router'
import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react'
import { brand } from '../../config/brand'
import { useResource } from '../../shared/api/useResource'
import { formatPrice } from '../../shared/format'
import { Feedback } from '../../shared/ui/Feedback'
import { BarberPhoto, Gallery } from './Photography'
import type { Barber, Service } from './types'
import { PublicReviews } from '../reviews/Reviews'
import { BrandLink } from '../../shared/ui/Brand'

const homeSections = [
  ['services', 'Послуги'], ['barbers', 'Майстри'], ['gallery', 'Галерея'], ['reviews', 'Відгуки'], ['contacts', 'Контакти'],
]

export function SectionLinks({ onSelect }: { onSelect?: () => void }) {
  return homeSections.map(([id, label]) => <a href={`#${id}`} key={id} onClick={onSelect}>{label}</a>)
}

export function HomePage() {
  const services = useResource<Service[]>('/services')
  const barbers = useResource<Barber[]>('/barbers')

  return <>
    <section className="landing-hero" aria-labelledby="landing-title">
      <img className="hero-photo" src="/images/hero.jpg" width={1536} height={1024} fetchPriority="high" alt="Барбер машинкою підстригає клієнта" />
      <div className="content-width hero-layout">
        <div className="landing-copy">
          <h1 id="landing-title">Стрижка<br />й борода</h1>
          <div className="hero-actions">
            <Link className="primary-button hero-booking" to="/booking">Записатися онлайн <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>
            <a className="hero-link" href="#services">Послуги й ціни <ArrowDown className="ui-icon" aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </section>

    <section id="services" className="landing-section services-section" tabIndex={-1}>
      <div className="content-width">
        <h2>Послуги й ціни</h2>
        <Feedback error={services.error} loading={services.loading} />
        {services.data?.length === 0 && <p className="muted">Послуги поки недоступні.</p>}
        <ul className="service-list">
          {services.data?.map((item) => <li key={item.id}>
            <Link className="service-link" to="/booking" state={{ presetServiceId: item.id }}>
              <h3>{item.name}</h3>
              <strong className="service-price">{formatPrice(item.price_minor)}</strong>
              {item.description && <p className="service-description">{item.description}</p>}
              <span className="service-duration">{item.duration_minutes} хв</span>
              <span className="service-arrow" aria-hidden="true"><ArrowUpRight className="ui-icon" /></span>
            </Link>
          </li>)}
        </ul>
      </div>
    </section>

    <section id="barbers" className="landing-section content-width" tabIndex={-1}>
      <h2>Майстри</h2>
      <Feedback error={barbers.error} loading={barbers.loading} />
      {barbers.data?.length === 0 && <p className="muted">Доступних майстрів поки немає.</p>}
      <div className="team-grid">
        {barbers.data?.map((barber) => <article className="team-member" key={barber.id}>
          <div className="team-portrait"><BarberPhoto barber={barber} /></div>
          <h3>{barber.full_name}</h3>
          {barber.bio && <p>{barber.bio}</p>}
        </article>)}
      </div>
    </section>

    <section id="gallery" className="landing-section gallery-section" tabIndex={-1}>
      <div className="content-width"><h2>Галерея</h2><Gallery /></div>
    </section>

    <PublicReviews />
  </>
}

export function HomeFooter() {
  return <footer className="site-footer">
    <section id="contacts" className="content-width contact-section" tabIndex={-1}>
      <h2>Контакти</h2>
      <div className="contact-details">
        {brand.address && <p>{brand.address}</p>}
        {brand.phone && <p><a className="text-link" href={`tel:${brand.phone.replace(/[^+\d]/g, '')}`}>{brand.phone}</a></p>}
        <p>Робочі години за графіком майстрів</p>
      </div>
      <Link className="footer-booking" to="/booking">Обрати час <ArrowUpRight className="ui-icon" aria-hidden="true" /></Link>
    </section>
    <div className="content-width footer-inner">
      <BrandLink />
      <nav className="footer-nav" aria-label="Розділи сайту">
        <SectionLinks />
      </nav>
      <a className="footer-top" href="#site-top">До початку <ArrowUp className="ui-icon" aria-hidden="true" /></a>
    </div>
  </footer>
}
