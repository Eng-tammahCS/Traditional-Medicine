'use client'
import { DirectionProvider } from '@radix-ui/react-direction'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { LibraryProvider } from '@/lib/store'
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient())
  return (
    <DirectionProvider dir="rtl">
      <QueryClientProvider client={client}>
        <LibraryProvider>
          {children}
          <Toaster
            dir="rtl"
            position="bottom-left"
            closeButton
            richColors
            toastOptions={{ style: { fontFamily: 'var(--font-sans)', fontSize: '15px' } }}
          />
        </LibraryProvider>
      </QueryClientProvider>
    </DirectionProvider>
  )
}
