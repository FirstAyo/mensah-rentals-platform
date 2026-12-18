# Staff account management and password setup

Staff administrators with the appropriate `user.create`, `user.update` or
`user.view` permission can issue invitations, manage lower-role members and
request account activity. Admins cannot manage peers, Owners or privileged
custom roles. Generic lifecycle endpoints also prevent Owners from updating an
Owner account or issuing an Owner recovery link; Owner recovery requires an
operator procedure outside these endpoints. Profile edits change names only;
the account email remains the verified sign-in identity.

The application creates an employee only after accepting an active invitation
and setting a new password. It stores a SHA-256 digest of a random 256-bit
capability and an Argon2id password hash; the expiry, cancellation and single-use
checks run under the same transaction lock as role changes. At acceptance, the
issuer and selected role are checked again. Resend rotates the token and cancels
the previous link. Recovery is administrator-initiated for an existing, active
lower-role employee. Completing recovery deletes that employee's sessions;
suspension also deletes sessions and invalidates outstanding recovery links.
Historical users, activity, work and business attribution remain intact.
Session-revoking actions also advance an account generation in the same
transaction, so a concurrent login that verified credentials before revocation
cannot issue a session afterward.

| Setting                        | Default | Allowed minutes |
| ------------------------------ | ------: | --------------: |
| `STAFF_INVITATION_TTL_MINUTES` |    1440 |        10–10080 |
| `STAFF_RECOVERY_TTL_MINUTES`   |      30 |           5–120 |

SMTP reuses the existing authenticated TLS transport, but staff setup does not
put plaintext capabilities into the cart enquiry outbox. Delivery happens after
the transaction; on a delivery failure, the pending invitation can be resent
or recovery can be reissued after its cooldown. A mail provider accepting the
message does not prove inbox delivery. Automated tests never send external staff
setup email. Production and staging require SMTP configured before issuance.
If the mail provider requires a qualified EHLO/HELO greeting, set
`SMTP_EHLO_NAME` to the sending VPS hostname. Keep `SMTP_HOST` pointed at the
mail provider. This greeting applies to both staff setup and cart enquiry mail.

For local testing with the API using `NODE_ENV=development`, local platform
environment, a loopback `ADMIN_ORIGIN`, and SMTP disabled, authorized operators
receive a one-time development URL after issuing or resending. Use disposable
accounts and do not share this URL or include it in logs/screenshots. The token
is in the URL fragment, which the browser removes after reading. If the page
is reloaded before completing setup, reopen the original link.

To test: invite a disposable Editor, open its setup URL in a private window,
create a password, and sign in as the Editor. Reopen the link and confirm it is
rejected. Confirm an Admin cannot invite or disable an Admin or Owner. Disable
the Editor while signed in and check that the very next authenticated request
fails. Reactivate and sign in again, then initiate recovery. After setting the
new password, confirm previously issued sessions and the old password no
longer work. Check the employee's activity timeline for the corresponding
events. Any test reset must use only the guarded isolated test database.

The automated browser equivalent is `pnpm test:e2e:staff-lifecycle`. Stop any
existing local servers on ports 3000, 3001, and 4000 before invoking the guarded
runner. It uses only the loopback test database, disables SMTP, and exercises
the staff lifecycle on desktop plus the setup form on mobile and tablet.
