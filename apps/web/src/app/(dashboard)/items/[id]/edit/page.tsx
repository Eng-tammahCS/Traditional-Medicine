import { ItemEditor } from '@/features/items/item-editor'

export const metadata = { title: 'تعديل المادة' }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ItemEditor itemId={(await params).id} />
}
