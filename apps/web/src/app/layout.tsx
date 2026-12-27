import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import '@fontsource/amiri/400.css'
import '@fontsource/amiri/700.css'
import './globals.css'
import './public.css'
import './home.css'
import './theme.css'
import './controls.css'
import { Providers } from '@/components/providers'
// Run before the body paints, including on the first load of a shared archive link.
const initialTheme = `(function(){
  var saved
  try { saved = localStorage.getItem('tm:theme') } catch {}
  document.documentElement.dataset.theme = saved === 'dark' || saved === 'light'
    ? saved : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
})()`
export const metadata: Metadata = {
  title: { default: 'منصة الطب الأصيل | أرشيف التراث الطبي العربي', template: '%s | منصة الطب الأصيل' },
  description: 'بوابة عربية لتوثيق الموروث الطبي وقراءة مصادره ومخطوطاته ومحاذيره.',
  robots: { index: false, follow: false },
}
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: initialTheme }} />
      </head>
      <body>
        <a className="skip-link" href="#content">
          انتقل إلى المحتوى
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
