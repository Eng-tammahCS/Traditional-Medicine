import { notFound } from 'next/navigation'
import { CatalogueError } from '@/components/catalogue'
import { LIVE } from '@/lib/mode'
import { readDetail } from '@/lib/public-server'
import RecordView from './view'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props) {
  if (!LIVE) return {}
  const result = await readDetail((await params).id)
  return { title: result.ok ? result.data.title : 'المادة غير متاحة' }
}

export default async function RecordPage({ params }: Props) {
  const { id } = await params
  if (!LIVE) return <RecordView id={id} />
  const result = await readDetail(id)
  if (!result.ok) {
    if (result.status === 404) notFound()
    return <div className="container-page sub-page"><CatalogueError status={result.status} /></div>
  }
  return <RecordView id={id} record={result.data} />
}
