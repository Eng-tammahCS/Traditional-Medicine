'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Failure, Skeleton } from '@/components/ui'
import { api, type ApiPage } from '@/lib/api'
import { useLibrary } from '@/lib/store'

export function useReport<T>(name: string, load: (signal: AbortSignal) => Promise<T>, allowed = true) {
  const { live, user } = useLibrary()
  const enabled = live && allowed
  const query = useQuery({
    queryKey: ['reports', user.id, user.role, name],
    queryFn: ({ signal }) => load(signal),
    enabled,
    retry: false,
    refetchInterval: 60_000,
  })
  const feedback = !enabled ? null : query.isError
    ? <Failure retry={() => void query.refetch()} />
    : query.isPending ? <Skeleton /> : null
  return { result: enabled ? query.data : undefined, feedback }
}

// Fetch one page at a time. The number of search terms and decisions can grow
// independently of the size of the document collection.
export function usePagedReport<T>(name: string, pageSize = 8, allowed = true) {
  const [page, setPage] = useState(1)
  const path = '/reports/' + name + (name.includes('?') ? '&' : '?') + 'pageSize=' + pageSize + '&page=' + page
  const { result, feedback } = useReport(path, (signal) => api<ApiPage<T>>(path, { signal }), allowed)
  const pagination = result && { page, pageSize, total: result.total, onChange: setPage }
  return { rows: result?.items, pagination, feedback, setPage }
}
