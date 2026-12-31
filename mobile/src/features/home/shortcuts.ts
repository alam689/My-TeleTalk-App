import { useSyncExternalStore } from 'react'
import { prefs, PrefKeys } from '../../lib/storage'
import { DEFAULT_SHORTCUTS } from './menu'

/** The chosen shortcuts, shared by Home and the screen that edits them. */
const listeners = new Set<() => void>()
let cached: { raw: string | null; ids: readonly string[] } | null = null

function read(): readonly string[] {
  const raw = prefs.get(PrefKeys.shortcuts)
  if (cached?.raw !== raw || !cached)
    cached = { raw, ids: raw === null ? DEFAULT_SHORTCUTS : raw.split(',').filter(Boolean) }
  return cached.ids
}

export function saveShortcuts(ids: readonly string[]): void {
  prefs.set(PrefKeys.shortcuts, ids.join(','))
  listeners.forEach((fn) => fn())
}

export const useShortcuts = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => void listeners.delete(fn)
    },
    read,
    read,
  )
