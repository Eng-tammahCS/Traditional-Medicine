'use client'
import { Failure } from '@/components/ui'
export default function ErrorBoundary({ reset }: { reset: () => void }) {
  return (
    <main id="content">
      <Failure retry={reset} />
    </main>
  )
}
