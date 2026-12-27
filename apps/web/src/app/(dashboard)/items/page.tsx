import { ItemBrowser } from '@/features/items/item-browser'

export const metadata = { title: 'المواد المعرفية' }

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams
  return <ItemBrowser key={status} mode="items" initialStatus={status} />
}
