from csv import DictReader
from pathlib import Path

import openpyxl
import pypdfium2
from pypdf import PdfReader


root = Path(__file__).resolve().parent.parent
sheet_root = root / "outputs" / "phase-19-3-samples"
pdf_path = root / "output" / "pdf" / "mensah-inventory-demo.pdf"

with (sheet_root / "mensah-inventory-demo.csv").open(encoding="utf-8-sig", newline="") as source:
    rows = list(DictReader(source))
assert len(rows) == 45
assert rows[1]["Product"].startswith("'=")
physical = sum(int(row["Tracked physical total"]) for row in rows)
commitments = sum(int(row["Remaining reservation commitments"]) for row in rows)
assert (physical, commitments) == (298, 15)

worksheet_path = sheet_root / "mensah-inventory-demo.xlsx"
book = openpyxl.load_workbook(worksheet_path, data_only=True)
inventory = book["Inventory"]
header = next(row for row in inventory.iter_rows() if any(cell.value == "Tracked physical total" for cell in row))
column_by_label = {cell.value: cell.column for cell in header}
assert inventory.freeze_panes and inventory.auto_filter.ref
cells = list(inventory.iter_rows(min_row=header[0].row + 1, max_row=header[0].row + 45))
assert sum(row[column_by_label["Tracked physical total"] - 1].value for row in cells) == physical
assert sum(row[column_by_label["Remaining reservation commitments"] - 1].value for row in cells) == commitments
assert cells[1][column_by_label["Product"] - 1].data_type == "s"
assert cells[1][column_by_label["Product"] - 1].value.startswith("=")
assert cells[1][column_by_label["Inventory metadata updated (UTC)"] - 1].is_date
assert any(name.startswith("Serial") for name in book.sheetnames)
summary_values = [cell for row in book["Summary"].values for cell in row]
assert physical in summary_values and commitments in summary_values

parsed = PdfReader(pdf_path)
assert len(parsed.pages) >= 2
for index, page in enumerate(parsed.pages, 1):
    text = page.extract_text()
    assert "INVENTORY REPORT" in text
    assert f"Tracked physical: {physical}" in text
    assert f"Reservation commitments: {commitments}" in text
    assert f"Page {index} of {len(parsed.pages)}" in text
    assert float(page.mediabox.width) > float(page.mediabox.height)

preview = root / "tmp" / "pdfs"
preview.mkdir(parents=True, exist_ok=True)
with pypdfium2.PdfDocument(pdf_path) as document:
    for index, page in enumerate(document, 1):
        page.render(scale=1.7).to_pil().save(preview / f"phase19-inventory-page-{index}.png")

print(f"Verified matching totals in PDF, XLSX and CSV: {physical} tracked physical; {commitments} reservation commitments.")
