import { NextResponse, type NextRequest } from 'next/server'
import { LIVE } from './lib/mode'

// A cookie only hints that a session exists. Nest checks the signature, account and role on every request.
export function proxy(request: NextRequest) {
  if (!request.cookies.get(LIVE ? 'tm_session' : 'tm_preview')?.value) {
    const target = new URL('/login', request.url)
    target.searchParams.set('next', request.nextUrl.pathname)
    return NextResponse.redirect(target)
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/items/:path*',
    '/review-queue/:path*',
    '/publishing/:path*',
    '/sources/:path*',
    '/warnings/:path*',
    '/categories/:path*',
    '/users/:path*',
    '/reports/:path*',
    '/settings/:path*',
    '/notifications/:path*',
    '/profile/:path*',
  ],
}
