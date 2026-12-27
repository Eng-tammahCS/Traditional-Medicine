import { ItemBrowser } from '@/features/items/item-browser'

export const metadata = { title: 'محاذير السلامة' }

export default function Page() {
  return <ItemBrowser mode="warnings" />
}
