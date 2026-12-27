'use client'

import { useState, type FormEvent } from 'react'
import {
  CheckCircle, Folder, LinkSimple, PauseCircle, PencilSimple, Plus, TextAlignRight, TreeStructure,
} from '@phosphor-icons/react'
import { Button, Dialog, Empty, PageHeader } from '@/components/ui'
import { FieldIcon } from '@/components/ui/field-icon'
import { Select } from '@/components/ui/select'
import { hasText, visible } from '@/features/items/rules'
import {
  ActiveFilter,
  ActiveState,
  Confirm,
  Filters,
  FormActions,
  Records,
  matches,
} from '@/features/management/records'
import styles from '@/features/management/management.module.css'
import { dirtyFields } from '@/features/management/dirty-fields'
import { send } from '@/lib/api'
import { id, useLibrary } from '@/lib/store'
import type { Category, Library, User } from '@/lib/types'

function references(data: Library, categoryId: string, viewer?: User) {
  return data.items.filter(
    (i) =>
      (i.primaryCategoryId === categoryId || i.subcategoryId === categoryId) &&
      (!viewer || visible(i, viewer)),
  ).length
}

function locked(data: Library, categoryId: string) {
  return references(data, categoryId) > 0 || data.categories.some((c) => c.parentId === categoryId)
}

function CategoryEditor({ category, close }: { category?: Category; close: () => void }) {
  const { data, user, commit, pending, live, runLive } = useLibrary()
  const [error, setError] = useState('')
  const fixedParent = !!category && locked(data, category.id)
  const parents = data.categories.filter(
    (c) => !c.parentId && c.id !== category?.id && (c.isActive || c.id === category?.parentId),
  )

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || user.role !== 'SYSTEM_ADMIN') return
    const fields = new FormData(event.currentTarget)
    const categoryId = category?.id ?? id()
    const nameAr = String(fields.get('nameAr')).trim()
    const description = String(fields.get('description')).trim()
    const slug = String(fields.get('slug')).trim() || 'category-' + categoryId
    const parentId = fixedParent ? (category?.parentId ?? null) : String(fields.get('parentId') || '') || null
    if (!hasText(nameAr)) return setError('أدخل اسم التصنيف.')
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return setError('استخدم أحرفًا لاتينية صغيرة وأرقامًا تفصل بينها شرطات في معرّف الرابط.')
    }
    if (data.categories.some((c) => c.slug === slug && c.id !== categoryId)) {
      return setError('معرّف الرابط مستخدم. اختر معرّفًا مختلفًا.')
    }
    const changes = { nameAr, description, slug, parentId }
    if (live) {
      const body = category ? dirtyFields(category, changes) : changes
      if (!Object.keys(body).length) return close()
      const saved = await runLive(
        () => category ? send('/categories/' + category.id, 'PATCH', body) : send('/categories', 'POST', body),
        category ? 'حُفظت بيانات التصنيف' : 'أُضيف التصنيف',
      )
      if (saved) close()
      return
    }
    const saved = await commit(
      category ? 'تعديل تصنيف' : 'إضافة تصنيف',
      categoryId,
      (draft) => {
        if (draft.categories.some((c) => c.slug === slug && c.id !== categoryId)) {
          throw new Error('معرّف الرابط مستخدم. اختر معرّفًا مختلفًا.')
        }
        if (
          parentId &&
          parentId !== category?.parentId &&
          !draft.categories.some((c) => c.id === parentId && c.id !== categoryId && !c.parentId && c.isActive)
        ) {
          throw new Error('اختر تصنيفًا رئيسيًا مفعّلًا.')
        }
        if (category) {
          const existing = draft.categories.find((c) => c.id === categoryId)
          if (!existing) throw new Error('لم يعد التصنيف متاحًا.')
          if (existing.parentId !== parentId && locked(draft, categoryId)) {
            throw new Error('لا يمكن نقل تصنيف مرتبط بمواد أو فروع.')
          }
          Object.assign(existing, changes)
        } else draft.categories.unshift({ id: categoryId, isActive: true, ...changes })
      },
      category ? 'حُفظت بيانات التصنيف' : 'أُضيف التصنيف',
    )
    if (saved) close()
  }

  return (
    <Dialog
      open
      title={category ? 'تعديل التصنيف' : 'إضافة تصنيف'}
      onClose={() => {
        if (!pending) close()
      }}
    >
      <form className="stack" onSubmit={save} noValidate onChange={() => setError('')}>
        <label>
          اسم التصنيف
          <FieldIcon icon={Folder}>
            <input
              name="nameAr" placeholder="مثل فهارس المخطوطات" defaultValue={category?.nameAr}
              maxLength={150} required
            />
          </FieldIcon>
        </label>
        <div className={styles.selectField}>
          <label htmlFor="category-parent">التصنيف الأب</label>
          <Select
            icon={TreeStructure}
            id="category-parent"
            name="parentId"
            disabled={fixedParent}
            defaultValue={category?.parentId ?? ''}
          >
            <option value="">تصنيف رئيسي</option>
            {parents.map((parent) => (
              <option key={parent.id} value={parent.id}>
                {parent.nameAr}
              </option>
            ))}
          </Select>
        </div>
        {fixedParent && <p className="muted">يرتبط التصنيف بمواد أو فروع أخرى، لذا لا يمكن نقله.</p>}
        <label>
          الوصف
          <FieldIcon icon={TextAlignRight} multiline>
            <textarea
              name="description" rows={3} maxLength={2000} defaultValue={category?.description}
              placeholder="ما المواد التي يضمّها هذا التصنيف؟"
            />
          </FieldIcon>
        </label>
        <label>
          معرّف الرابط
          <FieldIcon icon={LinkSimple}>
            <input
              name="slug" dir="ltr" maxLength={150} defaultValue={category?.slug}
              placeholder="manuscript-index" autoCapitalize="none" spellCheck={false}
            />
          </FieldIcon>
          <span className="muted">يُنشأ تلقائيًا إذا تركته فارغًا.</span>
        </label>
        <FormActions label={category ? 'حفظ التعديلات' : 'إضافة التصنيف'} onClose={close} error={error} />
      </form>
    </Dialog>
  )
}

export default function CategoriesPage() {
  const { data, user, commit, live, runLive } = useLibrary()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [state, setState] = useState('')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const [changing, setChanging] = useState<Category | null>(null)
  const admin = user.role === 'SYSTEM_ADMIN'
  const roots = data.categories.filter((c) => !c.parentId)
  const filtered = !!(query || group || state)
  const reset = () => {
    setQuery('')
    setGroup('')
    setState('')
  }
  const rows = data.categories.filter(
    (c) =>
      (!group || (group === 'root' ? !c.parentId : c.parentId === group)) &&
      (!state || (state === 'active') === c.isActive) &&
      matches(query, c.nameAr, c.description, c.slug),
  )

  async function toggle(category: Category) {
    if (!admin) return
    if (live) {
      const saved = await runLive(
        () => send('/categories/' + category.id, 'PATCH', { isActive: !category.isActive }),
        category.isActive ? 'عُطّل التصنيف' : 'فُعّل التصنيف',
      )
      if (saved) setChanging(null)
      return
    }
    const saved = await commit(
      category.isActive ? 'تعطيل تصنيف' : 'تفعيل تصنيف',
      category.id,
      (draft) => {
        const entry = draft.categories.find((c) => c.id === category.id)
        if (!entry) throw new Error('لم يعد التصنيف متاحًا.')
        entry.isActive = !category.isActive
      },
      category.isActive ? 'عُطّل التصنيف' : 'فُعّل التصنيف',
    )
    if (saved) setChanging(null)
  }

  const add = (
    <Button onClick={() => setEditing('new')}>
      <Plus size={18} aria-hidden />
      إضافة تصنيف
    </Button>
  )
  return (
    <div className="stack">
      <PageHeader title="التصنيفات" description="التصنيفات الرئيسية وفروعها وعدد المواد المرتبطة بكل منها.">
        {admin && add}
      </PageHeader>
      <section className="panel stack" aria-label="دليل التصنيفات">
        <Filters
          label="ابحث بالاسم أو الوصف"
          query={query}
          onQuery={setQuery}
          active={filtered}
          reset={reset}
        >
          <Select icon={TreeStructure} aria-label="مستوى التصنيف" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">كل التصنيفات</option>
            <option value="root">التصنيفات الرئيسية</option>
            <optgroup label="الفروع حسب التصنيف">
              {roots.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameAr}
                </option>
              ))}
            </optgroup>
          </Select>
          <ActiveFilter value={state} onChange={setState} />
        </Filters>
        <Records
          key={JSON.stringify([query, group, state])}
          caption="التصنيفات"
          rows={rows}
          empty={<Empty title="لا توجد تصنيفات بعد">{admin && add}</Empty>}
          reset={filtered ? reset : undefined}
          columns={[
            {
              title: 'التصنيف',
              cell: (c) => (
                <>
                  <strong>{c.nameAr}</strong>
                  {c.description && <p className={styles.caption}>{c.description}</p>}
                </>
              ),
            },
            { title: 'التصنيف الأب', cell: (c) => roots.find((p) => p.id === c.parentId)?.nameAr ?? 'رئيسي' },
            { title: 'المواد', cell: (c) => references(data, c.id, user).toLocaleString('ar') },
            { title: 'الحالة', cell: (c) => <ActiveState active={c.isActive} /> },
            ...(admin
              ? [
                  {
                    title: 'الإجراءات',
                    cell: (c: Category) => (
                      <div className={styles.rowActions}>
                        <Button
                          variant="ghost"
                          aria-label={'تعديل ' + c.nameAr}
                          onClick={() => setEditing(c)}
                        >
                          <PencilSimple size={18} aria-hidden />
                          تعديل
                        </Button>
                        <Button
                          variant="secondary"
                          aria-label={(c.isActive ? 'تعطيل ' : 'تفعيل ') + c.nameAr}
                          onClick={() => setChanging(c)}
                        >
                          {c.isActive ? <PauseCircle size={18} aria-hidden /> : <CheckCircle size={18} aria-hidden />}
                          {c.isActive ? 'تعطيل' : 'تفعيل'}
                        </Button>
                      </div>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </section>
      {editing && (
        <CategoryEditor category={editing === 'new' ? undefined : editing} close={() => setEditing(null)} />
      )}
      {changing && (
        <Confirm
          title={changing.isActive ? 'تعطيل التصنيف' : 'تفعيل التصنيف'}
          description={
            changing.isActive
              ? 'سيختفي «' +
                changing.nameAr +
                '» وفروعه من قائمة التصنيفات العامة. تبقى المواد المرتبطة به محفوظة.'
              : 'سيُفعّل «' + changing.nameAr + '». يتطلب ظهوره للعامة تفعيل التصنيف الأب أيضًا إن وُجد.'
          }
          action={changing.isActive ? 'تعطيل التصنيف' : 'تفعيل التصنيف'}
          danger={changing.isActive}
          onClose={() => setChanging(null)}
          onConfirm={() => toggle(changing)}
        />
      )}
    </div>
  )
}
