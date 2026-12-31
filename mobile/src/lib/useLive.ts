import { useEffect, useRef, useState } from 'react'
import { api, newKey } from '../api'
import { errorData, errorKey } from './errors'
import { logger } from './logger'
import { isOnline } from './net'
import { useResource, type Resource } from './useResource'

/** A read that repeats itself when the server says something changed. */
export function useLive<T>(key: string, fetcher: () => Promise<T>): Resource<T> {
  const resource = useResource(key, fetcher)
  const { reload } = resource
  useEffect(() => api.subscribe(reload), [reload])
  return resource
}

/**
 * One idempotency key per distinct request (BR-01). A retry of the same request
 * reuses its key, so it cannot charge twice; a changed amount or number gets
 * its own, so the server cannot answer it with the old result.
 */
export function useRequestKey(): (request: string) => string {
  const keys = useRef(new Map<string, string>())
  return (request) => {
    const key = keys.current.get(request) ?? newKey()
    keys.current.set(request, key)
    return key
  }
}

export interface Action {
  busy: boolean
  error: { key: string; data: Record<string, number> } | null
  setError: (key: string | null) => void
  /** Ignores a second tap while the first is still running. */
  run: (work: () => Promise<void>) => Promise<void>
  /** For switches: several may be flipped at once, and none may be dropped. */
  send: (work: () => Promise<void>) => Promise<void>
}

/**
 * One in-flight action with its error. The guard is a ref, not the `busy`
 * state: two taps in one tick would both read `busy === false`.
 */
export function useAction(): Action {
  const [busy, setBusy] = useState(false)
  const [error, setErr] = useState<Action['error']>(null)
  const lock = useRef(false)
  const live = useRef(true)
  useEffect(() => {
    live.current = true
    return () => void (live.current = false)
  }, [])

  const attempt = async (work: () => Promise<void>) => {
    // Checked here, once, so that no screen can change something while offline.
    if (!isOnline()) return setErr({ key: 'error.offline', data: {} })
    setErr(null)
    try {
      await work()
    } catch (err) {
      logger.warn('action failed', { err })
      if (live.current) setErr({ key: errorKey(err), data: errorData(err) })
    }
  }

  return {
    busy,
    error,
    setError: (key) => setErr(key ? { key, data: {} } : null),
    send: attempt,
    run: async (work) => {
      if (lock.current) return
      lock.current = true
      setBusy(true)
      try {
        await attempt(work)
      } finally {
        lock.current = false
        if (live.current) setBusy(false)
      }
    },
  }
}
