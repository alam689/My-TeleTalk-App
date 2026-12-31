import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import App from '../App'
import { resetMock, timing } from './api/mock'
import { i18n } from './i18n'
import { setOnlineForTesting } from './lib/net'
import { prefs, PrefKeys, vault } from './lib/storage'

/** The real app, from sign-in to a paid pack. */

jest.setTimeout(60_000)
beforeAll(() => Object.assign(timing, { latency: 0, delivery: 10, refund: 10 }))
beforeEach(async () => {
  resetMock()
  vault.clear()
  prefs.set(PrefKeys.promoDay, new Date().toDateString())
  await render(<App />)
  await screen.findByText(/সাইন ইন করুন|^Sign in$/)
  await act(() => i18n.changeLanguage('en'))
})

const press = async (name: string | RegExp) => {
  const found = await screen.findAllByRole('button', { name })
  await fireEvent.press(found[found.length - 1]!)
}
const signIn = async () => {
  await fireEvent.changeText(await screen.findByLabelText('Your Teletalk number'), '01500000001')
  await press('Send code')
  await fireEvent.changeText(await screen.findByLabelText('6-digit code'), '123456')
  await press('Sign in')
}

it('returns a guest to the pack they wanted after signing in (AT-02)', async () => {
  await press('Use as a guest')
  await fireEvent.press((await screen.findAllByTestId(/^offer-/))[0]!)
  await press('Sign in to buy')
  await signIn()
  await press(/^Pay now/)
  await waitFor(() => expect(screen.getByTestId('state-complete')).toBeOnTheScreen())
})

it('names the remedy when the number is not a Teletalk one', async () => {
  await fireEvent.changeText(await screen.findByLabelText('Your Teletalk number'), '01700000099')
  await press('Send code')
  expect(await screen.findByText(/does not serve this number/)).toBeOnTheScreen()
})

const recharge = async () => {
  await signIn()
  await press('Recharge')
  await fireEvent.changeText(await screen.findByLabelText('Amount in taka'), '55')
  await press('Continue to payment')
}
const fillAnd = async (name: string | RegExp) => {
  await press('Fill in demo details')
  await press(name)
}

it('pays by wallet: number, code, then PIN', async () => {
  await recharge()
  await press('Continue')
  await fillAnd('Continue')
  await screen.findByText('Step 2 of 3')
  await fillAnd('Continue')
  await screen.findByText('Step 3 of 3')
  await fillAnd(/^Pay ৳/)
  expect(await screen.findByTestId('state-complete')).toBeOnTheScreen()
  expect(screen.getByText('bKash')).toBeOnTheScreen()
})

it('ends the payment after three wrong wallet numbers', async () => {
  await recharge()
  await press('Continue')
  await fireEvent.changeText(await screen.findByLabelText('Wallet number'), '01711111111')
  for (const left of [2, 1]) {
    await press('Continue')
    expect(await screen.findByText(new RegExp(`Tries left: ${left}`))).toBeOnTheScreen()
  }
  await press('Continue')
  expect(await screen.findByTestId('state-failed')).toBeOnTheScreen()
})

it('changes nothing while offline, and says so', async () => {
  await signIn()
  await press('Account')
  await fireEvent.press((await screen.findAllByTestId('menu-Subscriptions'))[0]!)
  await press('Subscribe')
  await act(() => setOnlineForTesting(false))
  try {
    await press('Subscribe')
    expect((await screen.findAllByText(/^You are offline\. Nothing was changed/)).length).toBeGreaterThan(0)
  } finally {
    await act(() => setOnlineForTesting(true))
  }
})
