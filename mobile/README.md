# MyTeletalk app (frontend)

The Teletalk customer self-care app: Expo, React Native and TypeScript. It follows the
design pattern of Teletalk One Retailer and covers the release 1 customer screens of
SRS v1.2. There is no backend. Every price, balance and answer comes from a pretend
server in `src/api/mock.ts`, and all of it is sample data.

## Run it

```sh
npm install
npm run web        # in a browser
npm start          # then scan the code with Expo Go, or press a / i
npm run verify     # types, strings and tests
npm run export:web # static build in dist/
```

## Demo sign-in

| Number        | Customer                              |
| ------------- | ------------------------------------- |
| `01500000001` | Prepaid                               |
| `01500000002` | Postpaid, with a bill due             |
| `01500000003` | Corporate                             |
| `01700000016` | Moved to Teletalk from another operator |

Code `123456`, PIN `1234`. The dashed demo boxes choose what happens to a payment: accepted,
declined, unknown, not delivered, or a changed price. 

The payment page is a stand-in for the licensed gateway (`src/features/pay/SampleGateway.tsx`).
It accepts only these details, and keeps none of them:

| Method | Details |
| --- | --- |
| bKash | `01800000000`, code `123456`, PIN `12345` |
| Nagad | `01800000000`, code `123456`, PIN `1234` |
| Card | `4111 1111 1111 1111`, `12/30`, CVV `123`, code `123456` |
| Declined card | `4000 0000 0000 0002`, the rest as above |
| Internet banking | `demo` / `demo123`, code `123456` |

Delete that file when the real gateway page is connected: card and PIN details must never reach
Teletalk's own app (NFR-14).

Sample data resets when the app restarts.

## Where things are

| Path                 | What                                                            |
| -------------------- | --------------------------------------------------------------- |
| `src/api/types.ts`   | The contract a real backend must meet                           |
| `src/api/index.ts`   | The one place to replace the pretend server                     |
| `src/components/`    | Shared controls. Screens use these and theme tokens, never hex  |
| `src/features/`      | Screens, by area                                                |
| `src/i18n/locales/`  | Bangla (source) and English. `npm run i18n:check` compares them |
| `src/shell/`         | Navigation and the tab bar                                      |

Set `useMockApi` to `false` in `src/env.ts` once a real API is connected: it hides the demo boxes.

## Rules the code keeps

- A repeated request carries the same idempotency key, so it cannot charge twice.
- An unknown payment result stays "processing". It is never shown as done or failed.
- The server decides prices, eligibility and balances.
- Amounts follow the language. Phone numbers, transaction IDs and codes stay in Latin digits.
- A service the customer cannot use is left out, not greyed out.

The Account page also has these release 2 items: tiers and points, linked accounts, saved payment
methods, Auto Pay, FnF, referral, subscriptions, coupons and signed-in devices. Their contract is in
`src/api/member.ts` and every value is a sample.

## Not built

Fingerprint or face approval, PDF bills, photos on complaints, the store map, guardian consent,
push notifications, the admin portal and the backend. The logo and app icons are placeholders.
