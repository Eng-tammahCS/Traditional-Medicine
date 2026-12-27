import { NextResponse, type NextRequest } from 'next/server'

// Stage 2 navigation guard. The preview cookie is only a hint, never a server credential.
export function proxy(request: NextRequest) {
  if (!request.cookies.get('tm_preview')?.value) {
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
