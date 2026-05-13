export default function BrandIcon({ label, size = 64, className = '' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id="glyphpdf-paper" x1="14" x2="50" y1="8" y2="56">
          <stop offset="0" stopColor="#f8fbff" />
          <stop offset="1" stopColor="#d7e6ff" />
        </linearGradient>
        <linearGradient id="glyphpdf-mark" x1="18" x2="48" y1="18" y2="46">
          <stop offset="0" stopColor="#60a5fa" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <path
        d="M18 6h21l11 11v39a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z"
        fill="url(#glyphpdf-paper)"
        stroke="#7aa7e8"
        strokeWidth="2.5"
      />
      <path d="M39 6v11h11" fill="none" stroke="#7aa7e8" strokeWidth="2.5" strokeLinejoin="round" />
      <path
        d="M23 40.5 37.5 26a5.2 5.2 0 0 1 7.4 7.4L30.4 47.9 22 50.5l1-10Z"
        fill="url(#glyphpdf-mark)"
      />
      <path
        d="M35.8 27.7 43.2 35.1M23 40.5l7.4 7.4M21 22h12M21 29h8"
        fill="none"
        stroke="#0f172a"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
      />
    </svg>
  )
}
