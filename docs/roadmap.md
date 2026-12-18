# Development Roadmap

## Phase 19.3 — staff access and internal inventory exports

See [Phase 19.3 rollout checks](phase-19-3-rollout.md). Expanded operational
assignment coverage and full release verification remain staging gates.

## Phase 19.2 — premium company experience and launch enquiries

Implemented foundation: four controlled service experiences, revisioned Gallery CMS/public pages, featured Homepage Gallery, accessible Rentals category navigation, authoritative `EMAIL_INQUIRY`/`PLATFORM_REQUEST` switching, durable structured Cart enquiries and company-email outbox, Admin review, RBAC, SEO, backup/transfer coverage, and guarded tests. The advanced rental platform remains intact.

Before production launch, operationally prove the implemented authenticated SMTP Cart-enquiry transport with the chosen company mailbox, sender-domain authentication, secret rotation, monitoring, and off-VPS backup retention. Add a background delivery worker with bounded automatic retries, dead-letter/alert ownership, and provider-supported idempotency where available; the current ten-minute stale-claim recovery is manual. The synchronous outbox attempt plus audited retry preserves accepted enquiries but cannot guarantee exactly-once email when SMTP succeeds and the following database update fails. Customer acknowledgement email is not implemented; confirmation is currently on-screen only. General Contact enquiries also remain database-only and are not sent through this Cart-specific SMTP path. The next approved work should focus on staging acceptance and these provider operations rather than changing the deferred Phase 19.1 price/acceptance decision.

## Phase 19.1 — staging workflow corrections

Implemented locally: Approved Orders projection, optional audited order assignment, Admin-only default product pricing with quote prefill, improved ledger-based inventory adjustment language, richer pickup/handoff capture, successful-transition navigation, accessible confirmation dialogs, action feedback, and canonical product-card links. Customer acceptance/pricing policy remains a deferred client decision. Deployment remains a separate reviewed staging operation.

- Phase 19 deployment foundation is in progress: production container targets, isolated staging/production Compose projects, a single shared Caddy network, guarded environment preflight, private non-indexable staging, and an operator-only first-user bootstrap are prepared. The live VPS has not been changed. Production remains gated on staging acceptance, trusted-proxy review, and scheduled encrypted off-host backup/restore verification.

- Phase 18.6 implements premium truthful About, Contact, Terms, and Privacy pages; verified company contact presentation without choosing the conflicting street address; durable secure contact enquiries and a protected Admin queue; feature-aware CTAs; complete metadata/JSON-LD/sitemap integration; and responsive accessibility coverage. General Contact enquiries remain database-only. Phase 19.2 adds authenticated SMTP delivery specifically for structured Cart enquiries; production legal review and operational SMTP/recovery acceptance remain launch gates.

- Phase 18.4 implements the full public SEO and indexability hardening pass: authoritative production-origin output, unique active-catalogue metadata audit, truthful Product/Organization/WebSite/Breadcrumb structured data, active-only sitemap, private noindex/header defense, 404 checks, hero LCP restraint, and guarded browser coverage. Phase 19 has not started.

- Phase 18.3 completes staff-facing inventory metadata editing, audited bulk acquisition and retirement, discoverable serialized-asset creation, lifecycle-aware safe deletion, archive/restore, custom confirmation dialogs, and guarded browser coverage. It preserves Phase 18.2 shortfall/external coverage and Phase 18.1 official PDFs. Phase 19 has not started.

- Focused reservation correction implemented: truthful partial/zero internal reservations, durable shortfall coverage, and source-safe fulfilment/returns. This does not begin Phase 19.

- Phase 17 implemented: internal maintenance work orders, exact bulk/serialized targets, assignment and scheduling, append-only activity/notes, inventory-conserving state transitions, routine and post-maintenance inspections, return/issue links, dashboard workload, protected admin UI, and public confidentiality. Parts inventory, payments, vendors, recurrence automation, and public maintenance status remain deferred.

- Phase 16.4.1 implemented: server-only live Google Places reviews, compliant author/source attribution, no-store public delivery, safe fallback, protected connection diagnostics, public policy disclosures, and mocked regression coverage.

- Phase 16.4 implemented: premium guest homepage, immutable homepage revisions, protected staff CMS, isolated optimized homepage media, secure preview/publish/restore, featured catalogue selections, SEO metadata, and a policy-compliant Google Reviews link fallback.
- Phase 16.4A correction implemented: reliable three-slide placements, inline reusable media picking, category covers and deterministic card fallbacks, safe hero overlays, fixed desktop/mobile navigation behavior, shared top/bottom actions, and standardized CMS controls. Phase 17 remains unstarted.

- Phase 16.3 implemented: editable product slugs and separate permission-protected product deletion with safe hard-delete/tombstone retention and inventory non-mutation. Phase 17 remains unstarted.

- Phase 15: fulfilment preparation, atomic handoff/checkout, reservation consumption, and active rentals (implemented).
- Phase 16 implemented: append-only partial/full return intake, damage/missing/maintenance classification, issue resolution and recovery, reconciliation, explicit completion, staff PDFs, and customer-safe status. Payments remain separate.
- Recommended Phase 17: advanced maintenance work orders and inspection scheduling, without combining maintenance operations with return history or payment processing.

## Phase 14 — internal date-range reservations

Implemented confirmed-order eligibility, UTC half-open overlap calculation,
bulk full/partial reservations, serialized asset allocation, completion,
release, append-only history, live RBAC, staff dashboard/order UI, guarded
concurrency tests, and public confidentiality. Checkout, fulfilment, delivery,
active rental, return, damage, missing-item, maintenance-resolution, payment,
customer-account, and mobile workflows remain future phases.

## Phase 13 — customer amendments and formal change requests

Implemented immutable complete request revisions, request-scoped customer access, full equipment-list replacement, staff comparisons and re-review, exact-revision decisions, stale quote handling, and formal change requests after acceptance/confirmation. This phase deliberately creates no reservation or inventory mutation.

The recommended next phase is inventory reservation and date-range availability architecture, with explicit approval before any stock mutation or serialized allocation.

Work proceeds in small, reviewable vertical slices. Each phase includes its
database, API, authorization, UI, documentation, and tests where applicable.

1. **Foundation (complete):** monorepo, local environment, architecture docs, Prisma boundary, temporary web/admin pages, API health, PostgreSQL, repeatable commands.
2. **Staff authentication foundation (complete):** staff identity, Argon2id passwords, database sessions, secure cookies, admin BFF, protected admin foundation, bootstrap, and auth tests. Customer authentication remains deferred; guest support remains required.
3. **Permission-based RBAC (complete):** roles, permissions, assignments, live backend authorization, protected system-role seed, permission-aware admin shell, and authorization tests.
4. **Product and category foundation (complete):** admin management contracts/UI, public-safe APIs/catalogue, optimized four-image upload pipeline, theme, technical SEO, indexes, validation, and privacy tests.
5. **Inventory foundation (complete):** bulk and serialized models, confidential admin APIs/UI, concurrency-safe append-only transactions, permission and privacy tests.
6. **Customer website and catalogue expansion (complete):** refined public visual design, server-backed combined filters and numbered pagination, bounded related products, accessible media gallery, hardened public projections, and Playwright/axe responsive automation.
7. **Rental cart (complete):** database-backed guest cart, opaque HttpOnly capability, fixed web BFF, idempotent desired quantities, responsive management UI, and explicit proof that cart actions do not inspect or reserve inventory.
8. **Rental requests (complete):** guest submission, random references, atomic/idempotent cart conversion, immutable requested quantities, private capability-based customer-safe tracking, and explicit non-reservation tests. Optional customer-account linking remains deferred until customer identity exists.
   8.1. **Cross-phase hardening (complete):** cart abuse limits, bounded expired-access cleanup, isolated integration-test database, recursive public-data regression checks, and partitioned browser suites. No staff request review or decision workflow is included.
9. **Administrative rental-request review (complete):** protected server-side queue, eligible-staff assignment with optimistic concurrency, append-only internal notes/activity, the non-decision `SUBMITTED -> UNDER_REVIEW` transition, and permission-gated current inventory context. No requested-date availability, reservation, decision, or dashboard metrics are included.
10. **Approval decisions (complete):** permission-separated approve, partial approval, and rejection; immutable decision records; separate approved quantities; customer-safe explanations; concurrency/idempotency protection; and explicit non-reservation proof.
11. **Quotes (complete):** decision-derived immutable revisions, exact CAD cents and basis-point tax, secure sending, revision-scoped customer capabilities, accept/reject responses, public confidentiality, and non-reservation proof.
12. **Confirmed rental orders (complete):** explicit accepted-revision conversion, immutable exact snapshots, dedicated customer access, confirmed/non-reserved status, and non-inventory regression proof.
    12.1. **Cross-phase workflow hardening (complete):** full-width admin shell, permission-aware actionable-work summaries, source-backed dashboard cards, fixed/percentage quote discounts, safe in-place unsent-draft editing, resend and explicit capability rotation, explicit order-link lifecycle, and confidential server-generated PDFs. It adds no reservation or inventory mutation.
13. **Customer amendments:** authenticated-or-capability-owned amendment requests with explicit staff review, preserved original history, and no automatic change to an accepted quote, confirmed order, or reservation.
14. **Date-based reservations:** half-open UTC ranges, concurrency-safe bulk/serialized allocation, overlap and double-booking tests.
15. **Operational dashboard and notifications:** reviewed cross-domain work queues and delivery mechanisms beyond the bounded Phase 12.1 polling foundation.
16. **Fulfilment:** separate pickup/delivery preparation, handoff, and asset/quantity fulfilment records.
    16.2. **Category-management correction (complete):** editable normalized category slugs, separate reversible deactivation and permanent deletion, hard deletion for unreferenced catalogue data, and historical tombstones for referenced products without weakening rental or inventory history.
17. **Returns and reconciliation:** return intake, missing/damaged outcomes, inventory reconciliation, and maintenance handoff with audit history.
18. **Content management:** pages, sections, galleries, FAQs, testimonials, SEO, EDITOR permissions.
19. **Reporting and audit:** permission-aware analytics, audit review, structured operational reporting.
20. **Hardening:** comprehensive tests, accessibility, responsive verification, security review, performance, backups, observability.
21. **Deployment:** local full-system verification, staging deployment/testing, then documented VPS production deployment.
22. **Mobile:** React Native/Expo only after the web platform and API are stable and only when explicitly instructed.

Phase 18.5 is complete as a pre-deployment hardening slice: durable feature controls, progressive rollout presets, environment-safe Testing semantics, operational blockers, feature-aware navigation/routes, global mutation notifications, and preservation tests. Phase 19 remains staging/deployment work and must use an intentional preset rather than changing production features ad hoc.

Phase 18.6.1 is complete as a public-page design and CMS slice: premium About, Contact, Terms, and Privacy layouts; shared managed media; structured drafts; private previews; immutable publication history; restore; page SEO; and dedicated permissions. Phase 19 remains unstarted.

Redis remains deferred until a concrete cache, queue, distributed locking, or
session requirement justifies its operational cost.

## Phase 18 complete

The platform now has read-only operational reports, permission-aware safe exports, unified immutable audit history, internal observability, integrity checks, and isolated PostgreSQL/media restore verification. Scheduled encrypted off-host retention remains VPS operations work.

# Phase 18.1 - official customer PDF forms

Implemented the no-price official Order/Return form foundation using immutable snapshots, operational checkout/return timestamps, secure capability downloads, exact legal text, and multi-page layout. Phase 19 remains unstarted.
