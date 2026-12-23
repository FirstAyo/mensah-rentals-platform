# Mensah Rentals mobile app

Customer-only Expo application for browsing the public rental catalogue, managing desired quantities, and emailing an equipment enquiry to Mensah Rentals.

The app deliberately does not contain admin features, public prices, internal inventory quantities, automatic approval, or automatic reservations.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Set `EXPO_PUBLIC_API_URL` to an API origin reachable from the device:
   - Android emulator: `http://10.0.2.2:4000`
   - iOS simulator: `http://127.0.0.1:4000`
   - Physical device: the development computer's LAN address, such as `http://192.168.1.20:4000`
   - Internal beta: see the [beta runbook](../../docs/mobile-beta.md). The normal staging host is password protected and is not an app API origin.
3. From the repository root run `pnpm dev:mobile`.
4. Open the project with Expo Go or an emulator.

The native app sends the explicit `x-mensah-client: mobile-v1` header. The API accepts that declaration only on the marked public cart and public enquiry mutations; administrative routes remain unavailable to this client.

## Checks

```text
pnpm --filter @mensah-rentals/mobile typecheck
pnpm --filter @mensah-rentals/mobile test
pnpm --filter @mensah-rentals/mobile build
```

## Local checkout smoke test

Use a local API with email capture enabled (see [local development](../../docs/local-development.md)).
Do not point Expo Go at production for this test.

1. Add two different products and change one quantity. Confirm the badge
   remains at two and reopening an added product shows **View cart**.
2. In Cart, tap **Review and continue**. Check that the review shows both
   product names and requested quantities, and that **Edit equipment list**
   takes you back to Cart.
3. Open and cancel a date picker; the field should stay unchanged. Pick
   a start date and an earlier end date. The form should show an error
   and prevent submission. Pick valid dates and confirm the displayed
   dates match what you selected.
4. Submit with valid dates while connected to the local API. Confirm a
   reference appears, the cart badge clears, and the enquiry appears once in
   the local admin Enquiries list. Tap **Copy reference** and paste it
   into a test note to check it. Captured email is not inbox delivery.
5. With a fresh cart, try submitting while offline, reconnect, and retry
   with the same details. Confirm the request can be completed without
   re-entering the form.
6. Open **More → Privacy policy** and **More → Terms of use** and verify
   that both open the matching pages on the company website.
