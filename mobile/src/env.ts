/**
 * This is a frontend-only build: every call is answered by `src/api/mock.ts`.
 * When Teletalk supplies an API, give `src/api/index.ts` a real client and set
 * `useMockApi` from its base URL; demo hints then disappear with the mock.
 */
export const env = {
  useMockApi: true,
  isDev: __DEV__,
  isProd: !__DEV__,
} as const
