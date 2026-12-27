'use client'
import { DirectionProvider } from '@radix-ui/react-direction'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { LibraryProvider } from '@/lib/store'
import { ThemeProvider, useTheme } from './theme'
function Notifications() {
  const { mode } = useTheme()
  return (
    <Toaster
      theme={mode}
      dir="rtl"
      position="bottom-left"
      closeButton
      richColors
      toastOptions={{ style: { fontFamily: 'var(--font-sans)', fontSize: '15px' } }}
    />
  )
}
export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient())
  return (
    <DirectionProvider dir="rtl">
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <LibraryProvider>
            {children}
            <Notifications />
          </LibraryProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </DirectionProvider>
  )
}
