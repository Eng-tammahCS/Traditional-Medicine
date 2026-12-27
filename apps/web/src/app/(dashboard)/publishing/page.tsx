import { ItemBrowser } from '@/features/items/item-browser'

export const metadata = { title: 'النشر والأرشفة' }

export default function Page() {
  return <ItemBrowser mode="publishing" />
}
