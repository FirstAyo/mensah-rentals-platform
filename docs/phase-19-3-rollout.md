# Phase 19.3 rollout checks

This work is not a production release. Use the guarded `_test` database for
mutable verification. Do not reset development, edit the Prisma migration
ledger, or connect to staging as part of local testing.

## Roles and access

| Role                  | Phase 19.3 access                                                                                 | Still restricted                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Owner (`SUPER_ADMIN`) | All registered permissions; protected custom-role authoring and lower-account management          | Ordinary role APIs cannot grant or remove ownership                                                              |
| Admin                 | Day-to-day operations, pricing, inventory exports, eligible lower-role staff management           | No promotion to Admin/Owner, peer edits, or custom-role permission editing                                       |
| Editor                | Website CMS and catalogue presentation                                                            | No catalogue price reads or writes, export, operational staff management, or permanent product/category deletion |
| Staff                 | Catalogue and inventory reading; own maintenance and inspections; limited assigned-work summaries | No commercial quote/order routes, stock changes, shortfall override, inventory export, or combined roles         |
| Sales Person          | Existing sales workflows and read-only catalogue pricing; limited personal assignment summaries   | No automatic approvals, warehouse checkout, inventory export, or role administration                             |

The complete registered default keys are in `packages/rbac/src/index.ts`.
Existing custom-role permission joins are preserved. Ordinary role replacement
does not apply editable defaults globally; migration and seed work are explicit.
See the [current access audit](phase-19-3-access-audit.md), the
[staff workflow](phase-19-3-staff-lifecycle.md), and the
[assignment notes](phase-19-3-operational-assignments.md).

## Testing and upgrade order

1. Confirm the target and save a verified database-and-media backup. Compare
   source hashes and summary counts after migration. Do not promote a test
   bundle or seed over historical data.
2. Run migration status. If an applied migration has no corresponding file in
   the checkout, stop. Obtain the exact originating repository/migration and
   reconcile on an isolated restored copy first. Do not substitute similar SQL
   or use `migrate resolve` to clear an unexplained mismatch.
3. Apply the additive migrations only to the approved, reconciled environment.
   Run the RBAC seed after migration to register new permission keys, the Staff
   role and Owner's mappings. Do not silently rewrite custom role assignments.
4. Verify the existing Owner explicitly using the [Owner runbook](phase-19-3-owner.md).
   If the expected active identity is absent, do not create or substitute an
   account through this procedure.
5. In isolated tests, use one account per role. Test invite acceptance, replay,
   suspension and session revocation; pricing omission for Editor; assigned-only
   warehouse data; and Owner/Admin-only inventory preview and download.

On a Windows workstation, start Docker Desktop, stop local app servers that
already own ports 3000/3001/4000, then use the repository guards:

```powershell
pnpm test
pnpm test:e2e:staff-lifecycle
pnpm test:e2e:inventory-management
```

The isolated staff test uses a throwaway account and disables SMTP. The
inventory suite checks authenticated downloads and never uses live products.
Sales queue permissions are constrained by assignment, including inherited
request and order ownership. Personal rental request/order summaries do not
grant access to commercial detail or mutations by themselves. See the
[assignment notes](phase-19-3-operational-assignments.md) for inheritance rules.

## Staging handoff — do not run for this unreleased checkpoint

After explicit approval, all assignment boundaries and broad regressions have
passed, and the staging database/media backups and shared proxy health have
been verified per [deployment](deployment.md), check out the approved staging
commit by fast-forward only. Then, from that staging checkout:

```bash
docker compose --env-file .env -f compose.deploy.yml config --quiet
docker compose --env-file .env -f compose.deploy.yml build migrate api web admin
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate node scripts/deployment-preflight.mjs
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate pnpm --filter @mensah-rentals/database exec prisma migrate status --schema=/workspace/packages/database/prisma/schema.prisma
```

Stop if migration status shows any missing, failed, or divergent history. A
list containing only the reviewed pending migrations is expected before the
upgrade. Once the history is reconciled and the preflight confirms `STAGING`:

```bash
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate node packages/database/dist/scripts/seed-rbac.js
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate node packages/database/dist/scripts/verify-rbac.js
docker compose --env-file .env -f compose.deploy.yml run --rm --no-deps migrate node packages/database/dist/scripts/provision-owner.js verify STAGING
docker compose --env-file .env -f compose.deploy.yml up -d --no-deps api web admin
docker compose --env-file .env -f compose.deploy.yml ps
```

If Owner verification fails, stop before recreating the apps and follow the
[Owner runbook](phase-19-3-owner.md). After startup, check application health,
public data confidentiality, staff permissions, and invitation host/origin and
mail transport before sending a real invitation. A binary rollback does not
reverse schema or permissions: preserve newer records and follow the documented
backup/restore process rather than dropping tables or rewriting history.
