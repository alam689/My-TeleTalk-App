import { inDays } from './catalogue'
import {
  TIERS,
  type AutoPay,
  type Coupon,
  type Device,
  type FreePack,
  type LinkedAccount,
  type MemberApi,
  type Rewards,
  type SavedMethod,
  type Subscription,
} from './member'
import { isMobile, RECHARGE } from './rules'
import type { Bi, CustomerType, PackKind, PayChannel } from './types'
import { formatIdentifier } from '../i18n/format'

/** The member half of the pretend server. All of it is sample data. */

export interface Member {
  points: number
  earned: number
  history: Rewards['history']
  methods: SavedMethod[]
  autoPay: AutoPay
  links: LinkedAccount[]
  fnf: string[]
  active: Record<string, string>
  coupons: Coupon[]
  devices: Device[]
}

const FREE: FreePack[] = [
  { id: 'f1', sms: 20, days: 1, points: 50 },
  { id: 'f2', min: 5, days: 1, points: 100 },
  { id: 'f3', gb: 0.5, days: 3, points: 300 },
  { id: 'f4', gb: 1, min: 20, days: 7, points: 700 },
]
const SUBS: Omit<Subscription, 'renews'>[] = [
  { id: 'tune', kind: 'service', name: { bn: 'টেলিটিউন', en: 'TeleTune' }, about: { bn: 'যাঁরা কল করেন তাঁরা আপনার পছন্দের গান শোনেন।', en: 'Callers hear a song you choose.' }, price: 30, days: 30 },
  { id: 'missed', kind: 'service', name: { bn: 'মিসড কল অ্যালার্ট', en: 'Missed Call Alert' }, about: { bn: 'ফোন বন্ধ থাকলে কে কল করেছেন জানুন।', en: 'Learn who called while your phone was off.' }, price: 10, days: 30 },
  { id: 'video', kind: 'digital', name: { bn: 'ভিডিও (নমুনা)', en: 'Video (sample)' }, about: { bn: 'নাটক ও সিনেমা।', en: 'Drama and films.' }, price: 59, days: 30 },
  { id: 'music', kind: 'digital', name: { bn: 'গান (নমুনা)', en: 'Music (sample)' }, about: { bn: 'বাংলা গান, অফলাইনেও।', en: 'Bangla songs, offline too.' }, price: 39, days: 30 },
  { id: 'paper', kind: 'digital', name: { bn: 'ই-পেপার (নমুনা)', en: 'E-paper (sample)' }, about: { bn: 'প্রতিদিনের খবরের কাগজ।', en: 'The daily newspaper.' }, price: 20, days: 7 },
]
const FNF = { limit: 3, rate: 0.6 }
const MASKED: Record<PayChannel, string> = {
  bkash: '018******00',
  nagad: '018******00',
  card: '**** 1111',
  bank: '**** 0042',
}

export function newMember(type: CustomerType, msisdn: string): Member {
  const partner = { '01500000001': '01500000002', '01500000002': '01500000001' }[msisdn]
  const links: LinkedAccount[] = partner ? [{ msisdn: partner, state: 'linked' }] : []
  if (msisdn === '01500000001') links.push({ msisdn: '01500000007', state: 'asked' })
  return {
    points: 1240,
    earned: 3420,
    history: [
      { id: 'h1', what: { bn: 'প্যাক কেনা', en: 'Pack purchase' }, points: 44, at: inDays(-3) },
      { id: 'h2', what: { bn: 'ফ্রি প্যাক', en: 'Free pack' }, points: -300, at: inDays(-12) },
      { id: 'h3', what: { bn: 'রেফার', en: 'Referral' }, points: 200, at: inDays(-20) },
    ],
    methods: [{ id: 'm1', via: 'bkash', label: MASKED.bkash }],
    autoPay: { on: false, when: type === 'prepaid' ? 'low' : 'bill', day: 1, amount: 100, max: 1000, methodId: null },
    links,
    fnf: type === 'prepaid' ? ['01500000004'] : [],
    active: { missed: inDays(18) },
    coupons: [
      { id: 'c1', code: 'TT20', off: 20, min: 100, until: inDays(14), used: false },
      { id: 'c2', code: 'TT50', off: 50, min: 400, until: inDays(30), used: false },
      { id: 'c3', code: 'EID10', off: 10, min: 50, until: inDays(-5), used: true },
    ],
    devices: [
      { id: 'd1', name: { bn: 'এই ডিভাইস', en: 'This device' }, at: new Date().toISOString(), current: true },
      { id: 'd2', name: { bn: 'অ্যান্ড্রয়েড ফোন', en: 'Android phone' }, at: inDays(-2), current: false },
      { id: 'd3', name: { bn: 'ওয়েব ব্রাউজার', en: 'Web browser' }, at: inDays(-9), current: false },
    ],
  }
}

export function addPoints(m: Member, points: number, what: Bi): void {
  m.points += points
  if (points > 0) m.earned += points
  m.history = [{ id: `h${Date.now()}${m.history.length}`, what, points, at: new Date().toISOString() }, ...m.history]
}

/** What this half needs from the rest of the pretend server. */
interface Host {
  wait: () => Promise<void>
  fail: (code: string, data?: Record<string, number>) => never
  emit: () => void
  /** The signed-in customer, or a `signInNeeded` failure. */
  me: () => { msisdn: string; type: CustomerType; member: Member }
  /** Another customer, created on first use. */
  other: (msisdn: string) => Member
  checkNumber: (value: string) => string
  /** Charges the balance or credit, or fails with `balanceLow`. */
  spend: (amount: number) => void
  addPacks: (p: Pick<FreePack, 'gb' | 'min' | 'sms' | 'days'>) => void
  /** True the first time a key is seen. */
  once: (key: string) => boolean
}

export function memberApi(host: Host): MemberApi {
  const { wait, fail, emit, me, other, checkNumber, spend, addPacks, once } = host
  const mine = async () => {
    await wait()
    return me().member
  }
  const usePoints = (m: Member, points: number, what: Bi) => {
    if (points > m.points) fail('pointsLow')
    addPoints(m, -points, what)
  }

  return {
    async getRewards() {
      const { points, earned, history } = await mine()
      const tier = [...TIERS].reverse().find((x) => earned >= x.at)!.id
      return { tier, points, earned, history, expiring: { points: Math.min(points, 320), at: inDays(45) } }
    },
    async getFreePacks() {
      await wait()
      return FREE
    },
    async redeem(id, key) {
      const m = await mine()
      const pack = FREE.find((p) => p.id === id) ?? fail('offerGone')
      if (pack.points > m.points) fail('pointsLow')
      if (!once(key)) return
      usePoints(m, pack.points, { bn: 'ফ্রি প্যাক', en: 'Free pack' })
      addPacks(pack)
      emit()
    },
    async giftPoints(to, points, key) {
      const m = await mine()
      const target = checkNumber(to)
      if (target === me().msisdn) fail('ownNumber')
      if (!Number.isInteger(points) || points < 10) fail('pointsAmount')
      if (points > m.points) fail('pointsLow')
      if (!once(key)) return
      const what = { bn: 'পয়েন্ট উপহার', en: 'Gifted points' }
      usePoints(m, points, what)
      addPoints(other(target), points, what)
      emit()
    },

    async getSavedMethods() {
      return [...(await mine()).methods]
    },
    async saveMethod(via) {
      const m = await mine()
      if (m.methods.some((x) => x.via === via)) fail('methodSaved')
      m.methods = [...m.methods, { id: `m${Date.now()}`, via, label: MASKED[via] }]
      emit()
    },
    async removeMethod(id) {
      const m = await mine()
      m.methods = m.methods.filter((x) => x.id !== id)
      // A payment that depends on it cannot go on (AT-38).
      if (m.autoPay.methodId === id) m.autoPay = { ...m.autoPay, on: false, methodId: null }
      emit()
    },
    async getAutoPay() {
      return { ...(await mine()).autoPay }
    },
    async setAutoPay(next) {
      const m = await mine()
      if (next.on) {
        if (!m.methods.some((x) => x.id === next.methodId)) fail('methodNeeded')
        const amount = next.when === 'bill' ? RECHARGE.min : next.amount
        if (!(amount >= RECHARGE.min && amount <= RECHARGE.max)) fail('rechargeAmount')
        if (!(next.max >= amount)) fail('maxLow')
      }
      m.autoPay = { ...next }
      emit()
    },

    async getLinks() {
      return [...(await mine()).links]
    },
    async requestLink(value) {
      const m = await mine()
      const target = checkNumber(value)
      if (target === me().msisdn) fail('ownNumber')
      if (m.links.some((l) => l.msisdn === target)) fail('linkKnown')
      m.links = [...m.links, { msisdn: target, state: 'waiting' }]
      const them = other(target)
      them.links = [...them.links, { msisdn: me().msisdn, state: 'asked' }]
      emit()
    },
    async answerLink(msisdn, yes) {
      const m = await mine()
      const self = me().msisdn
      const settle = (links: LinkedAccount[], who: string) =>
        yes
          ? [...links.filter((l) => l.msisdn !== who), { msisdn: who, state: 'linked' as const }]
          : links.filter((l) => l.msisdn !== who)
      m.links = settle(m.links, msisdn)
      const them = other(msisdn)
      them.links = settle(them.links, self)
      emit()
    },
    async unlink(msisdn) {
      const m = await mine()
      m.links = m.links.filter((l) => l.msisdn !== msisdn)
      const them = other(msisdn)
      them.links = them.links.filter((l) => l.msisdn !== me().msisdn)
      emit()
    },

    async getFnf() {
      const m = await mine()
      return { ...FNF, eligible: me().type === 'prepaid', numbers: [...m.fnf] }
    },
    async addFnf(value) {
      const m = await mine()
      const number = formatIdentifier(value)
      if (me().type !== 'prepaid') fail('notAllowed')
      if (!isMobile(number)) fail('numberInvalid')
      if (number === me().msisdn) fail('ownNumber')
      if (m.fnf.includes(number)) fail('fnfKnown')
      if (m.fnf.length >= FNF.limit) fail('fnfFull')
      m.fnf = [...m.fnf, number]
      emit()
    },
    async removeFnf(number) {
      const m = await mine()
      m.fnf = m.fnf.filter((x) => x !== number)
      emit()
    },
    async getReferral() {
      await mine()
      return {
        code: `TT${me().msisdn.slice(-6)}`,
        reward: 200,
        friends: [{ id: 'r1', msisdn: '01500000088', at: inDays(-20), points: 200 }],
      }
    },

    async getSubscriptions(kind) {
      const { active } = await mine()
      return SUBS.filter((s) => s.kind === kind).map((s) => ({ ...s, renews: active[s.id] }))
    },
    async startSubscription(id, key) {
      const m = await mine()
      const sub = SUBS.find((s) => s.id === id) ?? fail('offerGone')
      if (m.active[id]) return
      if (!once(key)) return
      spend(sub.price)
      m.active = { ...m.active, [id]: inDays(sub.days) }
      emit()
    },
    async stopSubscription(id) {
      const m = await mine()
      const { [id]: _gone, ...rest } = m.active
      m.active = rest
      emit()
    },
    async getCoupons() {
      return (await mine()).coupons.map((c) => ({ ...c }))
    },
    async getDevices() {
      return [...(await mine()).devices]
    },
    async signOutDevice(id) {
      const m = await mine()
      m.devices = m.devices.filter((d) => d.current || d.id !== id)
      emit()
    },
  }
}
