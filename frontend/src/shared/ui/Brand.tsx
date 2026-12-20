import { Link } from 'react-router'
import { brand } from '../../config/brand'

export function BrandMark() {
  return <span className="brand-mark" aria-hidden="true" />
}

export function BrandLink({ onClick }: { onClick?: () => void }) {
  return <Link to="/" className="wordmark" onClick={onClick} aria-label={`${brand.displayName} — головна`}>
    <BrandMark />
    <span>{brand.displayName}</span>
  </Link>
}
