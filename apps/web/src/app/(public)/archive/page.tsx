import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { Skeleton } from '@/components/ui'
import { CatalogueError, Trail } from '@/components/catalogue'
import { blank } from '@/lib/catalogue'
import { LIVE } from '@/lib/mode'
import { ARCHIVE_SIZE, sourceParams } from '@/lib/public-catalogue'
import { readCards, readCategories, readSources } from '@/lib/public-server'
import ArchiveView from './view'
import './archive.css'
export const metadata = { title: 'الأرشيف المعرفي' }
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

async function PublishedArchive({ searchParams }: Props) {
  const params = await searchParams
  const query = new URLSearchParams()
  for (const key of [...Object.keys(blank), 'page']) {
    const value = params[key]
    if (Array.isArray(value)) return <CatalogueError status={400} />
    if (value) query.set(key, value)
  }
  const [categories, sources, results] = await Promise.all([
    readCategories(),
    readSources(sourceParams(query.get('sourceType') ?? '', query.get('sourceId') ?? '')),
    readCards(new URLSearchParams({ ...Object.fromEntries(query), pageSize: String(ARCHIVE_SIZE) })),
  ])
  if (!results.ok) return <CatalogueError status={results.status} />
  if (!categories.ok) return <CatalogueError status={categories.status} />
  if (!sources.ok) return <CatalogueError status={sources.status} />
  const last = Math.max(1, Math.ceil(results.data.total / ARCHIVE_SIZE))
  if (results.data.page > last) {
    if (last > 1) query.set('page', String(last))
    else query.delete('page')
    redirect('/archive' + (query.size ? '?' + query : ''))
  }
  return (
    <ArchiveView initial={{ categories: categories.data, sources: sources.data, results: results.data }} />
  )
}

export default function Archive({ searchParams }: Props) {
  return (
    <div className="container-page sub-page">
      <Trail current="الأرشيف المعرفي" />
      <h1 className="archive-title">الأرشيف المعرفي</h1>
      <Suspense fallback={<Skeleton />}>
        {LIVE ? <PublishedArchive searchParams={searchParams} /> : <ArchiveView />}
      </Suspense>
    </div>
  )
}
