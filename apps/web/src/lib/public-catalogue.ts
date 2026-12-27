import type { ApiPage } from './api'
import type { Attachment, Category, Item, Library, Source, Warning } from './types'

type CategoryRef = Pick<Category, 'id' | 'nameAr' | 'slug'>
export type PublicCategory = CategoryRef & { parentId: string | null; publishedCount: number }
export type SourceOption = Pick<Source, 'id' | 'type' | 'title'>
export type PublicSources = ApiPage<SourceOption> & { selected: SourceOption | null }
export type PublicFile = Pick<Attachment, 'id' | 'sizeBytes' | 'mimeType'>
type PublicRecord = Pick<Item, 'id' | 'title' | 'publishedAt' | 'isIncomplete'> & {
  region: string | null
  primaryCategory: CategoryRef | null
  warnings: Pick<Warning, 'severity' | 'text'>[]
}
export type PublicCard = PublicRecord & { sourceCount: number; summary: string }
export type PublicDetail = PublicRecord & {
  description: string
  subcategory: CategoryRef | null
  keywords: string[]
  attachments: PublicFile[]
  sources: (SourceOption & {
    author: string | null
    url: string | null
    year: number | null
    attachments: PublicFile[]
  })[]
}
export type ArchiveData = {
  categories: PublicCategory[]
  sources: PublicSources
  results: ApiPage<PublicCard>
}

export const ARCHIVE_SIZE = 6

export function sourceParams(type: string, selected: string, page = 1) {
  const params = new URLSearchParams({ page: String(page), pageSize: '100' })
  if (type) params.set('sourceType', type)
  if (selected) params.set('selected', selected)
  return params
}

// Only the explicit offline preview converts editor records to catalogue entries.
function previewRecord(data: Library, item: Item): PublicRecord {
  return {
    id: item.id,
    title: item.title,
    region: item.region,
    publishedAt: item.publishedAt,
    isIncomplete: item.isIncomplete,
    primaryCategory: data.categories.find((c) => c.id === item.primaryCategoryId) ?? null,
    warnings: item.warnings.map(({ severity, text }) => ({ severity, text })),
  }
}

export function previewCards(data: Library, rows: Item[]): PublicCard[] {
  return rows.filter((item) => item.status === 'PUBLISHED').map((item) => ({
    ...previewRecord(data, item),
    summary: item.description,
    sourceCount: item.sourceIds.length,
  }))
}

export function previewDetail(data: Library, id: string): PublicDetail | null {
  const item = data.items.find((x) => x.id === id && x.status === 'PUBLISHED')
  if (!item) return null
  return {
    ...previewRecord(data, item),
    keywords: item.keywords,
    description: item.description,
    attachments: item.attachments,
    subcategory: data.categories.find((c) => c.id === item.subcategoryId) ?? null,
    sources: data.sources.filter((s) => item.sourceIds.includes(s.id))
      .map(({ id, title, type, author, url, year, attachments }) =>
        ({ id, title, type, author, url, year, attachments })),
  }
}
