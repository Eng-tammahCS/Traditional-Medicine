import { normalizeArabicText } from '@traditional-medicine/shared'
import type { Library, Item } from './types'
export type Filters = Record<
  | 'q'
  | 'keyword'
  | 'categoryId'
  | 'subcategoryId'
  | 'region'
  | 'sourceType'
  | 'sourceId'
  | 'from'
  | 'to'
  | 'sort',
  string
>
export const blank: Filters = {
  q: '',
  keyword: '',
  categoryId: '',
  subcategoryId: '',
  region: '',
  sourceType: '',
  sourceId: '',
  from: '',
  to: '',
  sort: 'newest',
}
export function published(items: Item[]) {
  return items
    .filter((item) => item.status === 'PUBLISHED')
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
}
export function publicResults(data: Library, filters: Filters) {
  const { q, keyword, categoryId, subcategoryId, sourceId, sourceType, region, from, to, sort } = filters
  const matched = (value: string, part: string) =>
    normalizeArabicText(value).includes(normalizeArabicText(part))
  const rows = published(data.items).filter((item) => {
    if (categoryId && categoryId !== item.primaryCategoryId && categoryId !== item.subcategoryId) return false
    if (subcategoryId && subcategoryId !== item.subcategoryId) return false
    if (region && !matched(item.region, region)) return false
    if (q && ![item.title, item.description, ...item.keywords].some((value) => matched(value, q)))
      return false
    if (keyword && !item.keywords.some((value) => matched(value, keyword))) return false
    const day = item.createdAt.slice(0, 10)
    if ((from && day < from) || (to && day > to)) return false
    if (
      (sourceType || sourceId) &&
      !data.sources.some(
        (s) =>
          item.sourceIds.includes(s.id) &&
          (!sourceId || s.id === sourceId) &&
          (!sourceType || s.type === sourceType),
      )
    )
      return false
    return true
  })
  return sort === 'oldest'
    ? rows.reverse()
    : sort === 'title'
      ? rows.sort((a, b) => a.title.localeCompare(b.title, 'ar'))
      : rows
}
export function amount(n: number) {
  return n === 1
    ? 'مادة واحدة'
    : n === 2
      ? 'مادتان'
      : new Intl.NumberFormat('ar-EG').format(n) + (n >= 3 && n <= 10 ? ' مواد' : ' مادة')
}
