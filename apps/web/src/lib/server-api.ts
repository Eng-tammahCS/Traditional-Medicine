import 'server-only'

export function serverApiBase() {
  const base = new URL(process.env.API_INTERNAL_URL || 'http://127.0.0.1:4000/api/v1')
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash)
    throw new Error('تحقق من إعداد عنوان الخادم.')
  return base.href.replace(/\/+$/, '')
}
