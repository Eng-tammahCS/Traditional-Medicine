import 'server-only'
import { cache } from 'react'
import type { ZodType } from 'zod'
import { serverApiBase } from './server-api'
import { LIVE } from './mode'
import { cardsSchema, categoriesSchema, detailSchema, sourcesSchema } from './public-schema'
import type { ApiPage } from './api'
import type { PublicCard, PublicCategory, PublicDetail, PublicSources } from './public-catalogue'

type Result<T> = { ok: true; data: T } | { ok: false; status: number }

// Issue anonymous, uncached reads even when a staff member visits the public portal.
async function read<T>(path: string, schema: ZodType<T>): Promise<Result<T>> {
  try {
    const response = await fetch(serverApiBase() + '/public/' + path, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    })
    if (!response.ok) return { ok: false, status: response.status }
    const result = schema.safeParse(await response.json())
    return result.success ? { ok: true, data: result.data } : { ok: false, status: 502 }
  } catch {
    return { ok: false, status: 503 }
  }
}

export const readCategories = () => read<PublicCategory[]>('categories', categoriesSchema)
export const readCards = (query: URLSearchParams) => read<ApiPage<PublicCard>>('items?' + query, cardsSchema)
export const readSources = (query: URLSearchParams) => read<PublicSources>('sources?' + query, sourcesSchema)
export const readDetail = cache(async (id: string): Promise<Result<PublicDetail>> => {
  if (!LIVE || !/^[\p{L}\p{N}_-]{1,255}$/u.test(id)) return { ok: false, status: 404 }
  return read<PublicDetail>('items/' + encodeURIComponent(id), detailSchema)
})
