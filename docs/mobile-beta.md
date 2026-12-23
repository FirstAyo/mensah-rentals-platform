# Mensah Rentals internal mobile beta

The `preview` EAS profile builds **Mensah Rentals Beta**, with a separate
bundle identifier, Android package, and URL scheme. The internal Android
output is an APK. iOS ad hoc builds require an Apple Developer team and
registration of the test devices. The profile does not submit to either store.

## Before requesting a build

1. Provision the approved beta API at
   `https://api-mobile-beta.mensahrentals.com`. This is a reserved
   configuration value, not an assertion that the hostname is live. Use a
   non-production backend with test data and the mobile cart/enquiry support.
   Keep the existing staging site and admin controls intact. Verify from a
   test phone that the beta API can load catalogue and media and that its
   intended access controls work. Do not embed preview credentials in the
   app or in an `EXPO_PUBLIC_*` variable.
2. Configure email enquiry mode on the beta backend. Set
   `CART_ENQUIRY_RECIPIENT_EMAIL` to an approved, tester-controlled mailbox
   and verify the non-production SMTP setup. Keep SMTP credentials server-side
   and leave production configuration untouched. Local capture or queued
   status is not an inbox-delivery result.
3. From `apps/mobile`, authenticate to the organization-owned Expo account
   with `npx eas-cli login`, then use `npx eas-cli init` to link the correct
   organization project. Set `EXPO_PUBLIC_API_URL` in that project's EAS
   **preview** environment to the beta HTTPS origin. It is a public setting,
   not a secret. The build config rejects missing, local, and production URLs.
4. Before uploading code, inspect the EAS archive locally and ensure it
   excludes .env files, signing material, and unrelated local changes or data.
   Do not build from a mixed worktree unless its exact archive has been reviewed.

## Build and test

From `apps/mobile`, run `npx eas-cli build --platform android --profile preview`
for the installable APK. For iPhone, register the test device with
`npx eas-cli device:create` before running
`npx eas-cli build --platform ios --profile preview`. Keep internal install
links restricted to the approved testers; don't use an unauthenticated share link.

Install the app without Expo Go and run the mobile checkout smoke test. For
the mail test, submit just one enquiry with test contact details. Record its
reference and confirm exactly one matching enquiry in the beta admin and
exactly one delivery in the approved inbox. Check the product names and
quantities against the receipt; don't record customer data in test notes.
