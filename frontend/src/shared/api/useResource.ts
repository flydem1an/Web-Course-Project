import { useEffect, useState } from 'react'
import { api, errorMessage } from './client'

export interface Page<T> { items: T[]; total: number; page: number; page_size: number }

export function useResource<T>(path: string | null, token?: string) {
  const [result, setResult] = useState<{ path: string; token?: string; data?: T; error?: string }>()
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) return
    const abort = new AbortController()
    api<T>(path, { token, signal: abort.signal }).then((data) => {
      if (!abort.signal.aborted) setResult({ path, token, data })
    }).catch((reason: unknown) => {
      if (!abort.signal.aborted) setResult({ path, token, error: errorMessage(reason) })
    })
    return () => abort.abort()
  }, [path, token, version])

  const current = result?.path === path && result.token === token ? result : undefined
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current),
    refresh: () => setVersion((value) => value + 1) }
}
