import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { AppState } from 'react-native'
import { api } from '../../api'
import type { Session, Who } from '../../api/types'
import { vault, VaultKeys } from '../../lib/storage'

/** 30 days without use ends a session (AUTH-09). */
export const UNUSED_LIMIT_MS = 30 * 86_400_000

type Status = 'anonymous' | 'guest' | 'authenticated'

interface AuthValue {
  status: Status
  session: Session | null
  who: Who
  /** True when the session ended because the app was not used for 30 days. */
  endedByUnused: boolean
  signIn: (session: Session) => void
  browseAsGuest: () => void
  signOut: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

const touch = () => vault.set(VaultKeys.lastUsed, String(Date.now()))

function restore(): { session: Session | null; ended: boolean } {
  const raw = vault.get(VaultKeys.session)
  if (!raw) return { session: null, ended: false }
  if (Date.now() - Number(vault.get(VaultKeys.lastUsed)) > UNUSED_LIMIT_MS) {
    vault.clear()
    return { session: null, ended: true }
  }
  try {
    return { session: JSON.parse(raw) as Session, ended: false }
  } catch {
    vault.clear()
    return { session: null, ended: false }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ status: Status; session: Session | null; ended: boolean }>(
    () => {
      const { session, ended } = restore()
      // Before the first screen reads anything, so its calls carry the session.
      api.setActor(session)
      if (session) touch()
      return { status: session ? 'authenticated' : 'anonymous', session, ended }
    },
  )

  const signOut = useCallback(() => {
    vault.clear()
    api.setActor(null)
    setState({ status: 'anonymous', session: null, ended: false })
  }, [])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' || !vault.get(VaultKeys.session)) return
      const { session, ended } = restore()
      if (session) touch()
      else {
        api.setActor(null)
        setState({ status: 'anonymous', session: null, ended })
      }
    })
    return () => sub.remove()
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      status: state.status,
      session: state.session,
      who: state.session?.type ?? 'guest',
      endedByUnused: state.ended,
      signIn: (session) => {
        vault.set(VaultKeys.session, JSON.stringify(session))
        touch()
        api.setActor(session)
        setState({ status: 'authenticated', session, ended: false })
      },
      browseAsGuest: () => {
        api.setActor(null)
        setState({ status: 'guest', session: null, ended: false })
      },
      signOut,
    }),
    [state, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

export function useSession(): Session {
  const { session } = useAuth()
  if (!session) throw new Error('This screen needs a signed-in customer')
  return session
}
