import { ItemBrowser } from '@/features/items/item-browser'

export const metadata = { title: 'طابور المراجعة' }

export default function Page() {
  return <ItemBrowser mode="review-queue" />
}
