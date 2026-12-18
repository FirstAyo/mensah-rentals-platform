import { crc32, inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { inventoryReportXlsx } from './inventory-export-xlsx';

function extract(archive: Buffer) {
  const files = new Map<string, string>();
  let pointer = 0;
  while (archive.readUInt32LE(pointer) === 0x04034b50) {
    const checksum = archive.readUInt32LE(pointer + 14);
    const length = archive.readUInt32LE(pointer + 18);
    const filenameLength = archive.readUInt16LE(pointer + 26);
    const extraLength = archive.readUInt16LE(pointer + 28);
    const name = archive.toString(
      'ascii',
      pointer + 30,
      pointer + 30 + filenameLength,
    );
    const start = pointer + 30 + filenameLength + extraLength;
    const data = inflateRawSync(archive.subarray(start, start + length));
    expect(crc32(data)).toBe(checksum);
    files.set(name, data.toString('utf8'));
    pointer = start + length;
  }
  expect(archive.readUInt32LE(pointer)).toBe(0x02014b50);
  const end = archive.length - 22;
  expect(archive.readUInt32LE(end)).toBe(0x06054b50);
  expect(archive.readUInt32LE(end + 16)).toBe(pointer);
  expect(archive.readUInt16LE(end + 10)).toBe(files.size);
  return files;
}

const headers = [
  '#',
  'Product',
  'Category',
  'Inventory reference',
  'Tracking',
  'Lifecycle',
  'Tracked physical total',
  'Remaining reservation commitments',
  'Rentable',
  'Rented',
  'Updated UTC',
];
const now = new Date('2026-12-04T12:00:00.000Z');

describe('inventory XLSX', () => {
  it('packages native numeric cells, date serials, formula-safe text, frozen headers and linked summary totals', () => {
    const archive = inventoryReportXlsx(
      headers,
      [
        [
          1,
          '=HYPERLINK("x") & Café',
          'Event',
          'id',
          'BULK',
          'Active',
          12,
          3,
          8,
          4,
          now.toISOString(),
        ],
      ],
      now,
      'Active',
    );
    const files = extract(archive);
    expect(files.get('xl/workbook.xml')).toContain('name="Summary"');
    expect(files.get('xl/workbook.xml')).not.toContain('Serialized Assets');
    expect(files.get('xl/styles.xml')).toContain('yyyy-mm-dd hh:mm');
    expect(files.get('xl/worksheets/sheet1.xml')).toContain(
      '<f>SUM(Inventory!H6:H6)</f><v>12</v>',
    );
    const detail = files.get('xl/worksheets/sheet2.xml');
    expect(detail).toContain('topLeftCell="C6"');
    expect(detail).toContain('<autoFilter ref="B5:L6"/>');
    expect(detail).toContain(
      '<c r="C6" s="3" t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;x&quot;) &amp; Café',
    );
    expect(detail).toContain('<c r="H6" s="5"><v>12</v>');
    expect(detail).toMatch(/<c r="L6" s="7"><v>\d+\.5<\/v>/);
    expect(detail).not.toContain('<f>');
  });

  it('only adds a serialized worksheet when supplied, and keeps identifiers as text', () => {
    const files = extract(
      inventoryReportXlsx(headers, [], now, 'Explicit selection', [
        {
          inventoryId: 'id',
          product: 'Chair',
          assetNumber: '000001',
          serialNumber: '@serial',
          status: 'MISSING',
          updatedAt: now,
        },
      ]),
    );
    expect(files.get('xl/workbook.xml')).toContain('name="Serialized Assets"');
    const detail = files.get('xl/worksheets/sheet3.xml');
    expect(detail).toContain('>000001</t>');
    expect(detail).toContain('>@serial</t>');
    expect(detail).toContain('>MISSING</t>');
    expect(detail).not.toContain('<f>');
  });
});
