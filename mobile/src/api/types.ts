import type { MemberApi } from './member'

/** The contract between the screens and Teletalk's backend (SRS section 6). */

export type Bi = { bn: string; en: string }
export type CustomerType = 'prepaid' | 'postpaid' | 'corporate'
/** Who is looking: a signed-in customer type, or a guest. */
export type Who = CustomerType | 'guest'

export interface Session {
  msisdn: string
  name: Bi
  type: CustomerType
}

export type PackKind = 'data' | 'voice' | 'sms'

export interface ActivePack {
  id: string
  kind: PackKind
  left: number
  total: number
  until: string
  note?: Bi
}

export interface Account {
  msisdn: string
  /** When this number joined the network. */
  joined: string
  network: '3G' | '4G'
  type: CustomerType
  /** What can be spent now: prepaid balance, or unused credit. */
  available: number
  expires?: string
  credit?: { limit: number; used: number }
  due?: { amount: number; by: string }
  /** Emergency balance still to be repaid, fee included. */
  loan: number
  packageId: PackageId
  packs: ActivePack[]
  updatedAt: string
}

export type PackageId = 'genz' | 'agami' | 'bornomala' | 'postpaid' | 'corporate'
export interface TariffPackage {
  id: PackageId
  name: Bi
  callRate: number
  dataRate: number
}

export type CategoryId =
  | 'best'
  | 'internet'
  | 'minutes'
  | 'bundles'
  | 'myOffer'
  | 'cashback'
  | 'rateCutter'
  | 'special'

export interface Plan {
  days: number
  gb: number
  min: number
  sms: number
}

export interface Offer extends Partial<Plan> {
  id: string
  days: number
  price: number
  /** The tax inside `price`, as the server states it. */
  tax?: number
  categories: CategoryId[]
  /** Call rate in taka a minute, for rate cutters. */
  rate?: number
  badge?: 'popular' | 'value' | 'limited'
  cashback?: number
  segment?: Bi
  /** Server time a limited deal ends. */
  endsAt?: string
  /** Built by the customer rather than taken from the catalogue. */
  custom?: boolean
}

export interface PlanOptions {
  days: number[]
  gb: number[]
  min: number[]
  sms: number[]
  /** Largest data volume the catalogue allows for each validity. */
  maxGb: Record<number, number>
  presets: { id: 'popular' | 'saving' | 'last'; plan: Plan; price: number }[]
}

export type PayMethod = 'balance' | 'digital' | 'mixed'

/** SRS section 5. Every paid order ends `complete` or `refunded`. */
export type OrderState =
  | 'created'
  | 'pending'
  | 'delivering'
  | 'complete'
  | 'failed'
  | 'refunding'
  | 'refunded'

export type OrderKind = 'pack' | 'recharge' | 'bill'

/** Demo only: what the mock does with the next order. */
export type Outcome = 'ok' | 'declined' | 'unknown' | 'undelivered' | 'priceChanged'

/** How the digital part was paid. The only thing the gateway tells us about it. */
export type PayChannel = 'bkash' | 'nagad' | 'card' | 'bank'

export interface OrderDraft {
  kind: OrderKind
  target: string
  /** The price the customer was shown. The server rechecks it (BR-02). */
  amount: number
  method: PayMethod
  offer?: Offer
  autoRenew?: boolean
  couponId?: string
  /** A guest's number for payment news. */
  contact?: string
  demo?: Outcome
}

export interface Order extends Omit<OrderDraft, 'demo'> {
  id: string
  fromBalance: number
  digital: number
  via?: PayChannel
  /** Taken off by a coupon; already out of `amount`. */
  discount?: number
  state: OrderState
  history: OrderState[]
  createdAt: string
  /** Delivery has no confirmed answer yet (BR-05): neither done nor failed. */
  unconfirmed?: boolean
  loanRepaid?: number
}

export type UsageKind = 'calls' | 'data' | 'sms' | 'subs'
export interface UsageSummary {
  from: string
  to: string
  calls: number
  data: number
  sms: number
  subs: number
  updatedAt: string
}
export interface UsageEntry {
  id: string
  /** The other party's number; absent for data. */
  peer?: string
  at: string
  amount: number
}

export interface Bill {
  id: string
  month: string
  calls: number
  data: number
  other: number
  total: number
}

export type NoticeKind = 'transaction' | 'alert' | 'offer'
export interface Notice {
  id: string
  kind: NoticeKind
  title: Bi
  body?: Bi
  at: string
  unread: boolean
}

export interface Store {
  id: string
  name: Bi
  area: Bi
  kind: 'care' | 'point'
  km: number
}

export type Problem = 'noSignal' | 'slowData' | 'callDrop' | 'poorSound'
export interface Ticket {
  id: string
  problem: Problem
  place: string
  details: string
  at: string
}

export interface Profile {
  displayName: string
  gender: '' | 'female' | 'male' | 'other'
  location: string
  email: string
  /** From the SIM registration, masked. Read-only. */
  birth: string
  interests: string[]
}

export type ConsentId = 'marketing' | 'personal' | 'location'
export type Consents = Record<ConsentId, { given: boolean; at: string }>

export type OtpPurpose = 'signIn' | 'pin' | 'track'

export interface SelfcareApi extends MemberApi {
  /** Fires after anything changes, standing in for a push from the server. */
  subscribe(fn: () => void): () => void
  /** Whose token the calls carry. Null is a guest. */
  setActor(session: Session | null): void

  requestOtp(msisdn: string, purpose: OtpPurpose): Promise<void>
  signIn(msisdn: string, code: string): Promise<Session>
  verifyPin(pin: string): Promise<void>
  resetPin(code: string, pin: string): Promise<void>
  changePin(pin: string): Promise<void>
  deleteAccount(): Promise<void>
  /** A session for a number that is linked to this one (ACC-07). */
  switchTo(msisdn: string): Promise<Session>

  getAccount(): Promise<Account>
  refreshAccount(): Promise<Account>
  getPackages(): Promise<TariffPackage[]>
  changePackage(id: PackageId): Promise<void>
  transfer(to: string, amount: number, key: string): Promise<void>
  takeLoan(key: string): Promise<void>

  getOffers(): Promise<Offer[]>
  getOffer(id: string): Promise<Offer>
  checkTarget(offerId: string, msisdn: string): Promise<void>
  getPlanOptions(): Promise<PlanOptions>
  quote(plan: Plan): Promise<Offer>
  /** The pack a recharge of exactly this amount turns on (PAY-02). */
  offerForAmount(amount: number): Promise<Offer | null>

  /** `key` makes a repeat return the first result and never charge again. */
  createOrder(draft: OrderDraft, key: string): Promise<Order>
  /** What the gateway tells the server, never what the app claims. */
  settlePayment(orderId: string, paid: boolean, via?: PayChannel): Promise<Order>
  getOrder(id: string): Promise<Order>
  checkOrder(id: string): Promise<Order>
  getOrders(): Promise<Order[]>
  findGuestOrder(id: string, contact: string): Promise<void>
  openGuestOrder(id: string, contact: string, code: string): Promise<Order>

  getUsage(from: Date, to: Date): Promise<UsageSummary>
  getUsageDetail(kind: UsageKind, from: Date, to: Date): Promise<UsageEntry[]>
  getBills(roaming: boolean): Promise<Bill[]>

  getFavourites(): Promise<Offer[]>
  toggleFavourite(offer: Offer): Promise<void>
  getNotices(): Promise<Notice[]>
  markNoticesRead(): Promise<void>
  getStores(): Promise<Store[]>
  getTickets(): Promise<Ticket[]>
  raiseTicket(input: Omit<Ticket, 'id' | 'at'>, key: string): Promise<Ticket>
  sendFeedback(rating: number, text: string): Promise<void>
  getProfile(): Promise<Profile>
  saveProfile(patch: Partial<Profile>): Promise<void>
  /** One at a time, so two quick taps cannot overwrite each other. */
  setInterest(id: string, on: boolean): Promise<void>
  getConsents(): Promise<Consents>
  setConsent(id: ConsentId, given: boolean): Promise<void>
}
