'use client'

import { useState } from 'react'
import { CaretDown, ClockCounterClockwise, Database, DownloadSimple, ListChecks, UserCircle } from '@phosphor-icons/react'
import { toast } from 'sonner'
import { Button, Empty, PageHeader } from '@/components/ui'
import { Select } from '@/components/ui/select'
import { AdminOnly, Confirm, Filters, Records, matches, sizeLabel } from '@/features/management/records'
import styles from '@/features/management/management.module.css'
import { send } from '@/lib/api'
import { date, id, useLibrary } from '@/lib/store'
import type { Library } from '@/lib/types'

function time(iso: string) {
  return new Date(iso).toLocaleTimeString('ar', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'UTC',
  })
}

function subject(data: Library, key: string) {
  return (
    data.items.find((item) => item.id === key)?.title ??
    data.sources.find((source) => source.id === key)?.title ??
    data.categories.find((category) => category.id === key)?.nameAr ??
    data.users.find((user) => user.id === key)?.fullName ??
    (data.backups.some((b) => b.id === key) ? 'نسخة احتياطية' : key)
  )
}

function AuditTrail() {
  const { data } = useLibrary()
  const [query, setQuery] = useState('')
  const [actor, setActor] = useState('')
  const [action, setAction] = useState('')
  const filtered = !!(query || actor || action)
  const reset = () => {
    setQuery('')
    setActor('')
    setAction('')
  }
  const actions = [...new Set(data.logs.map((log) => log.action))]
  const rows = data.logs
    .filter((log) => (!actor || log.actorId === actor) && (!action || log.action === action))
    .map((log) => ({
      ...log,
      subject: subject(data, log.entityId),
      by: log.actorName ?? data.users.find((user) => user.id === log.actorId)?.fullName ?? 'حساب سابق',
    }))
    .filter((log) => matches(query, log.by, log.subject, log.action, log.entityId, log.detail ?? ''))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <section className="panel stack" aria-label="سجل التدقيق">
      <Filters
        label="ابحث باسم المنفّذ أو العملية أو السجل"
        query={query}
        onQuery={setQuery}
        active={filtered}
        reset={reset}
      >
        <Select icon={UserCircle} value={actor} onChange={(e) => setActor(e.target.value)} aria-label="منفّذ العملية">
          <option value="">كل المستخدمين</option>
          {data.users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName}
            </option>
          ))}
        </Select>
        <Select icon={ListChecks} value={action} onChange={(e) => setAction(e.target.value)} aria-label="العملية">
          <option value="">كل العمليات</option>
          {actions.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </Filters>
      <Records
        key={JSON.stringify([query, actor, action])}
        caption="سجل التدقيق"
        rows={rows}
        reset={filtered ? reset : undefined}
        empty={
          <Empty title="لم تُسجّل عمليات بعد" description="ستظهر هنا إجراءات الحسابات والمواد حال تسجيلها." />
        }
        columns={[
          {
            title: 'العملية',
            cell: (log) => (
              <>
                <strong>{log.action}</strong>
                {log.detail && (
                  <details className={styles.caption}>
                    <summary className="disclosure">تفاصيل العملية <CaretDown size={16} aria-hidden /></summary>
                    <p>{log.detail}</p>
                  </details>
                )}
              </>
            ),
          },
          { title: 'المنفّذ', cell: (log) => log.by },
          { title: 'السجل المتأثر', cell: (log) => <bdi>{log.subject}</bdi> },
          {
            title: 'التوقيت العالمي',
            cell: (log) => (
              <time dateTime={log.createdAt}>
                {date(log.createdAt)}
                <span className={styles.caption}>{time(log.createdAt)}</span>
              </time>
            ),
          },
        ]}
      />
    </section>
  )
}

function Backups() {
  const { data, user, pending, commit, live, runLive } = useLibrary()
  const [confirm, setConfirm] = useState(false)
  const action = live ? 'إنشاء نسخة احتياطية' : 'تصدير نسخة محلية'
  async function exportCopy() {
    if (pending || user.role !== 'SYSTEM_ADMIN') return
    if (live) {
      const saved = await runLive(() => send('/backups', 'POST'), 'حُفظت النسخة الاحتياطية على الخادم.')
      if (saved) setConfirm(false)
      return
    }
    const key = id()
    const createdAt = new Date().toISOString()
    const attachmentCount = [...data.sources, ...data.items].reduce(
      (sum, row) => sum + row.attachments.length,
      0,
    )
    try {
      const file = new Blob([JSON.stringify(data)], { type: 'application/json' })
      const url = URL.createObjectURL(file)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'archive-' + createdAt.slice(0, 10) + '-' + key + '.json'
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
      const saved = await commit(
        'تصدير نسخة محلية',
        key,
        (draft) => {
          draft.backups.unshift({ id: key, attachmentCount, createdAt, databaseBytes: file.size })
        },
        'بدأ تنزيل النسخة المحلية',
      )
      if (saved) setConfirm(false)
    } catch {
      toast.error('تعذّر تصدير النسخة. تحقّق من مساحة الجهاز والسماح بالتنزيل.')
    }
  }
  return (
    <section className="panel stack" aria-label="النسخ الاحتياطية">
      <div className={styles.exportHeader}>
        <div>
          <h2>{live ? 'نسخ الخادم' : 'النسخ المحلية'}</h2>
          <p className="muted">
            {live
              ? 'تُحفظ قاعدة البيانات والمرفقات في مجلد محمي على الخادم.'
              : 'يصدّر هذا العرض التجريبي بيانات المتصفح ومرفقاتها إلى ملف JSON على جهازك.'}
          </p>
        </div>
        <Button disabled={pending} onClick={() => setConfirm(true)}>
          {live ? <Database size={19} aria-hidden /> : <DownloadSimple size={19} aria-hidden />}
          {action}
        </Button>
      </div>
      <Records
        caption={live ? 'سجل النسخ الاحتياطية' : 'سجل تصدير النسخ المحلية'}
        rows={data.backups}
        empty={
          <Empty title="لا توجد نسخ احتياطية بعد" description="ستظهر هنا النسخ المكتملة مع تاريخها وحجمها." />
        }
        columns={[
          {
            title: 'التوقيت العالمي',
            cell: (b) => (
              <time dateTime={b.createdAt}>
                {date(b.createdAt)} · {time(b.createdAt)}
              </time>
            ),
          },
          { title: 'معرّف النسخة', cell: (b) => <bdi dir="ltr">{b.id}</bdi> },
          { title: 'المرفقات', cell: (b) => b.attachmentCount.toLocaleString('ar') },
          { title: 'حجم النسخة', cell: (b) => sizeLabel(b.databaseBytes + (b.attachmentBytes ?? 0)) },
        ]}
      />
      {!live && !!data.backups.length && (
        <p className={styles.caption}>يعرض السجل بيانات التصدير فقط. ابحث عن ملفات النسخ في تنزيلات جهازك.</p>
      )}
      {confirm && (
        <Confirm
          title={action}
          action={live ? 'حفظ على الخادم' : 'تنزيل النسخة'}
          onClose={() => setConfirm(false)}
          onConfirm={exportCopy}
          description={live
            ? 'تشمل النسخة الحسابات والمحتوى غير المنشور وسجل التدقيق والمرفقات. قد يستغرق حفظها بعض الوقت.'
            : 'يتضمن الملف بيانات الحسابات والمحتوى غير المنشور والمرفقات وسجل التدقيق. احفظه في مكان آمن على جهازك.'}
        />
      )}
    </section>
  )
}

export default function SettingsPage() {
  const { live } = useLibrary()
  const [tab, setTab] = useState<'audit' | 'backups'>('audit')
  return (
    <AdminOnly>
      <div className="stack">
        <PageHeader
          title="إعدادات النظام"
          description={live
            ? 'راجع سجل العمليات وأنشئ نسخًا احتياطية على الخادم.'
            : 'راجع سجل العمليات واحفظ نسخة محلية من بيانات الأرشيف.'}
        />
        <div className={styles.tabs} role="group" aria-label="أقسام إعدادات النظام">
          <button aria-pressed={tab === 'audit'} onClick={() => setTab('audit')}>
            <ClockCounterClockwise size={19} aria-hidden />
            سجل التدقيق
          </button>
          <button aria-pressed={tab === 'backups'} onClick={() => setTab('backups')}>
            <Database size={19} aria-hidden />
            النسخ الاحتياطية
          </button>
        </div>
        {tab === 'audit' ? <AuditTrail /> : <Backups />}
      </div>
    </AdminOnly>
  )
}
