import type { Bi, PayChannel } from './types'

/** The contract for the member side of the Account page (SRS release 2 items). */

export type TierId = 'bronze' | 'silver' | 'gold' | 'platinum'
/** Points earned in a year to reach each tier. Sample values and names (decision 6). */
export const TIERS: readonly { id: TierId; at: number }[] = [
  { id: 'bronze', at: 0 },
  { id: 'silver', at: 1000 },
  { id: 'gold', at: 3000 },
  { id: 'platinum', at: 8000 },
]

export interface Rewards {
  tier: TierId
  /** Earned this year. Spending points does not lower the tier. */
  earned: number
  points: number
  expiring: { points: number; at: string }
  history: { id: string; what: Bi; points: number; at: string }[]
}
export interface FreePack {
  id: string
  gb?: number
  min?: number
  sms?: number
  days: number
  points: number
}
/** A token the gateway issued. Never a card number or a PIN (NFR-14). */
export interface SavedMethod {
  id: string
  via: PayChannel
  /** Masked by the gateway. */
  label: string
}
export type AutoPayWhen = 'date' | 'low' | 'bill'
export interface AutoPay {
  on: boolean
  when: AutoPayWhen
  day: number
  amount: number
  /** No single charge may go over this (BR-09). */
  max: number
  methodId: string | null
}
export interface LinkedAccount {
  msisdn: string
  /** `waiting` for their answer, or they `asked` us. */
  state: 'linked' | 'waiting' | 'asked'
}
export interface Fnf {
  eligible: boolean
  limit: number
  rate: number
  numbers: string[]
}
export interface Referral {
  code: string
  reward: number
  friends: { id: string; msisdn: string; at: string; points: number }[]
}
export type SubscriptionKind = 'service' | 'digital'
export interface Subscription {
  id: string
  kind: SubscriptionKind
  name: Bi
  about: Bi
  price: number
  days: number
  /** Present while active. */
  renews?: string
}
export interface Coupon {
  id: string
  code: string
  off: number
  min: number
  until: string
  used: boolean
}
export interface Device {
  id: string
  name: Bi
  at: string
  current: boolean
}

export interface MemberApi {
  getRewards(): Promise<Rewards>
  getFreePacks(): Promise<FreePack[]>
  redeem(id: string, key: string): Promise<void>
  giftPoints(to: string, points: number, key: string): Promise<void>

  getSavedMethods(): Promise<SavedMethod[]>
  saveMethod(via: PayChannel): Promise<void>
  removeMethod(id: string): Promise<void>
  getAutoPay(): Promise<AutoPay>
  setAutoPay(next: AutoPay): Promise<void>

  getLinks(): Promise<LinkedAccount[]>
  requestLink(msisdn: string): Promise<void>
  answerLink(msisdn: string, yes: boolean): Promise<void>
  unlink(msisdn: string): Promise<void>

  getFnf(): Promise<Fnf>
  addFnf(msisdn: string): Promise<void>
  removeFnf(msisdn: string): Promise<void>
  getReferral(): Promise<Referral>

  getSubscriptions(kind: SubscriptionKind): Promise<Subscription[]>
  startSubscription(id: string, key: string): Promise<void>
  stopSubscription(id: string): Promise<void>
  getCoupons(): Promise<Coupon[]>
  getDevices(): Promise<Device[]>
  signOutDevice(id: string): Promise<void>
}
