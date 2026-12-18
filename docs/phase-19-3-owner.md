# Phase 19.3 Owner and Team checkpoint

The protected `SUPER_ADMIN` system role is displayed as **Owner** in staff
responses. Its database name, role ID, permissions, and existing assignments
are unchanged. The seed continues to add newly registered permissions to it.
There is no second unrestricted role and no email-based logic in login.

The operator command targets the existing account named in the brief. It
requires exactly one active, case-insensitive match and a fully seeded system
role. `verify` is read-only; `apply` adds one role relationship and a staff audit
event in the same transaction if the relationship does not exist. It never
creates or modifies the user, changes a password, or removes other privileges.
It reports other privileged account IDs and statuses for manual review.

## Local only

Confirm the root `.env` points to local PostgreSQL and sets `NODE_ENV=development`
and `PLATFORM_ENVIRONMENT=LOCAL`. Verify the local database and media backup
before applying any changes. If the existing account is not present locally,
the command intentionally stops rather than creating a substitute.

```powershell
pnpm --filter @mensah-rentals/database build
pnpm --filter @mensah-rentals/database staff:owner verify LOCAL
# Only if the exact verified environment and existing account need the grant:
pnpm --filter @mensah-rentals/database staff:owner apply LOCAL
pnpm --filter @mensah-rentals/database staff:owner verify LOCAL
```

## Staging operator handoff (not executed)

Only after separate release approval, a verified staging rollback checkpoint,
and confirmation that the operator image contains this script:

```sh
cd "$HOME/apps/mensah-rentals-staging"
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate \
  node packages/database/dist/scripts/provision-owner.js verify STAGING
# Only if the grant is missing and the operator has approved the change:
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate \
  node packages/database/dist/scripts/provision-owner.js apply STAGING
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate \
  node packages/database/dist/scripts/provision-owner.js verify STAGING
```

Do not manually delete a role assignment to roll back. Preserve the existing
sole-Owner protection and audit history; use the approved recovery procedure
from the staging change plan if verification fails.

## Staff access at this checkpoint

`/team` and `/team/:id` are read-only directory and profile pages for staff with
`user.view`. Search, role,
status, order and pagination run server-side. The API returns only member
summary fields from a no-store response. Existing role mutations now enforce
system role hierarchy and record an audit event. Only Owner can edit custom
role permission mappings; built-in roles, protected permission grants, and
Owner membership are not editable through the ordinary role APIs. This does not yet add Admin role-management
grants, invitations, account lifecycle/recovery, custom-role creation, assigned
work, or inventory export. See the [access audit](phase-19-3-access-audit.md).

To exercise the focused checks locally without touching PostgreSQL:

```powershell
pnpm --filter @mensah-rentals/rbac build
pnpm --filter @mensah-rentals/database exec vitest run src/owner-provisioning.test.ts
pnpm --filter @mensah-rentals/api exec vitest run src/authorization/authorization.service.test.ts src/authorization/authorization.integration.test.ts src/auth/auth.service.test.ts
```

For a local browser check using existing test accounts, sign in to the admin app
and open **Team**. Search by full name, filter by role and status, and open a
profile. Confirm a user without `user.view` cannot open the directory or a
direct profile URL. Check the table on a narrow viewport, in both themes, with
keyboard-only navigation. No real Owner provisioning is needed for these steps.
