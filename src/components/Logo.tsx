import { Link } from 'react-router-dom'
import logo from '../assets/logo.jpeg'

/**
 * The "P" mark, cropped out of logo.jpeg. The tile uses the paper colour,
 * which matches the JPEG background, so the crop blends in.
 */
export function BrandMark({ className = 'size-9' }: { className?: string }) {
  return (
    <span className={`relative inline-block shrink-0 overflow-hidden rounded-md bg-paper ${className}`} aria-hidden="true">
      <img
        src={logo}
        alt=""
        width={1600}
        height={1600}
        className="absolute max-w-none"
        style={{ width: '266.7%', left: '-85.3%', top: '-55.8%' }}
      />
    </span>
  )
}

/** Mark + "padhAI" wordmark, linking home. */
export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 rounded-md" aria-label="padhAI home">
      <BrandMark className={size === 'lg' ? 'size-11' : 'size-9'} />
      <span className={`font-semibold tracking-tight ${size === 'lg' ? 'text-2xl' : 'text-xl'}`}>
        padh<span className="text-brand-400">AI</span>
      </span>
    </Link>
  )
}

/** The full logo image, for light (paper) surfaces only. */
export function FullLogo({ className = 'size-32' }: { className?: string }) {
  return <img src={logo} alt="padhAI, AI lecture assistant" width={1600} height={1600} className={className} />
}
