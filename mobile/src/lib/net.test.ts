import type NetInfoModule from '@react-native-community/netinfo'

type Report = Parameters<typeof NetInfoModule.addEventListener>[0]

let report: Report

const signal = (up: boolean) =>
  report({ isConnected: up, isInternetReachable: up } as Parameters<Report>[0])

/** A fresh copy each time, wired to a connection the test can change. */
function load(): typeof import('./net') {
  jest.resetModules()
  jest.doMock('@react-native-community/netinfo', () => ({
    __esModule: true,
    default: {
      addEventListener: (fn: Report) => {
        report = fn
        return () => undefined
      },
    },
  }))
  return require('./net')
}

it('keeps the demo offline switch on when the connection reports again', () => {
  const net = load()
  net.setOnlineForTesting(false)
  signal(true)
  expect(net.isOnline()).toBe(false)
  net.setOnlineForTesting(true)
  expect(net.isOnline()).toBe(true)
})

it('does not claim to be online when only the demo switch is turned off', () => {
  const net = load()
  signal(false)
  net.setOnlineForTesting(false)
  net.setOnlineForTesting(true)
  expect(net.isOnline()).toBe(false)
})

it('tells listeners only when the answer changes', () => {
  const net = load()
  const heard = jest.fn()
  net.subscribeOnline(heard)
  signal(true)
  signal(false)
  signal(false)
  expect(heard).toHaveBeenCalledTimes(1)
})
