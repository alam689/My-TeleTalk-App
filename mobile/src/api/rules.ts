import { formatIdentifier } from '../i18n/format'

/** Limits the screens state up front. The server applies them again. */
export const RECHARGE = { min: 20, max: 5000 }
export const TRANSFER = { min: 10, max: 100, fee: 2 }
export const LOAN = { amount: 30, fee: 3 }
export const BILL_MIN = 10
export const OTP = { ttlMs: 180_000, resendSeconds: 60, tries: 5, blockMs: 30 * 60_000 }
export const PIN_TRIES = 5
export const ORDER_TTL_MS = 15 * 60_000
export const HISTORY_DAYS = 180

/** An 11-digit Bangladeshi mobile number of any operator. */
export const isMobile = (value: string) => /^01[3-9]\d{8}$/.test(formatIdentifier(value))

/** A whole number of taka, or NaN. Accepts Bengali digits. */
export function taka(value: string): number {
  const text = formatIdentifier(value)
  return /^\d+$/.test(text) ? Number(text) : NaN
}
