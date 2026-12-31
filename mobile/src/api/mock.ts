import { ApiError } from '../lib/errors'
import { formatIdentifier, formatMoney, toBengaliDigits } from '../i18n/format'
import { inDays, OFFERS, PACKAGES, PLAN, planPrice, STORES, type StockOffer } from './catalogue'
import { addPoints, memberApi, newMember, type Member } from './memberMock'
import {
  BILL_MIN,
  HISTORY_DAYS,
  isMobile,
  LOAN,
  ORDER_TTL_MS,
  OTP,
  PIN_TRIES,
  RECHARGE,
  TRANSFER,
} from './rules'
import type {
  Account,
  ActivePack,
  Bi,
  Bill,
  Consents,
  Notice,
  Offer,
  Order,
  OrderState,
  Outcome,
  PackKind,
  Plan,
  Profile,
  SelfcareApi,
  Session,
  Ticket,
  UsageKind,
} from './types'

/**
 * The backend, pretended. It owns every price, balance and eligibility answer,
 * because the app must never work those out for itself (SRS 2.3).
 *
 * Demo code 123456, demo PIN 1234. State lives in memory: a restart resets it.
 */

const DAY = 86_400_000
const OTP_CODE = '123456'
/** Tests set this to 0. */
export const timing = { latency: 250, delivery: 1800, refund: 3000 }

interface Customer {
  session: Session
  account: Omit<Account, 'available' | 'updatedAt'> & { balance: number }
  updatedAt: string
  pin: string
  pinTries: number
  profile: Profile
  consents: Consents
  favourites: Offer[]
  notices: Notice[]
  tickets: Ticket[]
  member: Member
  lastPlan?: Plan
}

interface StoredOrder extends Order {
  owner: string
  outcome: Outcome
}

const wait = () => new Promise<void>((done) => setTimeout(done, timing.latency))
const round = (n: number) => Math.round(n * 100) / 100
const now = () => new Date().toISOString()
const fail = (code: string, data?: Record<string, number>): never => {
  throw new ApiError(code, data)
}
let serial = 0
const nextId = (prefix: string) => `${prefix}${String(++serial).padStart(3, '0')}`

const pack = (kind: PackKind, left: number, total: number, days: number, note?: Bi): ActivePack => ({
  id: nextId('k'),
  kind,
  left,
  total,
  until: inDays(days),
  note,
})

const notice = (kind: Notice['kind'], title: Bi, body?: Bi, at = now()): Notice => ({
  id: nextId('n'),
  kind,
  title,
  body,
  at,
  unread: true,
})

function customer(
  session: Session,
  account: Omit<Customer['account'], 'msisdn' | 'type' | 'loan'>,
  notices: Notice[],
): Customer {
  const agreed = { given: true, at: new Date(Date.now() - 30 * DAY).toISOString() }
  return {
    session,
    account: { ...account, msisdn: session.msisdn, type: session.type, loan: 0 },
    updatedAt: now(),
    pin: '1234',
    pinTries: 0,
    profile: { displayName: '', gender: '', location: '', email: '', birth: '**/**/1996', interests: ['cricket'] },
    consents: { marketing: agreed, personal: agreed, location: { given: false, at: agreed.at } },
    favourites: [],
    notices,
    tickets: [],
    member: newMember(session.type, session.msisdn),
  }
}

function seed(): Record<string, Customer> {
  const earlier = new Date(Date.now() - 3 * 3_600_000).toISOString()
  const deal = notice(
    'offer',
    { bn: '৳ ৪৪৯-এ ১৫ জিবি ও ৩০০ মিনিট', en: '15 GB and 300 minutes for ৳ 449' },
    { bn: 'মেয়াদ ৩০ দিন।', en: 'Valid for 30 days.' },
    new Date(Date.now() - DAY).toISOString(),
  )
  const list = [
    customer(
      { msisdn: '01500000001', name: { bn: 'নুসরাত জাহান', en: 'Nusrat Jahan' }, type: 'prepaid' },
      {
        joined: '2021-12-15',
        network: '4G',
        balance: 186.4,
        expires: inDays(42),
        packageId: 'genz',
        packs: [pack('data', 4.2, 10, 4), pack('voice', 85, 100, 4), pack('sms', 60, 100, 12)],
      },
      [
        notice(
          'alert',
          { bn: '১০ জিবি প্যাকের মেয়াদ ৪ দিন বাকি', en: 'Your 10 GB pack ends in 4 days' },
          { bn: 'একই প্যাক আবার কিনলে বাকি ডেটা থাকবে।', en: 'Buy the same pack again to keep unused data.' },
          earlier,
        ),
        deal,
      ],
    ),
    customer(
      { msisdn: '01500000002', name: { bn: 'তানভীর হাসান', en: 'Tanvir Hasan' }, type: 'postpaid' },
      {
        joined: '2018-03-15',
        network: '4G',
        balance: 0,
        credit: { limit: 2000, used: 640 },
        due: { amount: 640, by: inDays(9) },
        packageId: 'postpaid',
        packs: [pack('data', 18.6, 25, 17), pack('voice', 240, 400, 17)],
      },
      [
        notice(
          'alert',
          { bn: 'আপনার বিল তৈরি হয়েছে', en: 'Your bill is ready' },
          { bn: '৯ দিনের মধ্যে ৳ ৬৪০ দিন।', en: 'Pay ৳ 640 within 9 days.' },
          earlier,
        ),
        { ...deal, id: nextId('n') },
      ],
    ),
    customer(
      { msisdn: '01500000003', name: { bn: 'ফারহানা আক্তার', en: 'Farhana Akter' }, type: 'corporate' },
      {
        joined: '2020-07-15',
        network: '4G',
        balance: 0,
        credit: { limit: 1000, used: 310 },
        packageId: 'corporate',
        packs: [
          pack('data', 7.5, 15, 11, { bn: 'শুধু অফিসের অ্যাপ ও ব্রাউজিং', en: 'Work apps and browsing only' }),
          pack('voice', 310, 500, 11),
        ],
      },
      [],
    ),
  ]
  return Object.fromEntries(list.map((c) => [c.session.msisdn, c]))
}

let customers = seed()
let orders: StoredOrder[] = []
let ordersByKey = new Map<string, string>()
let doneKeys = new Set<string>()
let otps = new Map<string, { expires: number; tries: number }>()
let blocks = new Map<string, number>()
let actor: string | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((fn) => fn())

/** For tests. */
export function resetMock(): void {
  customers = seed()
  orders = []
  ordersByKey = new Map()
  doneKeys = new Set()
  otps = new Map()
  blocks = new Map()
  actor = null
}

/** A number that moved to Teletalk from another operator (AUTH-02). */
const MOVED = '01700000016'
const served = (msisdn: string) => /^015\d{8}$/.test(msisdn) || msisdn === MOVED

function checkNumber(value: string): string {
  const msisdn = formatIdentifier(value)
  if (!isMobile(msisdn)) fail('numberInvalid')
  if (!served(msisdn)) fail('notTeletalk')
  return msisdn
}

const me = (): Customer => (actor && customers[actor]) || fail('signInNeeded')
const available = ({ account: a }: Customer) =>
  a.type === 'prepaid' ? a.balance : round(a.credit!.limit - a.credit!.used)

function toAccount(c: Customer): Account {
  const { balance: _balance, ...rest } = c.account
  return { ...rest, packs: [...rest.packs], available: available(c), updatedAt: c.updatedAt }
}

/** Takes from the prepaid balance, or adds to postpaid use. Negative gives back. */
function charge(c: Customer, amount: number): void {
  if (c.account.type === 'prepaid') c.account.balance = round(c.account.balance - amount)
  else c.account.credit = { ...c.account.credit!, used: round(c.account.credit!.used + amount) }
  c.updatedAt = now()
}

function verifyOtp(msisdn: string, code: string): void {
  const otp = otps.get(msisdn)
  if (!otp || otp.expires < Date.now()) return fail('otpExpired')
  if (formatIdentifier(code) !== OTP_CODE) {
    otp.tries += 1
    if (otp.tries < OTP.tries) return fail('otpWrong', { left: OTP.tries - otp.tries })
    otps.delete(msisdn)
    blocks.set(msisdn, Date.now() + OTP.blockMs)
    return fail('otpBlocked')
  }
  otps.delete(msisdn)
}

const allowed = (offer: StockOffer): boolean => {
  if (!actor) return true
  const { type } = me().session
  if (type === 'corporate') return offer.categories.includes('internet')
  return !offer.types || offer.types.includes(type)
}

/** Sample rate. */
const taxIn = (price: number) => round(price - price / 1.2)
const byAmount = (amount: number) => OFFERS.find((o) => o.price === amount && !o.types)

function findOffer(id: string): StockOffer {
  const offer = OFFERS.find((o) => o.id === id)
  return offer && allowed(offer) ? { ...offer, tax: taxIn(offer.price) } : fail('offerGone')
}

const planOf = (o: Offer): Plan => ({ days: o.days, gb: o.gb ?? 0, min: o.min ?? 0, sms: o.sms ?? 0 })

function quotePlan(plan: Plan): Offer {
  if (!(plan.gb || plan.min || plan.sms)) fail('planEmpty')
  const known = (['days', 'gb', 'min', 'sms'] as const).every((k) => PLAN[k].includes(plan[k]))
  if (!known || plan.gb > PLAN.maxGb[plan.days]!) fail('planNotAllowed')
  return {
    ...plan,
    id: `plan-${plan.days}-${plan.gb}-${plan.min}-${plan.sms}`,
    price: planPrice(plan),
    tax: taxIn(planPrice(plan)),
    categories: [],
    custom: true,
  }
}

const orderName = (o: Order): Bi => {
  if (o.kind === 'recharge') return { bn: 'রিচার্জ', en: 'Recharge' }
  if (o.kind === 'bill') return { bn: 'বিল পরিশোধ', en: 'Bill payment' }
  return { bn: 'প্যাক কেনা', en: 'Pack purchase' }
}

function move(o: StoredOrder, state: OrderState): void {
  o.state = state
  o.history = [...o.history, state]
  const c = customers[o.owner]
  const said: Partial<Record<OrderState, Bi>> = {
    complete: { bn: 'সম্পন্ন', en: 'complete' },
    refunding: { bn: 'চালু হয়নি, টাকা ফেরত শুরু হয়েছে', en: 'not delivered, refund started' },
    refunded: { bn: 'টাকা ফেরত হয়েছে', en: 'refunded' },
  }
  const word = said[state]
  if (state === 'refunded') useCoupon(o, false)
  if (c && word) {
    const name = orderName(o)
    c.notices.unshift(
      notice(
        'transaction',
        { bn: `${name.bn}: ${word.bn}`, en: `${name.en}: ${word.en}` },
        { bn: formatMoney(o.amount, 'bn'), en: formatMoney(o.amount, 'en') },
      ),
    )
  }
  emit()
}

function useCoupon(o: StoredOrder, used: boolean): void {
  const m = customers[o.owner]?.member
  if (m && o.couponId) m.coupons = m.coupons.map((c) => (c.id === o.couponId ? { ...c, used } : c))
}

function complete(o: StoredOrder): void {
  if (o.state !== 'delivering') return
  o.unconfirmed = false
  const c = customers[o.owner]
  if (c) {
    const a = c.account
    const own = o.target === a.msisdn
    if (o.offer && own) {
      addPacks(c, o.offer)
      if (o.offer.custom) c.lastPlan = planOf(o.offer)
    } else if (o.kind === 'recharge' && own) {
      o.loanRepaid = Math.min(a.loan, o.amount)
      a.loan = round(a.loan - o.loanRepaid)
      charge(c, o.loanRepaid - o.amount)
    } else if (o.kind === 'bill') {
      a.due = { ...a.due!, amount: Math.max(0, round(a.due!.amount - o.amount)) }
      charge(c, -o.amount)
    }
    c.updatedAt = now()
    const earned = Math.floor(o.amount / 10)
    if (earned) addPoints(c.member, earned, orderName(o))
  }
  move(o, 'complete')
}

function deliver(o: StoredOrder): void {
  const c = customers[o.owner]
  useCoupon(o, true)
  // The balance part is taken only after the digital part succeeded (BR-04).
  if (o.fromBalance && c) {
    if (available(c) < o.fromBalance) {
      o.fromBalance = 0
      move(o, 'refunding')
      setTimeout(() => o.state === 'refunding' && move(o, 'refunded'), timing.refund)
      return
    }
    charge(c, o.fromBalance)
  }
  move(o, 'delivering')
  setTimeout(() => {
    if (!orders.includes(o)) return
    if (o.outcome === 'unknown') {
      o.unconfirmed = true
      emit()
    } else if (o.outcome === 'undelivered') {
      move(o, 'refunding')
      setTimeout(() => {
        if (!orders.includes(o) || o.state !== 'refunding') return
        if (c && o.fromBalance) charge(c, -o.fromBalance)
        move(o, 'refunded')
      }, timing.refund)
    } else complete(o)
  }, timing.delivery)
}

const view = ({ owner: _owner, outcome: _outcome, ...o }: StoredOrder): Order => ({ ...o })

/** An order nobody paid for ends after 15 minutes (BR-18). */
function expire(o: StoredOrder): StoredOrder {
  if (o.state === 'pending' && Date.now() - Date.parse(o.createdAt) > ORDER_TTL_MS) move(o, 'failed')
  return o
}

/** Finds an order this session may see. */
function ownOrder(id: string): StoredOrder {
  const o = orders.find((x) => x.id === id && x.owner === (actor ?? 'guest'))
  if (!o) return fail('orderNotFound')
  return expire(o)
}

const daysIn = (from: Date, to: Date) => {
  if (!(from <= to)) return fail('dateRange')
  if (Date.now() - from.getTime() > (HISTORY_DAYS + 1) * DAY) return fail('dateTooOld')
  return Math.max(1, Math.round((to.getTime() - from.getTime()) / DAY))
}

const addPacks = (c: Customer, { gb, min, sms, days }: Partial<Plan> & { days: number }) => {
  const a = c.account
  if (gb) a.packs = [...a.packs, pack('data', gb, gb, days)]
  if (min) a.packs = [...a.packs, pack('voice', min, min, days)]
  if (sms) a.packs = [...a.packs, pack('sms', sms, sms, days)]
}

export const mockApi: SelfcareApi = {
  ...memberApi({
    wait,
    fail,
    emit,
    checkNumber,
    me: () => ({ ...me().session, member: me().member }),
    other: (msisdn) => (customers[msisdn] ?? addCustomer(msisdn)).member,
    spend(amount) {
      if (available(me()) < amount) fail('balanceLow')
      charge(me(), amount)
    },
    addPacks: (p) => addPacks(me(), p),
    once: (key) => !doneKeys.has(key) && !!doneKeys.add(key),
  }),
  async switchTo(msisdn) {
    await wait()
    const linked = me().member.links.some((l) => l.msisdn === msisdn && l.state === 'linked')
    if (!linked) fail('notAllowed')
    return (customers[msisdn] ?? addCustomer(msisdn)).session
  },
  subscribe(fn) {
    listeners.add(fn)
    return () => void listeners.delete(fn)
  },
  setActor(session) {
    actor = session?.msisdn ?? null
    // A restored session whose sample record is gone after a restart.
    if (session && !customers[session.msisdn]) addCustomer(session.msisdn)
    // Screens that stay open while the account is switched must read again.
    if (session) emit()
  },

  async requestOtp(value, purpose) {
    await wait()
    const msisdn = purpose === 'track' ? formatIdentifier(value) : checkNumber(value)
    if (!isMobile(msisdn)) fail('numberInvalid')
    if ((blocks.get(msisdn) ?? 0) > Date.now()) fail('otpBlocked')
    otps.set(msisdn, { expires: Date.now() + OTP.ttlMs, tries: 0 })
  },
  async signIn(value, code) {
    await wait()
    const msisdn = checkNumber(value)
    verifyOtp(msisdn, code)
    return (customers[msisdn] ?? addCustomer(msisdn)).session
  },
  async verifyPin(pin) {
    await wait()
    const c = me()
    if (c.pinTries >= PIN_TRIES) fail('pinBlocked')
    if (formatIdentifier(pin) !== c.pin) {
      c.pinTries += 1
      if (c.pinTries >= PIN_TRIES) fail('pinBlocked')
      fail('pinWrong', { left: PIN_TRIES - c.pinTries })
    }
    c.pinTries = 0
  },
  async resetPin(code, pin) {
    await wait()
    const c = me()
    if (!/^\d{4}$/.test(formatIdentifier(pin))) fail('pinFormat')
    verifyOtp(c.session.msisdn, code)
    c.pin = formatIdentifier(pin)
    c.pinTries = 0
  },
  async changePin(pin) {
    await wait()
    if (!/^\d{4}$/.test(formatIdentifier(pin))) fail('pinFormat')
    me().pin = formatIdentifier(pin)
  },
  async deleteAccount() {
    await wait()
    const c = me()
    const blank = customer(c.session, c.account, [])
    Object.assign(c, { profile: { ...blank.profile, interests: [] }, favourites: [], notices: [], tickets: [], pin: '1234', pinTries: 0 })
    // Nothing may keep charging or stay linked to a deleted account.
    for (const { msisdn } of c.member.links) {
      const them = customers[msisdn]?.member
      if (them) them.links = them.links.filter((l) => l.msisdn !== c.session.msisdn)
    }
    c.member = { ...c.member, methods: [], links: [], autoPay: { ...c.member.autoPay, on: false, methodId: null } }
    c.consents = { marketing: { given: false, at: now() }, personal: { given: false, at: now() }, location: { given: false, at: now() } }
  },

  async getAccount() {
    await wait()
    return toAccount(me())
  },
  async refreshAccount() {
    await wait()
    me().updatedAt = now()
    emit()
    return toAccount(me())
  },
  async getPackages() {
    await wait()
    return PACKAGES
  },
  async changePackage(id) {
    await wait()
    if (me().session.type !== 'prepaid') fail('notAllowed')
    me().account.packageId = id
    emit()
  },
  async transfer(to, amount, key) {
    await wait()
    if (doneKeys.has(key)) return
    const c = me()
    const target = checkNumber(to)
    if (c.session.type !== 'prepaid') fail('notAllowed')
    if (target === c.session.msisdn) fail('ownNumber')
    if (!(amount >= TRANSFER.min && amount <= TRANSFER.max)) fail('transferAmount')
    if (amount + TRANSFER.fee > c.account.balance) fail('balanceLow')
    doneKeys.add(key)
    charge(c, amount + TRANSFER.fee)
    const other = customers[target]
    if (other?.session.type === 'prepaid') charge(other, -amount)
    c.notices.unshift(
      notice('transaction', {
        bn: `${target} নম্বরে ৳ ${toBengaliDigits(String(amount))} পাঠানো হয়েছে`,
        en: `৳ ${amount} sent to ${target}`,
      }),
    )
    emit()
  },
  async takeLoan(key) {
    await wait()
    if (doneKeys.has(key)) return
    const c = me()
    if (c.session.type !== 'prepaid') fail('notAllowed')
    if (c.account.loan > 0) fail('loanOpen')
    doneKeys.add(key)
    c.account.loan = LOAN.amount + LOAN.fee
    charge(c, -LOAN.amount)
    emit()
  },

  async getOffers() {
    await wait()
    return OFFERS.filter(allowed)
  },
  async getOffer(id) {
    await wait()
    const plan = /^plan-(\d+)-(\d+)-(\d+)-(\d+)$/.exec(id)
    if (!plan) return findOffer(id)
    const [days, gb, min, sms] = plan.slice(1).map(Number) as [number, number, number, number]
    return quotePlan({ days, gb, min, sms })
  },
  async checkTarget(offerId, value) {
    await wait()
    const target = checkNumber(value)
    if (target === actor || offerId.startsWith('plan-')) return
    if (findOffer(offerId).types || me().session.type === 'corporate') fail('targetNotEligible')
  },
  async getPlanOptions() {
    await wait()
    const popular = { days: 7, gb: 5, min: 50, sms: 0 }
    const saving = { days: 30, gb: 30, min: 300, sms: 100 }
    const last = actor ? me().lastPlan : undefined
    return {
      ...PLAN,
      presets: [
        { id: 'popular', plan: popular, price: planPrice(popular) },
        { id: 'saving', plan: saving, price: planPrice(saving) },
        ...(last ? [{ id: 'last' as const, plan: last, price: planPrice(last) }] : []),
      ],
    }
  },
  async quote(plan) {
    await wait()
    return quotePlan(plan)
  },

  async offerForAmount(amount) {
    return byAmount(amount) ?? null
  },

  async createOrder({ demo = 'ok', ...draft }, key) {
    await wait()
    const known = ordersByKey.get(key)
    if (known) return view(ownOrder(known))
    const target = checkNumber(draft.target)
    const c = draft.kind === 'recharge' && !actor ? null : me()

    let offer: Offer | undefined
    let discount: number | undefined
    if (draft.kind === 'pack') {
      if (!draft.offer) return fail('offerGone')
      offer = draft.offer.custom ? quotePlan(planOf(draft.offer)) : findOffer(draft.offer.id)
      if (draft.couponId) {
        const coupon = c?.member.coupons.find((x) => x.id === draft.couponId)
        const good = coupon && !coupon.used && Date.parse(coupon.until) > Date.now() && offer.price >= coupon.min
        discount = good ? coupon.off : fail('couponGone')
      }
      const price = (demo === 'priceChanged' ? offer.price + 10 : offer.price) - (discount ?? 0)
      if (draft.amount !== price) fail('priceChanged', { price })
    } else if (draft.kind === 'recharge') {
      if (!Number.isInteger(draft.amount) || draft.amount < RECHARGE.min || draft.amount > RECHARGE.max)
        fail('rechargeAmount')
      if (!c && !isMobile(draft.contact ?? '')) fail('contactInvalid')
      offer = byAmount(draft.amount)
    } else if (!c?.account.due || !Number.isInteger(draft.amount) || draft.amount < BILL_MIN) {
      fail('billAmount')
    }

    const can = c ? available(c) : 0
    if (draft.kind !== 'pack' && draft.method !== 'digital') fail('notAllowed')
    if (draft.method === 'balance' && can < draft.amount) fail('balanceLow')
    const fromBalance =
      draft.method === 'balance' ? draft.amount : draft.method === 'mixed' ? Math.min(can, draft.amount) : 0

    const o: StoredOrder = {
      ...draft,
      target,
      offer,
      id: `TT${String(Date.now()).slice(-7)}${String(orders.length + 10)}`,
      fromBalance,
      discount,
      digital: round(draft.amount - fromBalance),
      state: 'created',
      history: ['created'],
      createdAt: now(),
      owner: actor ?? 'guest',
      outcome: demo,
    }
    orders.unshift(o)
    ordersByKey.set(key, o.id)
    move(o, 'pending')
    if (o.digital === 0) deliver(o)
    return view(o)
  },
  async settlePayment(id, paid, via) {
    await wait()
    const o = ownOrder(id)
    if (o.state !== 'pending') return view(o)
    o.via = via
    if (!paid || o.outcome === 'declined') move(o, 'failed')
    else deliver(o)
    return view(o)
  },
  async getOrder(id) {
    await wait()
    return view(ownOrder(id))
  },
  async checkOrder(id) {
    await wait()
    const o = ownOrder(id)
    if (o.unconfirmed) complete(o)
    return view(o)
  },
  async getOrders() {
    await wait()
    return orders.filter((o) => o.owner === me().session.msisdn).map((o) => view(expire(o)))
  },
  async findGuestOrder(id, contact) {
    await wait()
    const found = orders.some(
      (o) => o.owner === 'guest' && o.id === id && o.contact === formatIdentifier(contact),
    )
    if (!found) fail('orderNotFound')
  },
  async openGuestOrder(id, contact, code) {
    await wait()
    verifyOtp(formatIdentifier(contact), code)
    return view(ownOrder(id))
  },

  async getUsage(from, to) {
    await wait()
    const k = daysIn(from, to) / 30
    return {
      from: from.toISOString(),
      to: to.toISOString(),
      calls: Math.round(260 * k),
      data: Math.round(114 * k) / 10,
      sms: Math.round(48 * k),
      subs: 0,
      updatedAt: me().updatedAt,
    }
  },
  async getUsageDetail(kind: UsageKind, from, to) {
    await wait()
    me()
    const span = daysIn(from, to) * DAY
    if (kind === 'subs') return []
    return Array.from({ length: 8 }, (_, i) => ({
      id: String(i),
      peer: kind === 'data' ? undefined : `0150000${1000 + i * 137}`,
      at: new Date(to.getTime() - (span * (i + 0.5)) / 8).toISOString(),
      amount: kind === 'calls' ? ((i * 3) % 11) + 1 : kind === 'data' ? 120 + i * 83 : 1,
    }))
  },
  async getBills(roaming): Promise<Bill[]> {
    await wait()
    if (me().session.type !== 'postpaid') fail('notAllowed')
    const today = new Date()
    return Array.from({ length: 6 }, (_, i) => {
      const total = roaming ? 0 : 520 + ((i + 1) * 37) % 190
      const calls = round(total * 0.6)
      const data = round(total * 0.25)
      const month = new Date(Date.UTC(today.getFullYear(), today.getMonth() - i - 1, 15))
      return { id: String(i), month: month.toISOString(), calls, data, other: round(total - calls - data), total }
    })
  },

  async getFavourites() {
    await wait()
    return [...me().favourites]
  },
  async toggleFavourite(offer) {
    await wait()
    const c = me()
    const has = c.favourites.some((f) => f.id === offer.id)
    c.favourites = has ? c.favourites.filter((f) => f.id !== offer.id) : [...c.favourites, offer]
    emit()
  },
  async getNotices() {
    await wait()
    return me().notices.map((n) => ({ ...n }))
  },
  async markNoticesRead() {
    await wait()
    me().notices.forEach((n) => (n.unread = false))
    emit()
  },
  async getStores() {
    await wait()
    return STORES
  },
  async getTickets() {
    await wait()
    return [...me().tickets]
  },
  async raiseTicket(input) {
    await wait()
    if (!input.place.trim()) fail('placeNeeded')
    const ticket = { ...input, place: input.place.trim(), id: `NC-${20480 + ++serial}`, at: now() }
    me().tickets.unshift(ticket)
    emit()
    return ticket
  },
  async sendFeedback() {
    await wait()
  },
  async getProfile() {
    await wait()
    return { ...me().profile }
  },
  async saveProfile(patch) {
    await wait()
    if (patch.email && !/^\S+@\S+\.\S+$/.test(patch.email)) fail('emailInvalid')
    Object.assign(me().profile, patch)
    emit()
  },
  async setInterest(id, on) {
    await wait()
    const p = me().profile
    p.interests = [...p.interests.filter((x) => x !== id), ...(on ? [id] : [])]
    emit()
  },
  async getConsents() {
    await wait()
    return { ...me().consents }
  },
  async setConsent(id, given) {
    await wait()
    me().consents = { ...me().consents, [id]: { given, at: now() } }
    emit()
  },
}

/** Any other Teletalk number signs in as a new prepaid customer. */
function addCustomer(msisdn: string): Customer {
  const base = seed()['01500000001']!
  customers[msisdn] = {
    ...base,
    session: { ...base.session, msisdn, name: { bn: 'টেলিটক গ্রাহক', en: 'Teletalk customer' } },
    account: { ...base.account, msisdn },
    member: newMember('prepaid', msisdn),
  }
  return customers[msisdn]
}
