import { z } from 'zod'
import { PUBLIC_VISIBLE_STATUS, SourceType, WarningSeverity } from '@traditional-medicine/shared'

// Next serializes props into the public HTML. Project every response, including nested
// fields, so additions to API models are never exposed by default.
const category = z.object({ id: z.uuid(), slug: z.string(), nameAr: z.string() })
const file = z.object({ id: z.uuid(), sizeBytes: z.int().nonnegative(), mimeType: z.string() })
const source = z.object({ id: z.uuid(), type: z.enum(SourceType), title: z.string() })
const record = z.object({
  id: z.uuid(),
  title: z.string(),
  publishedAt: z.iso.datetime(),
  status: z.literal(PUBLIC_VISIBLE_STATUS).optional(),
  region: z.string().nullable(),
  primaryCategory: category,
  isIncomplete: z.boolean(),
  warnings: z.array(z.object({ severity: z.enum(WarningSeverity), text: z.string() })),
})
const pagination = z.object({
  total: z.int().nonnegative(),
  page: z.int().positive(),
  pageSize: z.int().positive().max(100),
})

export const categoriesSchema = z.array(category.extend({
  publishedCount: z.int().nonnegative(),
  parentId: z.uuid().nullable(),
}))
export const sourcesSchema = pagination.extend({
  items: z.array(source),
  selected: source.nullable(),
})
export const cardsSchema = pagination.extend({
  items: z.array(record.extend({ sourceCount: z.int().nonnegative(), summary: z.string() })),
})
export const detailSchema = record.extend({
  description: z.string(),
  subcategory: category.nullable(),
  keywords: z.array(z.string()),
  attachments: z.array(file),
  sources: z.array(source.extend({
    author: z.string().nullable(),
    year: z.number().nullable(),
    url: z.string().nullable(),
    attachments: z.array(file),
  })),
})
