'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  BookOpenText, Books, Eye, FileMagnifyingGlass, FolderSimple, FunnelSimple,
  ListChecks, MapPin, PencilSimple, Plus, ShieldWarning, SquaresFour, Warning,
} from '@phosphor-icons/react'
import { Button, Empty, PageHeader, StatusBadge } from '@/components/ui'
import { Select } from '@/components/ui/select'
import { Filters, Records, matches } from '@/features/management/records'
import { date, useLibrary } from '@/lib/store'
import {
  ITEM_STATUS_LABELS_AR,
  SOURCE_TYPE_LABELS_AR,
  WARNING_SEVERITY_LABELS_AR,
  type Item,
  type Status,
} from '@/lib/types'
import { editable, person, reviewed, visible, writer } from './rules'
import styles from './items.module.css'

const screens = {
  items: ['المواد المعرفية', 'تتبّع التوثيق والمراجعة والنشر لكل مادة.'],
  'review-queue': [
    'طابور المراجعة',
    'افحص الإسناد والصياغة والمحاذير قبل تسجيل القرار. تظهر أقدم الطلبات أولًا.',
  ],
  publishing: ['النشر والأرشفة', 'تبقى المواد المعتمدة داخلية إلى أن ينشرها مدير المحتوى.'],
  warnings: ['محاذير السلامة', 'راجع التنبيهات وحدّد المواد التي تنقصها معلومات.'],
}
const statuses = Object.keys(ITEM_STATUS_LABELS_AR) as Status[]
const publicationOrder = ['APPROVED', 'PUBLISHED', 'ARCHIVED']
const pristine = { q: '', category: '', status: '', type: '', source: '', region: '', safety: '' }
const filterIcons = {
  category: FolderSimple,
  status: ListChecks,
  type: Books,
  source: BookOpenText,
  region: MapPin,
  safety: ShieldWarning,
}

export function ItemBrowser({ mode, initialStatus }: { mode: keyof typeof screens; initialStatus?: string }) {
  const { user, data } = useLibrary()
  const queue = mode === 'review-queue'
  const publication = mode === 'publishing'
  const warnings = mode === 'warnings'
  const [more, setMore] = useState(false)
  const [filters, setFilters] = useState({
    ...pristine,
    status: statuses.find((s) => s === initialStatus) || '',
  })
  const all = data.items.filter(
    (item) =>
      visible(item, user) &&
      (!queue || item.status === 'IN_REVIEW') &&
      (!publication || publicationOrder.includes(item.status)),
  )
  const sources = data.sources.filter((source) => all.some((i) => i.sourceIds.includes(source.id)))
  const rows = all
    .filter(
      (item) =>
        matches(
          filters.q,
          item.title,
          item.description,
          ...item.keywords,
          ...(warnings ? item.warnings.map((w) => w.text) : []),
        ) &&
        (!filters.category || [item.primaryCategoryId, item.subcategoryId].includes(filters.category)) &&
        (!filters.status || filters.status === item.status) &&
        (!filters.region || filters.region === item.region) &&
        (!filters.safety ||
          (filters.safety === 'any'
            ? item.warnings.length > 0
            : filters.safety === 'incomplete'
              ? item.isIncomplete
              : item.warnings.some((w) => w.severity === filters.safety))) &&
        ((!filters.type && !filters.source) ||
          sources.some(
            (source) =>
              item.sourceIds.includes(source.id) &&
              (!filters.type || source.type === filters.type) &&
              (!filters.source || source.id === filters.source),
          )),
    )
    .sort((a, b) => {
      if (publication && a.status !== b.status)
        return publicationOrder.indexOf(a.status) - publicationOrder.indexOf(b.status)
      if (warnings && a.warnings.length !== b.warnings.length) return b.warnings.length - a.warnings.length
      return queue ? a.updatedAt.localeCompare(b.updatedAt) : b.updatedAt.localeCompare(a.updatedAt)
    })
  const active = Object.values(filters).some(Boolean)
  const create = mode === 'items' && writer(user)
  const [title, description] = screens[mode]
  const reset = () => setFilters(pristine)
  const EmptyAction = create ? Plus : mode === 'items' ? SquaresFour : Books
  function select(name: keyof typeof filterIcons, label: string, options: string[][]) {
    return (
      <Select
        icon={filterIcons[name]}
        aria-label={label}
        value={filters[name]}
        onChange={(event) => setFilters({ ...filters, [name]: event.target.value })}
      >
        <option value="">{label}</option>
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </Select>
    )
  }
  const categories = select(
    'category',
    'جميع التصنيفات',
    data.categories.map((c) => [c.id, c.nameAr]),
  )
  const flags = select('safety', 'جميع تنبيهات السلامة', [
    ['any', 'بها محاذير'],
    ['incomplete', 'معلومات غير مكتملة'],
    ...Object.entries(WARNING_SEVERITY_LABELS_AR),
  ])
  const extra = [
    filters.type,
    filters.source,
    filters.region,
    warnings ? filters.category : filters.safety,
  ].filter(Boolean).length
  return (
    <div className="stack">
      <PageHeader title={title} description={description}>
        {create && (
          <Link className="btn" href="/items/new">
            <Plus size={18} aria-hidden />
            إضافة مادة معرفية
          </Link>
        )}
      </PageHeader>
      <section className="panel stack" aria-label={title}>
        <Filters
          label={warnings ? 'بحث في المواد والمحاذير' : 'بحث بالعنوان أو الكلمات المفتاحية'}
          query={filters.q}
          onQuery={(q) => setFilters({ ...filters, q })}
          active={active}
          reset={reset}
        >
          {!queue &&
            select(
              'status',
              'جميع الحالات',
              statuses
                .filter((s) =>
                  publication
                    ? publicationOrder.includes(s)
                    : s !== 'DRAFT' || !['HEALTH_SPECIALIST', 'SCIENTIFIC_REVIEWER'].includes(user.role),
                )
                .map((s) => [s, ITEM_STATUS_LABELS_AR[s]]),
            )}
          {warnings ? flags : categories}
          <Button variant="secondary" aria-expanded={more} onClick={() => setMore(!more)}>
            <FunnelSimple size={18} aria-hidden />
            مرشحات {extra > 0 && ' (' + extra + ')'}
          </Button>
        </Filters>
        {more && (
          <div className={styles.extra}>
            {select('type', 'كل أنواع المصادر', Object.entries(SOURCE_TYPE_LABELS_AR))}
            {select(
              'source',
              'جميع المصادر',
              sources.map((s) => [s.id, s.title]),
            )}
            {select(
              'region',
              'جميع المناطق',
              [...new Set(all.map((i) => i.region).filter(Boolean))].map((r) => [r, r]),
            )}
            {warnings ? categories : flags}
          </div>
        )}
        <Records<Item>
          key={JSON.stringify(filters)}
          caption={title}
          rows={rows}
          reset={active ? reset : undefined}
          empty={
            <Empty
              title={queue ? 'اكتملت مراجعة المواد المتاحة' : 'لا توجد مواد هنا بعد'}
              description={
                queue
                  ? 'ستظهر الطلبات الجديدة فور إرسالها من الموثقين.'
                  : 'يمكنك متابعة العمل في لوحة التحكم.'
              }
            >
              <Link
                className="btn btn-secondary"
                href={create ? '/items/new' : mode === 'items' ? '/dashboard' : '/items'}
              >
                <EmptyAction size={18} aria-hidden />
                {create ? 'إضافة مادة' : mode === 'items' ? 'لوحة التحكم' : 'جميع المواد'}
              </Link>
            </Empty>
          }
          columns={[
            {
              title: 'المادة المعرفية',
              cell: (item) => (
                <div className={styles.record}>
                  <Link href={'/items/' + item.id}>{item.title}</Link>
                  <span>
                    {warnings && item.warnings.length
                      ? item.warnings[0].text
                      : item.description || 'لم يُضف وصف بعد'}
                  </span>
                </div>
              ),
            },
            {
              title: 'التصنيف',
              cell: (item) =>
                data.categories.find((c) => c.id === item.primaryCategoryId)?.nameAr || 'غير مصنّف',
            },
            {
              title: 'الموثق وآخر تحديث',
              cell: (item) => (
                <div className={styles.author}>
                  <span>{person(data, item.authorId)}</span>
                  <time dateTime={item.updatedAt}>{date(item.updatedAt)}</time>
                </div>
              ),
            },
            {
              title: queue ? 'المصادر' : 'الحالة',
              cell: (item) =>
                queue ? (
                  <span className={styles.inline}>
                    <Books size={18} aria-hidden />
                    {item.sourceIds.length}
                  </span>
                ) : (
                  <StatusBadge status={item.status} />
                ),
            },
            { title: 'السلامة', cell: (item) => <SafetySummary item={item} /> },
            {
              title: 'الإجراء',
              cell: (item) => {
                const edit = mode === 'items' && editable(item, user) && !reviewed(item)
                const action = edit ? 'تعديل' : queue ? 'مراجعة' : warnings ? 'المحاذير' : 'التفاصيل'
                const ActionIcon = edit ? PencilSimple : queue ? FileMagnifyingGlass : warnings ? ShieldWarning : Eye
                return (
                  <Link
                    className={styles.action}
                    href={'/items/' + item.id + (edit ? '/edit' : warnings ? '#safety' : '')}
                  >
                    <ActionIcon size={17} aria-hidden />
                    {action}
                    <span className="sr-only">، {item.title}</span>
                  </Link>
                )
              },
            },
          ]}
        />
      </section>
    </div>
  )
}

function SafetySummary({ item }: { item: Item }) {
  const critical = item.warnings.some((w) => w.severity === 'CRITICAL')
  if (!item.isIncomplete && !item.warnings.length) return <span className="muted">لا تنبيهات</span>
  return (
    <div className={styles.flags} data-critical={critical}>
      {item.warnings.length > 0 && (
        <span className={styles.inline}>
          <Warning size={16} weight={critical ? 'fill' : 'regular'} aria-hidden />
          {critical ? 'تحذير حرج' : 'محاذير (' + item.warnings.length + ')'}
        </span>
      )}
      {item.isIncomplete && <span>غير مكتملة</span>}
    </div>
  )
}
