import { ItemDetails } from '@/features/items/item-details'

export const metadata = { title: 'تفاصيل المادة' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ItemDetails itemId={(await params).id} />
}
