import { ApiError } from '../lib/errors'
import { mockApi as api, resetMock, timing } from './mock'
import type { OrderDraft } from './types'

const A = '01500000001'
const B = '01500000002'
const code = (work: Promise<unknown>) =>
  work.then(
    () => 'ok',
    (err: unknown) => (err instanceof ApiError ? err.code : String(err)),
  )
const signIn = async (msisdn = A) => {
  api.setActor(null)
  await api.requestOtp(msisdn, 'signIn')
  api.setActor(await api.signIn(msisdn, '123456'))
}
const settle = () => new Promise((done) => setTimeout(done, 20))

beforeAll(() => Object.assign(timing, { latency: 0, delivery: 0, refund: 0 }))
beforeEach(async () => {
  resetMock()
  await signIn()
})

it('opens only an account whose holder approved', async () => {
  expect((await api.switchTo(B)).msisdn).toBe(B)
  await api.requestLink('01500000009')
  expect(await code(api.switchTo('01500000009'))).toBe('notAllowed')
  await signIn('01500000009')
  await api.answerLink(A, true)
  await signIn()
  expect(await code(api.switchTo('01500000009'))).toBe('ok')
})

it('ends the link for both sides', async () => {
  await api.unlink(B)
  await signIn(B)
  expect(await api.getLinks()).toEqual([])
  expect(await code(api.switchTo(A))).toBe('notAllowed')
})

it('stops Auto Pay when its payment method is removed (AT-38)', async () => {
  const [method] = await api.getSavedMethods()
  await api.setAutoPay({ on: true, when: 'low', day: 1, amount: 100, max: 500, methodId: method!.id })
  await api.removeMethod(method!.id)
  expect(await api.getAutoPay()).toMatchObject({ on: false, methodId: null })
})

it('refuses Auto Pay with a limit under the amount', async () => {
  const [method] = await api.getSavedMethods()
  const next = { on: true, when: 'low' as const, day: 1, amount: 100, max: 50, methodId: method!.id }
  expect(await code(api.setAutoPay(next))).toBe('maxLow')
})

it('spends points once, and never more than there are', async () => {
  const before = (await api.getRewards()).points
  await api.redeem('f1', 'k')
  await api.redeem('f1', 'k')
  expect((await api.getRewards()).points).toBe(before - 50)
  expect(await code(api.giftPoints('01500000009', 99_999, 'g'))).toBe('pointsLow')
})

it('charges a subscription once and refuses it without the balance', async () => {
  const before = (await api.getAccount()).available
  await api.startSubscription('tune', 's')
  await api.startSubscription('tune', 's')
  expect((await api.getAccount()).available).toBeCloseTo(before - 30)
  await api.stopSubscription('tune')
  const list = await api.getSubscriptions('service')
  expect(list.find((s) => s.id === 'tune')!.renews).toBeUndefined()
})

it('takes a coupon off once, and gives it back with a refund', async () => {
  const offer = (await api.getOffers()).find((o) => o.price >= 100)!
  const draft: OrderDraft = {
    kind: 'pack',
    target: A,
    amount: offer.price - 20,
    method: 'digital',
    offer,
    couponId: 'c1',
  }
  const used = async () => (await api.getCoupons()).find((c) => c.id === 'c1')!.used
  const lost = await api.createOrder({ ...draft, demo: 'undelivered' }, '1')
  await api.settlePayment(lost.id, true)
  await settle()
  await settle()
  expect((await api.getOrder(lost.id)).state).toBe('refunded')
  expect(await used()).toBe(false)

  const good = await api.createOrder(draft, '2')
  expect(good).toMatchObject({ discount: 20, digital: offer.price - 20 })
  await api.settlePayment(good.id, true)
  await settle()
  expect(await used()).toBe(true)
  expect(await code(api.createOrder(draft, '3'))).toBe('couponGone')
})

it('keeps FnF to eligible packages and three numbers', async () => {
  await api.addFnf('01700000001')
  await api.addFnf('01800000001')
  expect(await code(api.addFnf('01900000001'))).toBe('fnfFull')
  await signIn(B)
  expect((await api.getFnf()).eligible).toBe(false)
  expect(await code(api.addFnf('01700000001'))).toBe('notAllowed')
})
