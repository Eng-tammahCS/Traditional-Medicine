import type { NextRequest } from 'next/server'
import { serverApiBase } from '@/lib/server-api'
import { LIVE } from '@/lib/mode'

type Context = { params: Promise<{ path: string[] }> }
const noStore = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }

function failure(status: number, message: string) {
  return Response.json({ message }, { status, headers: noStore })
}

// The browser talks to one origin. Never forward arbitrary headers, cookies, hosts or redirects.
async function relay(request: NextRequest, context: Context) {
  const { path } = await context.params
  if (!LIVE || !path.every((s) => /^[\p{L}\p{N}_-]+$/u.test(s)))
    return failure(404, 'المسار غير متاح.')
  const method = request.method
  const write = method === 'POST' || method === 'PATCH'
  const origin = request.headers.get('origin')
  if (write && (!origin || request.headers.get('sec-fetch-site') === 'cross-site' ||
    origin !== (process.env.WEB_ORIGIN || request.nextUrl.origin))) {
    return failure(403, 'مصدر الطلب غير مسموح به.')
  }
  const session = method === 'GET' && path.join('/') === 'session'
  const token = request.cookies.get('tm_session')?.value
  if (session && !token) return Response.json(null, { headers: noStore })
  const target = session ? '/auth/me' : '/' + path.map(encodeURIComponent).join('/')
  const headers = new Headers()
  if (token && path[0] !== 'public' && /^[\w.-]+$/.test(token)) headers.set('cookie', 'tm_session=' + token)
  if (origin && write) headers.set('origin', origin)
  for (const key of ['content-type', 'if-match']) {
    const value = request.headers.get(key)
    if (value) headers.set(key, value)
  }
  try {
    const init: RequestInit & { duplex?: 'half' } = {
      method, headers, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(120000)]),
    }
    if (write && request.body) {
      init.body = request.body
      init.duplex = 'half'
    }
    const result = await fetch(serverApiBase() + target + request.nextUrl.search, init)
    if (session && result.status === 401) {
      await result.body?.cancel()
      return Response.json(null, { headers: noStore })
    }
    const responseHeaders = new Headers(noStore)
    for (const key of ['content-type', 'content-disposition', 'set-cookie']) {
      const value = result.headers.get(key)
      if (value) responseHeaders.set(key, value)
    }
    return new Response(result.body, { status: result.status, headers: responseHeaders })
  } catch {
    return failure(503, 'تعذّر الاتصال بخادم المنصة. أعد المحاولة بعد قليل.')
  }
}

export { relay as GET, relay as POST, relay as PATCH }
