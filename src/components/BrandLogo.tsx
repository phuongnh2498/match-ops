import Link from 'next/link'

export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#1C1C1C" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
      <rect
        x="13"
        y="18"
        width="22"
        height="28"
        rx="5"
        fill="#FFFFFF"
        fillOpacity="0.16"
        stroke="#FFFFFF"
        strokeOpacity="0.32"
        strokeWidth="1.5"
      />
      <rect
        x="21"
        y="14"
        width="22"
        height="28"
        rx="5"
        fill="#FFFFFF"
        fillOpacity="0.28"
        stroke="#FFFFFF"
        strokeOpacity="0.52"
        strokeWidth="1.5"
      />
      <rect x="29" y="20" width="22" height="28" rx="5" fill="#FFFFFF" />
      <path
        d="M35.5 34.5L38.8 37.8L45.5 30.5"
        stroke="#0B0B0B"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="49" cy="17" r="5" fill="#10B981" />
    </svg>
  )
}

export function BrandLogo({
  href = '/',
  compact = false,
}: {
  href?: string
  compact?: boolean
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 group">
      <BrandMark size={compact ? 22 : 26} />
      <span className="text-[15px] font-bold tracking-tight text-white transition group-hover:opacity-80">
        MatchOps
      </span>
    </Link>
  )
}
