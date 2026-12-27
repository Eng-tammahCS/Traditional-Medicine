export const API_BASE = '/api/v1'
export const EXPIRED = 'tm:session-expired'

export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

const fieldNames: Record<string, string> = {
  email: 'البريد الإلكتروني', password: 'كلمة المرور', fullName: 'الاسم',
  currentPassword: 'كلمة المرور الحالية', newPassword: 'كلمة المرور الجديدة',
  title: 'العنوان', description: 'الوصف', nameAr: 'الاسم بالعربية', slug: 'المعرّف',
  region: 'المنطقة', sourceIds: 'المصادر', keywords: 'الكلمات المفتاحية', year: 'السنة',
  primaryCategoryId: 'التصنيف الرئيسي', subcategoryId: 'التصنيف الفرعي', url: 'الرابط',
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const timeout = AbortSignal.timeout(path === '/backups' || init.body instanceof FormData ? 120000 : 20000)
  try {
    const res = await fetch(API_BASE + path, {
      ...init, cache: 'no-store', credentials: 'same-origin',
      signal: init.signal ? AbortSignal.any([timeout, init.signal]) : timeout,
    })
    if (res.status === 204) return undefined as T
    const result = await res.json().catch(() => null)
    if (!res.ok) {
      if (res.status === 401 && !path.startsWith('/public/') && path !== '/auth/login' && path !== '/auth/me') {
        window.dispatchEvent(new Event(EXPIRED))
      }
      const fields = Array.isArray(result?.fields)
        ? result.fields.map((v: { field: string }) => fieldNames[v.field]).filter(Boolean) : []
      const message = fields.length ? 'تحقّق من ' + fields.join('، ') + '.'
        : result?.message || (res.status === 413 ? 'حجم الملف أكبر من المسموح.' : 'تعذّر إتمام العملية. حاول مجددًا.')
      throw new ApiError(res.status, message)
    }
    if (result === null && path !== '/session') throw new ApiError(502, 'تعذّر قراءة ردّ الخادم.')
    return result as T
  } catch (error) {
    if (error instanceof ApiError || init.signal?.aborted) throw error
    throw new ApiError(0, timeout.aborted
      ? 'انتهت مهلة الاتصال. تحقّق من حالة العملية قبل تكرارها.'
      : 'تعذّر الاتصال بالخادم. تحقّق من الشبكة وحاول مجددًا.')
  }
}

export function send<T = void>(path: string, method: 'POST' | 'PATCH', body?: unknown, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  return api<T>(path, { ...init, method, headers, body: JSON.stringify(body) })
}

export type ApiPage<T> = { items: T[]; pageSize: number; page: number; total: number }

// Internal pickers and cross-page filters need the full set allowed by the current role.
export async function allPages<T>(path: string, signal?: AbortSignal): Promise<T[]> {
  const records: T[] = []
  const joiner = path.includes('?') ? '&' : '?'
  for (let page = 1; ; page++) {
    const result = await api<ApiPage<T>>(path + joiner + 'pageSize=100&page=' + page, { signal })
    if (result.page !== page || !Array.isArray(result.items)) throw new ApiError(502, 'بيانات الصفحة غير متاحة.')
    records.push(...result.items)
    if (page * result.pageSize >= result.total || !result.items.length) return records
  }
}
