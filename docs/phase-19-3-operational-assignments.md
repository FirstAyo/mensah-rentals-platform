# Phase 19.3 operational assignment controls

Warehouse assignment scope is enforced for maintenance work orders and
equipment inspections. The current persisted system `STAFF` role activates
the scope; the system `ADMIN` or `SUPER_ADMIN` role preserves management
access. Additional ordinary role permissions do not remove this scope.

- Lists, totals, and overdue badges intersect assignment with normal filters
  before querying. An `assignedToUserId` filter never changes the effective
  assignee; `unassigned=true` is available to managers and returns no results
  for scoped warehouse staff.
- Direct reads require the appropriate domain permission and match the actor
  against the record's assignee in the database query. Existing and missing
  records outside the scope both return 404. Scoped responses omit linked
  source identifiers and other assignees' inspections.
- Mutations use live role permissions and check the locked row before looking
  up an idempotency replay. Reassignment invalidates the prior assignee's
  ability to operate on the record. Routine inspection stock transitions still
  need the explicit inventory-transition permission, which warehouse staff
  do not have by default.
- Only active employees with both domain view and work permissions appear as
  eligible and can be assigned. Maintenance assignments use the established
  operations/history tables and do not clear historical actor or assignee data.
- `/team/assignments` exposes the current employee's paginated work order and
  inspection lists using the same protected API. Unscoped reports and audit
  cannot be used to bypass these restrictions by holding extra permissions.

The `operations.assignment.view` grant adds read-only request and confirmed-order
queues on `/team/assignments`, using the existing request/order assignee columns.
Both queues use the session actor as the only assignee and reject client-provided
selectors. Only the reference, lifecycle status, assignment time and planned
rental start date are returned. These queues do not grant a commercial detail
link, and a planned rental date is not presented as an assignment deadline.

Managers can assign, reassign, or unassign active inspections and both enquiry
queues, with an audit history. Sales can open or action assigned enquiries and
requests. Quotes and change requests inherit their rental request assignee;
fulfilment, active rentals, returns, and damage or missing-item investigations
inherit their confirmed-order assignee. Assignment is checked in addition to the
operation's required permissions. Scope is applied before counts and pagination,
and transactional writes lock and check the parent assignment before edits or
replays. Approved-request reassignment does not change the recorded decision or
its review version.

Linked work does not have a separate assignee from its parent. Do not grant
warehouse users commercial quote or order permissions to expose summaries.
