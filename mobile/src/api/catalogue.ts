import type { Bi, CustomerType, Offer, Plan, PlanOptions, Store, TariffPackage } from './types'

/** Invented for this build. Not Teletalk's catalogue, prices or addresses. */

const DAY = 86_400_000

export type StockOffer = Offer & { types?: CustomerType[] }

export const OFFERS: StockOffer[] = [
  { id: 'd2', categories: ['best', 'internet'], gb: 2, days: 3, price: 49 },
  { id: 'd10', categories: ['best', 'internet'], gb: 10, days: 7, price: 149, badge: 'popular' },
  { id: 'd25', categories: ['internet'], gb: 25, days: 30, price: 399 },
  { id: 'd1', categories: ['internet'], gb: 1, days: 1, price: 19 },
  { id: 'm100', categories: ['minutes'], min: 100, days: 7, price: 69 },
  { id: 'm400', categories: ['best', 'minutes'], min: 400, days: 30, price: 269 },
  {
    id: 'b15',
    categories: ['best', 'bundles'],
    gb: 15,
    min: 300,
    sms: 100,
    days: 30,
    price: 449,
    badge: 'value',
  },
  { id: 'b5', categories: ['bundles'], gb: 5, min: 100, days: 7, price: 139 },
  { id: 'b40', categories: ['bundles'], gb: 40, min: 800, sms: 200, days: 30, price: 799 },
  {
    id: 'c20',
    categories: ['cashback'],
    gb: 20,
    days: 30,
    price: 349,
    cashback: 30,
    types: ['prepaid', 'postpaid'],
  },
  { id: 'r99', categories: ['rateCutter'], rate: 0.99, days: 15, price: 39, types: ['prepaid'] },
  {
    id: 'x6',
    categories: ['myOffer'],
    gb: 6,
    min: 60,
    days: 7,
    price: 99,
    badge: 'limited',
    endsAt: new Date(Date.now() + 5 * 3_600_000).toISOString(),
    types: ['prepaid', 'postpaid'],
  },
  {
    id: 'g12',
    categories: ['special'],
    gb: 12,
    min: 120,
    days: 30,
    price: 229,
    segment: { bn: 'জেন-জি প্যাকেজ', en: 'Gen-Z package' },
    types: ['prepaid'],
  },
]

export const PACKAGES: TariffPackage[] = [
  { id: 'genz', name: { bn: 'জেন-জি', en: 'Gen-Z' }, callRate: 1.2, dataRate: 0.5 },
  { id: 'agami', name: { bn: 'আগামী', en: 'Agami' }, callRate: 1.1, dataRate: 0.5 },
  { id: 'bornomala', name: { bn: 'বর্ণমালা', en: 'Bornomala' }, callRate: 1.05, dataRate: 0.5 },
  { id: 'postpaid', name: { bn: 'পোস্টপেইড স্ট্যান্ডার্ড', en: 'Postpaid standard' }, callRate: 1, dataRate: 0.4 },
  { id: 'corporate', name: { bn: 'কর্পোরেট', en: 'Corporate' }, callRate: 0.8, dataRate: 0.3 },
]

export const PLAN: Omit<PlanOptions, 'presets'> = {
  days: [1, 3, 7, 15, 30],
  gb: [0, 1, 5, 10, 20, 30, 50],
  min: [0, 50, 100, 300, 500],
  sms: [0, 50, 100, 200],
  maxGb: { 1: 5, 3: 10, 7: 20, 15: 30, 30: 50 },
}

export const planPrice = (p: Plan) =>
  Math.round(
    (p.gb * 11 * (1 - p.gb / 160) + p.min * 0.5 + p.sms * 0.12) * (0.65 + p.days / 75) + 4,
  )

const store = (id: string, name: Bi, area: Bi, kind: Store['kind'], km: number): Store => ({
  id,
  name,
  area,
  kind,
  km,
})

export const STORES: Store[] = [
  store('s1', { bn: 'মতিঝিল কাস্টমার কেয়ার', en: 'Motijheel Customer Care' }, { bn: 'মতিঝিল, ঢাকা', en: 'Motijheel, Dhaka' }, 'care', 5.4),
  store('s2', { bn: 'মিরপুর কাস্টমার কেয়ার', en: 'Mirpur Customer Care' }, { bn: 'মিরপুর, ঢাকা', en: 'Mirpur, Dhaka' }, 'care', 2.1),
  store('s3', { bn: 'উত্তরা সার্ভিস পয়েন্ট', en: 'Uttara Service Point' }, { bn: 'উত্তরা, ঢাকা', en: 'Uttara, Dhaka' }, 'point', 8.9),
  store('s4', { bn: 'আগ্রাবাদ কাস্টমার কেয়ার', en: 'Agrabad Customer Care' }, { bn: 'আগ্রাবাদ, চট্টগ্রাম', en: 'Agrabad, Chattogram' }, 'care', 214),
  store('s5', { bn: 'জিন্দাবাজার সার্ভিস পয়েন্ট', en: 'Zindabazar Service Point' }, { bn: 'জিন্দাবাজার, সিলেট', en: 'Zindabazar, Sylhet' }, 'point', 198),
]

export const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString()
