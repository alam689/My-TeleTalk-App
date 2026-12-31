import { ApiError } from '../lib/errors'
import { LOAN, OTP } from './rules'
import { mockApi as api, resetMock, timing } from './mock'
import type { Order, OrderDraft } from './types'

/** The order and sign-in rules of SRS section 5, against the pretended server. */

const code = async (work: Promise<unknown>) => {
  try {
    await work
    return 'ok'
  } catch (err) {
    return err instanceof ApiError ? err.code : String(err)
  }
}
const signIn = async (msisdn = '01500000001') => {
  await api.requestOtp(msisdn, 'signIn')
  api.setActor(await api.signIn(msisdn, '123456'))
}
const settle = () => new Promise((done) => setTimeout(done, 20))
const recharge = (over: Partial<OrderDraft> = {}): OrderDraft => ({
  kind: 'recharge',
  target: '01500000001',
  amount: 55,
  method: 'digital',
  ...over,
})
const pay = async (draft: OrderDraft, key: string): Promise<Order> => {
  const { id } = await api.createOrder(draft, key)
  await api.settlePayment(id, true)
  await settle()
  return api.getOrder(id)
}

beforeAll(() => Object.assign(timing, { latency: 0, delivery: 0, refund: 0 }))
beforeEach(() => resetMock())

describe('sign-in', () => {
  it('blocks this device after five wrong codes', async () => {
    await api.requestOtp('01500000001', 'signIn')
    for (let i = 1; i < OTP.tries; i++)
      expect(await code(api.signIn('01500000001', '000000'))).toBe('otpWrong')
    expect(await code(api.signIn('01500000001', '000000'))).toBe('otpBlocked')
    expect(await code(api.requestOtp('01500000001', 'signIn'))).toBe('otpBlocked')
  })

  it('accepts a number that moved to Teletalk and refuses one that did not', async () => {
    expect(await code(api.requestOtp('01700000016', 'signIn'))).toBe('ok')
    expect(await code(api.requestOtp('01700000099', 'signIn'))).toBe('notTeletalk')
  })

  it('reads a number typed in Bengali digits', async () => {
    expect(await code(api.requestOtp('০১৫০০০০০০০১', 'signIn'))).toBe('ok')
  })
})

describe('orders', () => {
  beforeEach(() => signIn())

  it('charges once when the same request is sent twice', async () => {
    const first = await api.createOrder(recharge(), 'k')
    const again = await api.createOrder(recharge(), 'k')
    expect(again.id).toBe(first.id)
    expect(await api.getOrders()).toHaveLength(1)
  })

  it('adds a recharge to the balance only when it completes', async () => {
    const before = (await api.getAccount()).available
    const { id } = await api.createOrder(recharge(), 'k')
    expect((await api.getAccount()).available).toBe(before)
    await api.settlePayment(id, true)
    await settle()
    expect((await api.getAccount()).available).toBeCloseTo(before + 55)
  })

  it('takes nothing when the payment is declined', async () => {
    const before = (await api.getAccount()).available
    const order = await pay(recharge({ demo: 'declined' }), 'k')
    expect(order.state).toBe('failed')
    expect((await api.getAccount()).available).toBe(before)
  })

  it('keeps an unknown result processing: neither done nor refunded', async () => {
    const order = await pay(recharge({ demo: 'unknown' }), 'k')
    expect(order).toMatchObject({ state: 'delivering', unconfirmed: true })
    expect((await api.checkOrder(order.id)).state).toBe('complete')
  })

  it('returns the balance when a pack is not delivered', async () => {
    const before = (await api.getAccount()).available
    const offer = (await api.getOffers()).find((o) => o.price <= before)!
    const { id } = await api.createOrder(
      {
        kind: 'pack',
        target: '01500000001',
        amount: offer.price,
        method: 'balance',
        offer,
        demo: 'undelivered',
      },
      'k',
    )
    await settle()
    await settle()
    expect((await api.getOrder(id)).state).toBe('refunded')
    expect((await api.getAccount()).available).toBeCloseTo(before)
  })

  it('takes the balance part of a mixed payment only after the digital part', async () => {
    const before = (await api.getAccount()).available
    const offer = (await api.getOffers()).find((o) => o.price > before)!
    const draft: OrderDraft = {
      kind: 'pack',
      target: '01500000001',
      amount: offer.price,
      method: 'mixed',
      offer,
    }
    const order = await api.createOrder(draft, 'k')
    expect(order.fromBalance + order.digital).toBeCloseTo(offer.price)
    expect((await api.getAccount()).available).toBe(before)
    await api.settlePayment(order.id, false)
    expect((await api.getAccount()).available).toBe(before)
  })

  it('refuses an old price instead of charging it', async () => {
    const offer = (await api.getOffers())[0]!
    const draft: OrderDraft = {
      kind: 'pack',
      target: '01500000001',
      amount: offer.price,
      method: 'digital',
      offer,
      demo: 'priceChanged',
    }
    expect(await code(api.createOrder(draft, 'k'))).toBe('priceChanged')
    expect(await api.getOrders()).toHaveLength(0)
  })

  it('repays emergency balance from the next recharge', async () => {
    const before = (await api.getAccount()).available
    await api.takeLoan('l')
    expect(await code(api.takeLoan('l2'))).toBe('loanOpen')
    const order = await pay(recharge(), 'k')
    expect(order.loanRepaid).toBe(LOAN.amount + LOAN.fee)
    expect(await api.getAccount()).toMatchObject({ loan: 0 })
    expect((await api.getAccount()).available).toBeCloseTo(
      before + LOAN.amount + 55 - LOAN.amount - LOAN.fee,
    )
  })

  it('does not send a transfer twice', async () => {
    const before = (await api.getAccount()).available
    await api.transfer('01500000009', 10, 't')
    const after = (await api.getAccount()).available
    await api.transfer('01500000009', 10, 't')
    expect(after).toBeLessThan(before - 9)
    expect((await api.getAccount()).available).toBe(after)
  })
})

it('hides a guest order from someone with the wrong contact number', async () => {
  api.setActor(null)
  const order = await pay(recharge({ contact: '01800000000' }), 'k')
  expect(await code(api.findGuestOrder(order.id, '01800000001'))).toBe('orderNotFound')
  expect(await code(api.findGuestOrder(order.id, '01800000000'))).toBe('ok')
})

it('shows an order nobody paid for as ended after 15 minutes (BR-18)', async () => {
  await signIn()
  const { id } = await api.createOrder(recharge(), 'late')
  const later = Date.now() + 16 * 60_000
  const clock = jest.spyOn(Date, 'now').mockReturnValue(later)
  const listed = (await api.getOrders()).find((o) => o.id === id)
  clock.mockRestore()
  expect(listed?.state).toBe('failed')
})

it('keeps every interest when several are switched at once', async () => {
  await signIn()
  await Promise.all(['music', 'news', 'travel'].map((id) => api.setInterest(id, true)))
  expect((await api.getProfile()).interests).toEqual(
    expect.arrayContaining(['music', 'news', 'travel']),
  )
})
