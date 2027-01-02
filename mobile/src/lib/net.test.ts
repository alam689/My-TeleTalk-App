import type NetInfoModule from '@react-native-community/netinfo'

type Report = Parameters<typeof NetInfoModule.addEventListener>[0]

let report: Report
const configure = jest.fn()

const signal = (up: boolean) =>
  report({ isConnected: up, isInternetReachable: up } as Parameters<Report>[0])

/** A fresh copy each time, wired to a connection the test can change. */
function load(os: 'android' | 'web' = 'android'): typeof import('./net') {
  jest.resetModules()
  configure.mockClear()
  require('react-native').Platform.OS = os
  jest.doMock('@react-native-community/netinfo', () => ({
    __esModule: true,
    default: {
      configure,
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

describe('the web connection check', () => {
  const before = process.env.EXPO_PUBLIC_BASE_URL
  afterEach(() => {
    if (before === undefined) delete process.env.EXPO_PUBLIC_BASE_URL
    else process.env.EXPO_PUBLIC_BASE_URL = before
  })

  it('asks the sub-path the app is served from, not the root of the domain', () => {
    process.env.EXPO_PUBLIC_BASE_URL = '/My-TeleTalk-App'
    load('web')
    expect(configure).toHaveBeenCalledWith({ reachabilityUrl: '/My-TeleTalk-App/' })
  })

  it('asks the root when there is no sub-path', () => {
    delete process.env.EXPO_PUBLIC_BASE_URL
    load('web')
    expect(configure).toHaveBeenCalledWith({ reachabilityUrl: '/' })
  })

  it('leaves the check on a phone alone', () => {
    load('android')
    expect(configure).not.toHaveBeenCalled()
  })
})
