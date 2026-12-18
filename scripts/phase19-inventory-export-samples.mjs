import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(import.meta.url);
const {
  inventoryReportPdf,
} = require('../apps/api/dist/inventory/inventory-export-pdf.js');
const {
  inventoryReportXlsx,
} = require('../apps/api/dist/inventory/inventory-export-xlsx.js');
const { createCsv } = require('../apps/api/dist/reporting/csv-export.js');

// This script has no database connection or live catalogue input.
const generated = new Date('2026-12-05T18:00:00Z');
const headers = [
  '#',
  'Product',
  'Category',
  'Inventory reference',
  'Tracking',
  'Lifecycle',
  'Tracked physical total',
  'Remaining reservation commitments',
  'RENTABLE',
  'RENTED',
  'MAINTENANCE',
  'DAMAGED',
  'MISSING',
  'LOST',
  'RETIRED',
  'Inventory metadata updated (UTC)',
];
const rows = Array.from({ length: 45 }, (_, index) => {
  const bulk = index % 2 === 0;
  const name =
    index === 0
      ? 'Stackable banquet chair with extra-wide upholstered seat and protective glides'
      : index === 1
        ? '=Demo, “Décor” frame'
        : `Example equipment ${String(index + 1).padStart(2, '0')}`;
  return [
    index + 1,
    name,
    bulk ? 'Event seating' : 'Event structures',
    `DEMO-${String(index + 1).padStart(3, '0')}`,
    bulk ? 'BULK' : 'SERIALIZED',
    'Active',
    bulk ? 12 : 1,
    index % 3 === 0 ? 1 : 0,
    bulk ? 10 : 1,
    bulk ? 1 : 0,
    0,
    bulk ? 1 : 0,
    0,
    0,
    0,
    generated.toISOString(),
  ];
});
const assets = rows
  .filter((row) => row[4] === 'SERIALIZED')
  .map((row) => ({
    inventoryId: row[3],
    product: row[1],
    assetNumber: `ASSET-${row[0]}`,
    serialNumber: null,
    status: 'RENTABLE',
    updatedAt: generated,
  }));
const label = 'Synthetic demo, active catalogue, both tracking modes';
const pdf = await inventoryReportPdf(headers, rows, generated, label);
const xlsx = inventoryReportXlsx(headers, rows, generated, label, assets);
const pdfOut = resolve('output/pdf');
const sheetsOut = resolve('outputs/phase-19-3-samples');
await Promise.all([
  mkdir(pdfOut, { recursive: true }),
  mkdir(sheetsOut, { recursive: true }),
]);
await Promise.all([
  writeFile(resolve(pdfOut, 'mensah-inventory-demo.pdf'), pdf),
  writeFile(resolve(sheetsOut, 'mensah-inventory-demo.xlsx'), xlsx),
  writeFile(
    resolve(sheetsOut, 'mensah-inventory-demo.csv'),
    createCsv(headers, rows),
    'utf8',
  ),
]);
console.log(
  'Synthetic samples: 45 inventory rows, 298 tracked physical units, 15 reservation commitments, 22 serialized assets.',
);
