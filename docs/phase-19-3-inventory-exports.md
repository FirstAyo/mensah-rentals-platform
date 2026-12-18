# Internal inventory exports

Open **Inventory → Export inventory** with an active system Owner or Admin
account. The API checks `inventory.view`, `inventory.quantity.view`, and
`inventory.export`, plus actual system-role membership. It checks those again
before releasing a generated download. A custom role alone does not qualify.

Select active, filtered, specific records or a category. Filters are evaluated
against the full matching dataset, not the visible page. Archived inventory
requires an explicit lifecycle selection. Preview shows the matching count; a
download reads a new point-in-time snapshot rather than claiming to lock stock.

Bulk physical counts come from ledger movements; serialized counts come from
asset states. Positive commitments on active reservation statuses are a
separate column and are not included in physical totals. The tracked total
includes historical states, such as lost and retired, and is not an estimate
of current availability. Availability requires a date range and is not inferred
from open commitments. External shortfall coverage is not owned inventory.

The server caps export size, applies throttling, sets private/no-store headers
and records the safe scope and outcome in audit history. Free-text search and
file contents are not stored in the audit. Pricing, customer information and
internal notes are not included. CSV uses a UTF-8 BOM and protects against
formula injection; PDF is an internal landscape report separate from official
customer PDFs. XLSX contains typed quantities and dates, a filtered Inventory
sheet, a linked Summary and an optional serialized-assets sheet. Asset detail
is explicitly selected and bounded separately from the inventory row limit.
