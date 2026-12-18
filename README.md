# Mensah Rentals Platform

Phase 19.3 staff access, assignment scope and inventory exports are described in
the [rollout checks](docs/phase-19-3-rollout.md). This work has not been deployed.

Phase 19.2.4 category discovery, category presentation, rich Product descriptions, and approved branding are documented in [docs/category-discovery-and-rich-products.md](docs/category-discovery-and-rich-products.md).

Phase 19.2 adds a premium company Homepage, a revisioned managed-media [Gallery](docs/gallery.md), an accessible Rentals mega menu, and the default launch [Cart email-enquiry workflow](docs/cart-email-enquiries.md). The four controlled service types are Film Production, Events & Festivals, Corporate Functions, and Private Functions. Email enquiry mode preserves the complete advanced Rental Request platform and creates no reservation or inventory change.

Cart enquiries are always stored durably before delivery is attempted. Local/test environments use a non-networked capture transport. Staging and production can deliver the company notification through authenticated SMTP; failed or unavailable delivery remains visible and retryable from Admin without losing the enquiry.

The staging-first, single-Caddy VPS topology, Cloudflare records, safety checks, testing steps, and rollback procedure are documented in [VPS deployment](docs/deployment.md). Use the separate [public-content transfer runbook](docs/public-content-transfer.md) to move only approved catalogue/CMS data and media into staging. Production promotion remains gated on staging acceptance and verified off-host backups.

Phase 18.6 adds truthful, responsive public [About and legal pages](docs/public-company-pages.md) plus a secure database-backed [contact enquiry queue](docs/contact-enquiries.md). Enquiries are stored for authorized Admin review; no outbound email provider is configured and the platform never claims email delivery.

Phase 18.4 hardens public SEO around the authoritative `https://mensahrentals.com` origin, unique catalogue metadata, truthful structured data, active-only sitemap generation, private-route index protection, and guarded SEO browser tests. See [Public SEO and indexability](docs/seo.md).

Phase 18.3 inventory administration is documented in [Inventory management](docs/inventory-management.md). Physical quantities remain ledger/state driven: staff add or retire stock through audited commands, never by directly editing a total.

Phase 18.3.1 makes lifecycle management and saved internal notes discoverable and adds consistent, accessible Admin mutation feedback. See [Admin notifications](docs/admin-notifications.md).

Phase 17 adds internal maintenance work orders and one-time equipment inspections for bulk inventory and exact serialized assets. It preserves return and issue history, records every physical state change in the inventory ledger, supports assignment/scheduling/notes/audit history, and keeps all maintenance information out of public and customer responses. See [Maintenance workflow](docs/maintenance-workflow.md), [Windows setup](docs/local-development.md), and [testing](docs/testing-guide.md).

Phase 16.4.1 adds optional live Google Places API (New) ratings and reviews to the premium homepage. The integration is server-only, no-store, explicitly attributed to Google Maps, and falls back truthfully when disabled or unavailable. Protected staff diagnostics reveal only configuration booleans and a safe connection summary. No Google review content is persisted. See [Live Google Reviews integration](docs/google-reviews-integration.md), [Windows setup](docs/local-development.md), and [testing](docs/testing-guide.md).

Phase 16.4 adds a published guest homepage and permission-protected homepage content manager. The platform remains request-based: customers select desired quantities, staff review supply, and authorized staff prepare custom quotes. It is not an automatic-price e-commerce checkout.

Phase 16.4 references: [homepage content management](docs/homepage-content-management.md) and [Google Reviews integration](docs/google-reviews-integration.md).

Phase 16 adds protected partial/full return intake, condition reconciliation, missing-item recovery, issue resolution, explicit rental completion, and customer-safe return status. See [Returns and reconciliation](docs/returns-and-reconciliation.md) and [Rental issues](docs/rental-issues.md).

Phase 16.2 corrects category slug editing and separates reversible deactivation from permission-gated permanent catalogue deletion. Referenced products use private historical tombstones; unreferenced records and committed media are safely removed. See [Products and categories](docs/products-and-categories.md).

Phase 16.3 corrects product slug editing and separates reversible product deactivation from history-preserving permanent catalogue removal. Product deletion never acts as an inventory mutation. See [Products and categories](docs/products-and-categories.md).

## Phase 14: internal inventory reservations

Authorised staff can now commit bulk quantities and selected serialized assets
to a confirmed rental order for a UTC date range. Full, intentional partial,
shortfall completion, and release actions preserve append-only history and use
transaction/database safeguards against double-booking. These internal
operations never change the order's commercial snapshot or expose inventory to
customers. See [Inventory reservations](docs/inventory-reservations.md).

Confirmed orders with incomplete owned availability can continue through an acknowledged internal sourcing plan without creating false inventory. See [Reservation shortfall coverage](docs/reservation-shortfall-coverage.md).

## Phase 13: request amendments

Customers with private request access can submit an immutable replacement revision before quote acceptance. Accepted quotes and confirmed orders use a separate formal change-request workflow. Neither workflow reserves or mutates inventory. See [rental request amendments](docs/rental-request-amendments.md) and [formal change requests](docs/rental-change-requests.md).

Mensah Rentals Platform is the new digital foundation for Mensah Rentals &
Services. It will support equipment rental requests for events, film
productions, and other projects.

This is a **rental-request platform**, not an automatic-price e-commerce
checkout. Customers will request equipment and quantities without seeing
internal availability or an automatically calculated final price. Authorized
staff will review each request and prepare a custom quote in a later phase.

Phase 3 adds secure internal staff authentication, permission-based RBAC,
protected role administration APIs, and a permission-aware development shell.
It does not contain customer authentication or rental business features. Future
guest rental requests will not require an account.

Phase 4 adds product/category data, protected management APIs and admin pages,
public-safe catalogue APIs and slug routes, a secure optimized image pipeline,
shared light/dark theming, and the technical SEO foundation.

Phase 5 adds confidential bulk and serialized inventory, append-only
operational history, permission-separated administrative APIs, and an inventory
admin foundation. Phase 7 adds the anonymous rental cart. Phase 8 adds secure
guest request submission and private customer-safe tracking while still creating
no reservation, availability promise, automatic price, quote, or order.

Phase 8.1 hardens the completed foundations with public-cart throttling,
bounded expired-access cleanup, an isolated disposable integration-test
database, recursive public-data regression checks, and partitioned Playwright
suites. It does not begin staff request review or any approval workflow.

Phase 9 adds the protected administrative rental-request queue, assignment,
append-only internal notes and activity, and the `SUBMITTED -> UNDER_REVIEW`
transition. Internal inventory totals are permission gated and clearly remain
current operational context—not a date-based availability guarantee. This
phase creates no decision, approved quantity, quote, order, reservation, or
inventory mutation.

Phase 10 adds immutable approval, partial-approval, and rejection decisions.
Phase 11 adds custom staff-priced quotes derived from approved decision
quantities, immutable revisions, exact integer-cent totals, secure customer
access, and accept/reject responses. A quote is not a confirmed order and does
not reserve or mutate inventory.

## Architecture

This pnpm and Turborepo monorepo contains:

- `apps/web` — public customer website, port 3000.
- `apps/admin` — internal administration application, port 3001.
- `apps/api` — NestJS REST API and the only application allowed to access the database, port 4000.
- `packages/database` — Prisma schema, generated client, and database boundary.
- `packages/auth` — server-side password and opaque-session cryptography.
- `packages/rbac` — shared permission catalogue and default role mappings.
- `packages/ui` — narrowly shared React UI primitives.
- `packages/types` — runtime-free shared TypeScript contracts.
- `packages/validation` — shared Zod validation schemas.
- `packages/config` — shared build-time TypeScript conventions.

PostgreSQL runs locally in Docker. Redis is intentionally deferred until a
concrete requirement exists.

## Prerequisites

- Windows 10 or 11
- Node.js 22 LTS or newer compatible LTS release
- Corepack and pnpm 10.15.1
- Git
- Docker Desktop using Linux containers/WSL 2

See [Local development](docs/local-development.md) for beginner-friendly
installation and troubleshooting steps.

## Quick start

Run these commands in PowerShell from the repository root:

```powershell
corepack enable
corepack prepare pnpm@10.15.1 --activate
Copy-Item .env.example .env
```

Open the new, Git-ignored `.env` and fill in the four
`STAFF_BOOTSTRAP_*` values with your own local email, name, and password. Do not
put the password in `.env.example`. Then continue:

```powershell
pnpm install
docker compose up -d postgres
docker compose ps
pnpm db:validate
pnpm db:generate
pnpm db:migrate
pnpm rbac:seed
pnpm staff:bootstrap
pnpm rbac:verify
pnpm catalogue:seed
pnpm dev
```

Then open:

- Customer website: http://localhost:3000
- Public rentals: http://localhost:3000/rentals
- Public About: http://localhost:3000/about
- Public Contact: http://localhost:3000/contact
- Public Terms: http://localhost:3000/terms
- Public Privacy: http://localhost:3000/privacy
- Guest rental request: http://localhost:3000/rental-request
- Private request tracking: http://localhost:3000/track-request
- Admin staff login: http://localhost:3001/login
- Admin rental-request queue: http://localhost:3001/rental-requests
- Admin contact enquiries: http://localhost:3001/contact-enquiries
- Admin quotes: http://localhost:3001/quotes
- Private customer quote: http://localhost:3000/quote (valid capability required)
- Admin confirmed orders: http://localhost:3001/orders
- Private customer order: http://localhost:3000/order (valid capability required)
- API liveness: http://localhost:4000/health
- PostgreSQL readiness: http://localhost:4000/health/database

## Common commands

```powershell
pnpm dev:safe     # Recommended: start API, wait for health, then Web/Admin
pnpm dev          # Start all applications concurrently (no readiness gate)
pnpm dev:web      # Start only the customer website
pnpm dev:admin    # Start only the admin dashboard
pnpm dev:api      # Start only the API
pnpm build        # Create production builds
pnpm lint         # Run ESLint
pnpm typecheck    # Run TypeScript checks
pnpm test         # Run unit tests
pnpm format:check # Check formatting
pnpm staff:bootstrap # Idempotently create the local development staff user
pnpm rbac:seed       # Idempotently seed roles, permissions, and defaults
pnpm rbac:verify     # Verify seed, uniqueness, and bootstrap SUPER_ADMIN
pnpm catalogue:seed  # Create missing development-only catalogue samples
pnpm cleanup:expired:dry-run # Preview bounded expired access cleanup
pnpm cleanup:expired         # Remove bounded expired access records
pnpm test:e2e:smoke          # Verify all local services are ready
pnpm test:e2e:catalogue      # Catalogue browser checks
pnpm test:e2e:cart           # Guest-cart browser checks
pnpm test:e2e:public-navigation # Guarded public route, link, BFF, and 404 checks
pnpm test:e2e:public-company-pages # Company/legal, enquiry, Admin, responsive, theme, and Axe checks
pnpm test:e2e:requests       # Guest-request browser checks
pnpm test:e2e:admin          # Admin login/protection browser checks
pnpm test:e2e:admin-requests # Authenticated Phase 9 review browser checks
pnpm test:e2e:admin-decisions # Isolated approval/partial/rejection checks
pnpm test:e2e:admin-decisions:approve # Isolated full-approval check
pnpm test:e2e:admin-decisions:partial # Isolated partial-approval check
pnpm test:e2e:admin-decisions:reject  # Isolated rejection check
pnpm test:e2e:admin-quotes     # Isolated quote creation/send checks
pnpm test:e2e:customer-quotes  # Isolated private customer quote checks
pnpm test:e2e:quotes           # Both quote browser suites in one reset
pnpm test:e2e:admin-orders     # Isolated confirmed-order admin checks
pnpm test:e2e:customer-orders  # Isolated private customer order checks
pnpm test:e2e:orders           # Both order browser suites in one reset
```

`pnpm test` includes database-backed integration tests. It automatically uses
and resets only the local database named by `TEST_DATABASE_URL`; the guarded
runner refuses the development database, remote hosts, and names not ending in
`_test`.

The Phase 10 decision browser commands apply the same `_test` guard and reset
only that isolated database. Stop ordinary development servers first; the
runner refuses occupied application ports so it cannot silently decide records
through a development API.

## Documentation

The public Gallery is a photo-first masonry portfolio. Gallery event revisions
remain immutable in Admin, while public visitors browse mixed published photos
at `/gallery` rather than article-style project pages. See
[`docs/gallery.md`](docs/gallery.md) and
[`docs/homepage-content-management.md`](docs/homepage-content-management.md).

- [Phase 19.1 staging workflow corrections](docs/staging-workflow-corrections.md)
- [Phase 19.2 Gallery and company experience](docs/gallery.md)
- [Phase 19.2 Cart email enquiries](docs/cart-email-enquiries.md)

- [Architecture](docs/architecture.md)
- [Staff authentication](docs/authentication.md)
- [Planned domain model](docs/domain-model.md)
- [Permissions](docs/permissions.md)
- [RBAC implementation](docs/rbac.md)
- [API data visibility](docs/api-visibility.md)
- [Roadmap](docs/roadmap.md)
- [Local development](docs/local-development.md)
- [Testing guide](docs/testing-guide.md)
- [Products and categories](docs/products-and-categories.md)
- [Theme foundation](docs/theme.md)
- [SEO foundation](docs/seo.md)
- [Customer website and catalogue](docs/customer-catalogue.md)
- [Rental cart foundation](docs/rental-cart.md)
- [Rental request foundation](docs/rental-requests.md)
- [Administrative rental-request review](docs/admin-rental-request-review.md)
- [Inventory foundation](docs/inventory.md)
- [Rental-request decisions](docs/rental-request-decisions.md)
- [Custom quotes](docs/quotes.md)
- [Confirmed rental orders](docs/rental-orders.md)

Phase 10 adds permission-separated approval, partial approval, and rejection,
immutable decision history, separate approved quantities, and customer-safe
tracking updates. Decisions create no quote, order, reservation, or inventory
mutation.

Phase 11 creates immutable custom quote revisions, secure customer access, and
accept/reject history.

Phase 12 explicitly converts a timely accepted quote into an immutable
confirmed order with separate private customer access. The order remains
`NOT_RESERVED`; date-based reservations, availability, asset allocation, and
inventory mutation remain the next separate phase.

Phase 12.1 hardens those completed workflows. The admin shell now uses the
viewport correctly, work counts and dashboard cards come from permission-aware
server queries, quotes support authoritative fixed or percentage discounts and
safe editing only while still an unsent draft, and resend remains separate from
capability rotation. Quote and order PDFs contain customer-safe snapshots only.
Confirmed-order customer links are explicitly generated, revoked, rotated, or
prepared for resend by authorized staff. None of these actions reserves or
changes inventory.

## Phase 18 operations foundation

Permission-aware operational reports, immutable audit history, safe CSV exports, internal status, and guarded database/media restore verification are documented in [reporting and audit](docs/reporting-and-audit.md), [backup and restore](docs/backup-and-restore.md), and [observability](docs/observability.md).

# Official customer forms

Picked-up orders and completed returns provide official customer Order and Return PDFs modeled on the company forms. These PDFs intentionally contain no customer-specific prices or monetary totals. See [docs/official-customer-pdfs.md](docs/official-customer-pdfs.md).

## Phase 18.5 feature controls

Authorized Admin/Super Admin staff can progressively roll out optional operations from Settings → Features using Disabled, Testing, and Enabled states or five atomic presets, including **Website + Email Enquiries**. Core website, catalogue, Gallery, Cart browsing, security, audit, health, backup, legal, confidentiality, and SEO behavior remain permanently available. Feature and customer-submission-mode changes never delete historical data. See [feature controls](docs/feature-controls.md).

## Phase 18.6.1 public pages CMS

About, Contact, Terms, and Privacy now use premium managed-image layouts backed by structured drafts, authenticated previews, immutable publication history, and restore-as-new-revision behavior. The contact enquiry form and controlled official customer-form terms remain intact. See [public pages CMS](docs/public-pages-cms.md).
