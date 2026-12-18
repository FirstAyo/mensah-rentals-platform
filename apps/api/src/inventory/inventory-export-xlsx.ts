import { deflateRawSync } from 'node:zlib';

export type InventoryExportAsset = {
  inventoryId: string;
  product: string;
  assetNumber: string;
  serialNumber: string | null;
  status: string;
  updatedAt: Date;
};

type Cell = string | number | Date | null | { formula: string; cached: number };
const schema = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relationships =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelationships =
  'http://schemas.openxmlformats.org/package/2006/relationships';
const excelEpochMs = Date.UTC(1899, 11, 30);

function xml(value: string) {
  return [...value]
    .filter((char) => {
      const n = char.codePointAt(0)!;
      return (
        n === 9 ||
        n === 10 ||
        n === 13 ||
        (n >= 32 && n <= 0xd7ff) ||
        (n >= 0xe000 && n <= 0xfffd) ||
        n >= 0x10000
      );
    })
    .join('')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function column(index: number): string {
  return (
    (index >= 26 ? column(Math.floor(index / 26) - 1) : '') +
    String.fromCharCode(65 + (index % 26))
  );
}

function cell(address: string, style: number, value: Cell) {
  if (value === null) return `<c r="${address}" s="${style}"/>`;
  if (typeof value === 'string')
    return `<c r="${address}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
  if (value instanceof Date)
    value = (value.getTime() - excelEpochMs) / 86_400_000;
  if (typeof value === 'number')
    return `<c r="${address}" s="${style}"><v>${Number.isFinite(value) ? value : 0}</v></c>`;
  return `<c r="${address}" s="${style}"><f>${xml(value.formula)}</f><v>${value.cached}</v></c>`;
}

type Layout = {
  title: string;
  tab: string;
  headers: string[] | readonly string[];
  widths: number[];
  rows: readonly (readonly Cell[])[];
  freeze?: boolean;
};

function worksheet(layout: Layout) {
  const last = column(layout.headers.length);
  const titleCells = layout.headers
    .map((_, i) => cell(`${column(i + 1)}2`, 1, i === 0 ? layout.title : null))
    .join('');
  const headerCells = layout.headers
    .map((heading, i) => cell(`${column(i + 1)}5`, 2, heading))
    .join('');
  const rows = layout.rows
    .map((values, index) => {
      const odd = index % 2;
      const rowNumber = index + 6;
      const maxLines = Math.max(
        1,
        ...values.map((value, i) =>
          typeof value === 'string'
            ? value
                .split('\n')
                .reduce(
                  (n, line) =>
                    n +
                    Math.max(
                      1,
                      Math.ceil(
                        line.length / Math.max(1, layout.widths[i]! - 2),
                      ),
                    ),
                  0,
                )
            : 1,
        ),
      );
      const height = Math.min(168, 14 * maxLines);
      return `<row r="${rowNumber}" ht="${height}" customHeight="1">${values.map((value, i) => cell(`${column(i + 1)}${rowNumber}`, value instanceof Date ? 7 + odd : typeof value === 'number' || (value !== null && typeof value === 'object') ? 5 + odd : 3 + odd, value)).join('')}</row>`;
    })
    .join('');
  const pane = layout.freeze
    ? '<pane xSplit="2" ySplit="5" topLeftCell="C6" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="C6" sqref="C6"/>'
    : '';
  return `<worksheet xmlns="${schema}"><dimension ref="A1:${last}${layout.rows.length + 5}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="14"/><cols><col min="1" max="1" width="2" customWidth="1"/>${layout.widths.map((width, i) => `<col min="${i + 2}" max="${i + 2}" width="${width}" customWidth="1"/>`).join('')}</cols><sheetData><row r="2" ht="21" customHeight="1"><c r="A2" s="9" t="inlineStr"><is><t>x</t></is></c>${titleCells}</row><row r="3">${cell('B3', 9, layout.tab)}</row><row r="5" ht="28" customHeight="1">${headerCells}</row>${rows}</sheetData>${layout.freeze ? `<autoFilter ref="B5:${last}${Math.max(5, 5 + layout.rows.length)}"/>` : ''}<pageMargins left="0.25" right="0.25" top="0.25" bottom="0.25" header="0.1" footer="0.1"/><pageSetup fitToWidth="1" fitToHeight="0" orientation="landscape"/></worksheet>`;
}

const styleFor = (
  fill: number,
  number: number,
  horizontal: string,
  font = 0,
  border = 0,
  wrap = true,
) =>
  `<xf xfId="0" fontId="${font}" fillId="${fill}" borderId="${border}" numFmtId="${number}" applyAlignment="1" applyNumberFormat="${number ? 1 : 0}"><alignment vertical="center" horizontal="${horizontal}" wrapText="${wrap ? 1 : 0}"/></xf>`;
const styles = `<styleSheet xmlns="${schema}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm"/></numFmts><fonts count="4"><font><sz val="10"/><name val="Helvetica Neue"/><color rgb="FF172433"/></font><font><b/><sz val="14"/><name val="Helvetica Neue"/><color rgb="FF233B50"/></font><font><b/><sz val="10"/><name val="Helvetica Neue"/><color rgb="FFFFFFFF"/></font><font><i/><sz val="10"/><name val="Helvetica Neue"/><color rgb="FF596A78"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF233B50"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEFF5F8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFAAC1D0"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10">${styleFor(0, 0, 'left')}${styleFor(0, 0, 'left', 1, 1, false)}${styleFor(2, 0, 'center', 2)}${styleFor(0, 0, 'left')}${styleFor(3, 0, 'left')}${styleFor(0, 3, 'right')}${styleFor(3, 3, 'right')}${styleFor(0, 164, 'right')}${styleFor(3, 164, 'right')}${styleFor(0, 0, 'left', 3)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const crcTable = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let i = 0; i < 8; i++)
    value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value >>> 0;
});

/** ZIP32 with fixed, trusted entry names. The caller bounds all dataset sizes. */
function zip(files: Record<string, string>): Buffer {
  const entries: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, xmlContent] of Object.entries(files)) {
    const path = Buffer.from(name, 'ascii');
    const data = Buffer.from(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xmlContent}`,
    );
    const packed = deflateRawSync(data);
    let crc = 0xffffffff;
    for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]!;
    crc = (crc ^ 0xffffffff) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(33, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(path.length, 26);
    const member = Buffer.alloc(46);
    member.writeUInt32LE(0x02014b50, 0);
    member.writeUInt16LE(20, 4);
    local.copy(member, 6, 4, 30);
    member.writeUInt32LE(offset, 42);
    entries.push(local, path, packed);
    central.push(member, path);
    offset += local.length + path.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length / 2, 8);
  end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...entries, directory, end]);
}

export function inventoryReportXlsx(
  headers: readonly string[],
  rows: readonly (readonly (string | number)[])[],
  generatedAt: Date,
  filters: string,
  serialized?: readonly InventoryExportAsset[],
): Buffer {
  const sum = (index: number): Cell =>
    rows.length
      ? {
          formula: `SUM(Inventory!${column(index + 1)}6:${column(index + 1)}${rows.length + 5})`,
          cached: rows.reduce((total, row) => total + Number(row[index]), 0),
        }
      : 0;
  const summary: Layout = {
    tab: 'Summary',
    title: 'Mensah Rentals Inventory Report',
    headers: ['Metric', 'Report value'],
    widths: [38, 63],
    rows: [
      ['Snapshot time (UTC)', generatedAt],
      ['Filters', filters],
      [
        'Inventory records',
        rows.length
          ? {
              formula: `COUNT(Inventory!B6:B${rows.length + 5})`,
              cached: rows.length,
            }
          : 0,
      ],
      ...headers
        .slice(6, -1)
        .map((header, index): Cell[] => [header, sum(index + 6)]),
      [
        'Reservation commitments',
        'Reported separately from physical stock; not added to ownership.',
      ],
      ['Access', 'Internal use only'],
    ],
  };
  const items: Layout = {
    tab: 'Inventory',
    title: 'Inventory detail',
    headers,
    freeze: true,
    widths: [
      11,
      46,
      28,
      31,
      17,
      14,
      18,
      24,
      ...headers.slice(8, -1).map(() => 14),
      23,
    ],
    rows: rows.map((row) =>
      row.map((value, index) =>
        index === headers.length - 1 ? new Date(String(value)) : value,
      ),
    ),
  };
  const layouts = [summary, items];
  if (serialized)
    layouts.push({
      tab: 'Serialized Assets',
      title: 'Serialized asset detail',
      headers: [
        'Inventory reference',
        'Product',
        'Asset number',
        'Serial number',
        'Physical status',
        'Updated (UTC)',
      ],
      widths: [31, 46, 25, 26, 20, 23],
      freeze: true,
      rows: serialized.map(
        ({
          inventoryId,
          product,
          assetNumber,
          serialNumber,
          status,
          updatedAt,
        }) => [
          inventoryId,
          product,
          assetNumber,
          serialNumber,
          status,
          updatedAt,
        ],
      ),
    });
  const xmlFiles: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${layouts.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${schema}" xmlns:r="${relationships}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${layouts.map(({ tab }, i) => `<sheet name="${xml(tab)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcMode="autoNoTable" iterate="1" iterateCount="100" iterateDelta="0.001"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelationships}">${layouts.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${relationships}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${layouts.length + 1}" Type="${relationships}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': styles,
  };
  layouts.forEach((layout, i) => {
    xmlFiles[`xl/worksheets/sheet${i + 1}.xml`] = worksheet(layout);
  });
  return zip(xmlFiles);
}
