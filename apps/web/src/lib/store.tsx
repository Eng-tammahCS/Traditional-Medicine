'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { get, set, update } from 'idb-keyval'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { initialLibrary } from './seed'
import { LIVE } from './mode'
import { useLiveStore } from './live-store'
import { emptyLibrary } from './workspace'
import type { Attachment, Library, User } from './types'
import { demoAccounts } from './permissions'

const key = 'tm:library:2'
const sessionKey = 'tm:preview'
export const id = () => crypto.randomUUID()
export const date = (iso: string) =>
  new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso))
const initial = LIVE ? emptyLibrary : initialLibrary()
type Recipe = (draft: Library) => void
type Store = {
  live: boolean
  unreadCount?: number
  refreshFailed?: boolean
  runLive: (operation: () => Promise<void>, success?: string) => Promise<boolean>
  data: Library
  account: User | null
  ready: boolean
  failed: boolean
  retry: () => void
  commit: (
    action: string, entityId: string, recipe: Recipe, success?: string, detail?: string,
  ) => Promise<boolean>
  login: (email: string, password: string) => Promise<boolean>
  logout: () => void
  pending: boolean
  logSearch: (term: string) => void
}
const Context = createContext<Store | null>(null)
export function usePreview() {
  const value = useContext(Context)
  if (!value) throw Error('يلزم تهيئة سياق المنصة')
  return value
}
export function useLibrary() {
  const context = usePreview()
  if (!context.account) throw Error('الجلسة غير متاحة، سجّل الدخول مجددًا.')
  return { ...context, user: context.account }
}

async function verifier(password: string, salt: string) {
  const bytes = new TextEncoder()
  const raw = await crypto.subtle.importKey('raw', bytes.encode(password), 'PBKDF2', false, ['deriveBits'])
  const hash = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: bytes.encode(salt), iterations: 600000, hash: 'SHA-256' },
    raw,
    256,
  )
  return Array.from(new Uint8Array(hash)).join('.')
}
export const demoPassword = 'Archive2026!'
export async function setPassword(userId: string, password: string) {
  const salt = id()
  await set('tm:access:' + userId, { salt, hash: await verifier(password, salt) })
}
export async function checkPassword(userId: string, password: string) {
  const value = await get<{ salt: string; hash: string }>('tm:access:' + userId)
  if (!value) return demoAccounts.some((account) => account === userId) && password === demoPassword
  return (await verifier(password, value.salt)) === value.hash
}

async function validatePreviewFile(file: File): Promise<void> {
  if (!file.size || file.size > 15 * 1024 * 1024) throw Error('اختر ملفًا غير فارغ لا يتجاوز 15 ميغابايت.')
  const start = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const valid = [
    ['image/jpeg', /\.jpe?g$/i, [255, 216, 255]],
    ['image/png', /\.png$/i, [137, 80, 78, 71, 13, 10, 26, 10]],
    ['application/pdf', /\.pdf$/i, [37, 80, 68, 70, 45]],
  ] as const
  if (
    !valid.some(
      ([mime, ext, signature]) =>
        mime === file.type && ext.test(file.name) && signature.every((v, i) => v === start[i]),
    )
  ) {
    throw Error('تحقق من محتوى الملف وامتداده. الصيغ المتاحة هي PDF وJPEG وPNG.')
  }
}

export async function readFile(file: File): Promise<Attachment> {
  await validatePreviewFile(file)
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('تعذرت قراءة المرفق. أعد اختياره.'))
    reader.readAsDataURL(file)
  })
  return { id: id(), originalName: file.name, sizeBytes: file.size, mimeType: file.type, url }
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (
        event.key !== '/' ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        document.querySelector('[role="dialog"]') ||
        (event.target instanceof HTMLElement &&
          event.target.closest('textarea,input,select,[contenteditable]'))
      )
        return
      const field = Array.from(document.querySelectorAll<HTMLInputElement>('input[type=search]')).find(
        (el) => el.getClientRects().length,
      )
      if (field) {
        event.preventDefault()
        field.focus()
        field.select()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])
  return LIVE ? <Connected>{children}</Connected> : <Preview>{children}</Preview>
}

function Connected({ children }: { children: ReactNode }) {
  const store = useLiveStore()
  return <Context.Provider value={store}>{children}</Context.Provider>
}

function Preview({ children }: { children: ReactNode }) {
  const router = useRouter()
  const client = useQueryClient()
  const [session, setSession] = useState<string | null | undefined>(undefined)
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const query = useQuery({
    queryKey: [key],
    queryFn: async () => (await get<Library>(key)) ?? initial,
    retry: false,
    refetchOnWindowFocus: true,
  })
  const data = query.data ?? initial
  const account = data.users.find((user) => user.isActive && user.id === session) ?? null
  function saveSession(value: string | null) {
    document.cookie =
      'tm_preview=' + (value ? '1' : '') + '; Path=/; SameSite=Strict' + (value ? '' : '; Max-Age=0')
    if (value) localStorage.setItem(sessionKey, value)
    else localStorage.removeItem(sessionKey)
    setSession(value)
  }
  useEffect(() => {
    const sync = () => {
      try {
        setSession(
          document.cookie.split('; ').includes('tm_preview=1') ? localStorage.getItem(sessionKey) : null,
        )
      } catch {
        setSession(null)
      }
      void client.invalidateQueries({ queryKey: [key] })
    }
    sync()
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [client])
  async function write(recipe: Recipe) {
    let saved: Library | undefined
    await update<Library>(key, (current) => {
      const draft = current ?? structuredClone(initial)
      recipe(draft)
      saved = draft
      return draft
    })
    client.setQueryData([key], saved)
    localStorage.setItem('tm:updated', id())
  }
  async function commit(action: string, entityId: string, recipe: Recipe, success?: string, detail?: string) {
    if (busy.current || !account) return false
    busy.current = true
    setPending(true)
    try {
      await write((draft) => {
        const actor = draft.users.find((u) => u.id === account.id)
        if (localStorage.getItem(sessionKey) !== account.id || !actor?.isActive || actor.role !== account.role)
          throw Error('تغيّرت الجلسة أو صلاحيات الحساب. أعد تسجيل الدخول.')
        const actorName = actor.fullName
        recipe(draft)
        draft.logs.unshift({
          id: id(),
          actorId: account.id,
          actorName,
          detail: detail?.trim() || undefined,
          createdAt: new Date().toISOString(),
          action,
          entityId,
        })
      })
      toast.success(success || 'حُفظت التغييرات')
      return true
    } catch (err) {
      toast.error(
        err instanceof Error && /[ء-ي]/.test(err.message)
          ? err.message
          : 'تعذّر حفظ التغيير في المتصفح. تحقق من مساحة التخزين وحاول مجددًا.',
      )
      return false
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  async function login(email: string, password: string) {
    if (busy.current) return false
    busy.current = true
    setPending(true)
    try {
      const current = data.users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.isActive,
      )
      if (!current || !(await checkPassword(current.id, password))) return false
      await write((draft) => {
        const actor = draft.users.find((u) => u.id === current.id)
        if (!actor?.isActive || actor.email !== current.email || actor.role !== current.role)
          throw Error('تغيّرت بيانات الحساب. أعد تسجيل الدخول.')
        draft.logs.unshift({
          id: id(),
          actorId: current.id,
          actorName: actor.fullName,
          createdAt: new Date().toISOString(),
          action: 'تسجيل الدخول',
          entityId: current.id,
        })
      })
      saveSession(current.id)
      return true
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  function logout() {
    saveSession(null)
    router.replace('/login')
    if (account) {
      void write((draft) => {
        draft.logs.unshift({
          id: id(),
          actorId: account.id,
          actorName: account.fullName,
          createdAt: new Date().toISOString(),
          action: 'تسجيل الخروج',
          entityId: account.id,
        })
      }).catch(() => toast.warning('انتهت الجلسة وتعذّر تسجيل الخروج في سجل التدقيق.'))
    }
  }
  function logSearch(term: string) {
    if (term.trim())
      void write((d) => {
        d.searches.unshift(term.trim().slice(0, 200))
      }).catch(() => {})
  }
  return (
    <Context.Provider
      value={{
        live: false,
        runLive: async () => false,
        data,
        account,
        commit,
        login,
        logout,
        pending,
        logSearch,
        ready: session !== undefined && query.isSuccess,
        failed: query.isError,
        retry: () => void query.refetch(),
      }}
    >
      {children}
    </Context.Provider>
  )
}
