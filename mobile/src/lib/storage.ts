import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { logger } from './logger'

/**
 * Storage, made synchronous. Every declared key is read once into memory at
 * boot (`App.tsx` awaits it), so a render never has to tell "empty" from "not
 * loaded yet". Writes go to memory first and to the device after.
 */

export interface SyncStore {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
  /** Everything this store holds. Sign-out empties the vault with it. */
  clear(): void
}

type Backend = {
  read(key: string): Promise<string | null>
  write(key: string, value: string): Promise<void>
  delete(key: string): Promise<void>
}

const asyncBackend: Backend = {
  read: (key) => AsyncStorage.getItem(key),
  write: (key, value) => AsyncStorage.setItem(key, value),
  delete: (key) => AsyncStorage.removeItem(key),
}

/**
 * SecureStore is the Keychain on iOS and Keystore-backed shared preferences on
 * Android. It has **no web implementation** — Expo web would throw. The web
 * target here exists so the app can be driven in a browser during development,
 * so it degrades to AsyncStorage and says so out loud. Nothing ships to a
 * customer through the web target.
 */
const secureBackend: Backend =
  Platform.OS === 'web'
    ? {
        read: (key) => {
          logger.warn('secure storage unavailable on web — falling back', { key })
          return AsyncStorage.getItem(key)
        },
        write: (key, value) => AsyncStorage.setItem(key, value),
        delete: (key) => AsyncStorage.removeItem(key),
      }
    : {
        read: (key) => SecureStore.getItemAsync(key),
        write: (key, value) => SecureStore.setItemAsync(key, value),
        delete: (key) => SecureStore.deleteItemAsync(key),
      }

function createStore(backend: Backend, keys: readonly string[]): SyncStore & {
  hydrate: () => Promise<void>
} {
  const cache = new Map<string, string>()
  /** Serialises writes per key, so two rapid `set`s cannot land out of order. */
  let tail: Promise<unknown> = Promise.resolve()

  const queue = (fn: () => Promise<unknown>) => {
    tail = tail.then(fn).catch((err) => logger.warn('storage write failed', { err }))
  }

  return {
    async hydrate() {
      await Promise.all(
        keys.map(async (key) => {
          try {
            const value = await backend.read(key)
            if (value !== null) cache.set(key, value)
          } catch (err) {
            // A corrupt or unreadable entry must not stop the app booting.
            logger.warn('storage read failed', { key, err })
          }
        }),
      )
    },
    get: (key) => cache.get(key) ?? null,
    set(key, value) {
      cache.set(key, value)
      queue(() => backend.write(key, value))
    },
    remove(key) {
      cache.delete(key)
      queue(() => backend.delete(key))
    },
    clear() {
      const held = [...cache.keys()]
      cache.clear()
      queue(() => Promise.all(held.map((key) => backend.delete(key))))
    },
  }
}

/**
 * Every key in the app, declared. A store can only hydrate keys it knows about,
 * so an undeclared key would read as absent on the first render after a restart
 * and then quietly appear — the kind of bug that only shows up on a real device
 * on a bad day.
 */
export const PrefKeys = {
  lang: 'myteletalk.lang',
  theme: 'myteletalk.theme',
  /** Number of the last sign-in. Prefills the field; never a credential. */
  lastNumber: 'myteletalk.lastNumber',
  /** Home shortcuts, in the customer's order. */
  shortcuts: 'myteletalk.shortcuts',
  /** Day the promotional pop-up was last shown: at most one a day. */
  promoDay: 'myteletalk.promoDay',
} as const

export const VaultKeys = {
  session: 'myteletalk.session',
  /** Epoch ms of last use. 30 days without use ends the session (AUTH-09). */
  lastUsed: 'myteletalk.lastUsed',
} as const

/** Language, theme, last number, shortcuts. No customer data. */
export const prefs = createStore(asyncBackend, Object.values(PrefKeys))

/** The signed-in session. Lives in the OS keystore. */
export const vault = createStore(secureBackend, Object.values(VaultKeys))

/** Awaited once, before the first screen mounts. */
export function hydrateStorage(): Promise<void> {
  return Promise.all([prefs.hydrate(), vault.hydrate()]).then(() => undefined)
}
