import type { SelfcareApi } from './types'
import { mockApi } from './mock'

/** The one place a real client replaces the mock. */
export const api: SelfcareApi = mockApi

/** One key per attempt, reused on every retry of it (BR-01). */
export const newKey = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
