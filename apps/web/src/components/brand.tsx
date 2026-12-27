import Link from 'next/link'
export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="منصة الطب الأصيل، الرئيسية">
      <svg viewBox="0 0 70 70" width="58" height="58" fill="none" aria-hidden>
        <g stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.3">
          <path d="M9 42V30C9 14 27 11 35 3c8 8 26 11 26 27v12M4 42v13c12 0 23 3 31 10 8-7 19-10 31-10V42" />
          <path d="M11 39q13 1 24 13 11-12 24-13v11q-14 1-24 10-10-9-24-10z" fill="currentColor" />
          <path d="M35 51V27" strokeWidth="2.6" />
          <path
            d="M31 43Q15 40 16 26q12 0 15 17ZM39 42q16-3 15-17-12 0-15 17Z"
            fill="currentColor"
            strokeWidth="1"
          />
        </g>
        <path d="M35 11q-11 10 0 18 11-8 0-18Z" fill="#ae8237" />
        <path d="M18 18l2 3 3 1-3 1-2 3-1-3-3-1 3-1zm34 0 1 3 3 1-3 1-1 3-2-3-3-1 3-1Z" fill="#ae8237" />
      </svg>
      <span>الطبّ الأصيل</span>
    </Link>
  )
}
