'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, send, ApiError, EXPIRED } from './api'
import { canEnter } from './permissions'
import type { User, Notice } from './types'
import { emptyLibrary, workspace } from './workspace'

const SESSION = 'tm:session-change'
const UPDATE = 'tm:live-update'
const sessionKey = ['session'] as const

function broadcast(key: string) {
  // Storage is only used as a same-origin event bus. Never store credentials or API data.
  try { localStorage.setItem(key, crypto.randomUUID()) } catch { /* Private browsing can disable storage. */ }
}

function message(error: unknown) {
  return error instanceof Error && /[ء-ي]/.test(error.message)
    ? error.message : 'تعذّر إتمام الطلب. تحقّق من الاتصال ثم أعد المحاولة.'
}

export function useLiveStore() {
  const client = useQueryClient()
  const path = usePathname()
  const internal = !/^\/(?:$|login\/?$|archive(?:\/|$)|about\/?$|subjects\/?$)/.test(path)
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => api<User | null>('/session', { signal }),
    retry: false,
    refetchOnWindowFocus: 'always',
  })
  const account = session.data ?? null
  const enabled = internal && !!account
  const view = useQuery({
    queryKey: ['workspace', account?.id, account?.role, path],
    queryFn: ({ signal }) => workspace(account!, path, signal),
    enabled: enabled && canEnter(path, account!.role),
    retry: false,
    gcTime: 0,
  })
  const notices = useQuery({
    queryKey: ['notifications', account?.id],
    queryFn: ({ signal }) => api<{ items: Notice[]; unread: number }>('/notifications?pageSize=1', { signal }),
    enabled,
    refetchInterval: 5000,
    gcTime: 0,
    retry: false,
  })
  const lastNotice = useRef<{ owner: string; id: string; unread: number } | undefined>(undefined)
  useEffect(() => {
    if (!notices.data || !account) return
    const current = notices.data.items[0]
    const last = lastNotice.current
    const id = current?.id ?? ''
    if (last?.owner === account.id && (id !== last.id || last.unread !== notices.data.unread)) {
      if (current && !current.readAt && id !== last.id)
        toast.info('لديك إشعار جديد', { description: current.message.slice(0, 150) })
      void client.invalidateQueries({ queryKey: ['workspace'] })
    }
    lastNotice.current = { owner: account.id, id, unread: notices.data.unread }
  }, [account, client, notices.data])

  useEffect(() => {
    function expired() {
      client.clear()
      if (internal) {
        const query = new URLSearchParams({ expired: '1', next: path })
        window.location.replace('/login?' + query.toString())
      }
    }
    function sync(event: StorageEvent) {
      if (event.key === SESSION) {
        client.clear()
        window.location.reload()
      }
      if (event.key === UPDATE) void client.invalidateQueries()
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', restore)
    window.addEventListener('storage', sync)
    window.addEventListener(EXPIRED, expired)
    return () => {
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('storage', sync)
      window.removeEventListener(EXPIRED, expired)
    }
  }, [client, internal, path])

  async function login(email: string, password: string) {
    if (busy.current) return false
    busy.current = true
    setPending(true)
    try {
      const { user } = await send<{ user: User }>('/auth/login', 'POST', { email: email.trim(), password })
      client.clear()
      client.setQueryData(sessionKey, user)
      broadcast(SESSION)
      return true
    } finally {
      setPending(false)
      busy.current = false
    }
  }

  async function logout() {
    if (busy.current) return
    busy.current = true
    setPending(true)
    try {
      await send('/auth/logout', 'POST')
      client.clear()
      broadcast(SESSION)
      window.location.replace('/login')
    } catch (error) {
      toast.error(message(error))
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  async function runLive(operation: () => Promise<void>, success?: string) {
    if (!account || busy.current) return false
    busy.current = true
    setPending(true)
    try {
      await operation()
      broadcast(UPDATE)
      await client.invalidateQueries()
      toast.success(success || 'حُفظت التغييرات')
      return true
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) await client.invalidateQueries()
      toast.error(message(error))
      return false
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  const permitted = enabled && canEnter(path, account!.role)
  // A failed background refresh must not unmount an editor or discard selected files.
  const initialFailure = (session.isError && session.data === undefined) ||
    (permitted && view.isError && !view.data)
  const refreshFailed = session.isError || (permitted && view.isError) || (enabled && notices.isError)
  return {
    live: true, account, pending, login, logout, runLive,
    data: view.data ?? emptyLibrary,
    unreadCount: notices.data?.unread,
    refreshFailed: refreshFailed && !initialFailure,
    failed: path !== '/login' && initialFailure,
    ready: path === '/login' || (session.data !== undefined && (!permitted || !!view.data)),
    retry: () => void client.invalidateQueries(),
    commit: async () => { throw new Error('لا يمكن تعديل بيانات المعاينة في الوضع المتصل.') },
    logSearch: () => {}, // Public search logging is performed by Nest.
  }
}
