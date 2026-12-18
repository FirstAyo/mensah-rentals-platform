import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

export type ExportCell = string | number;
const widths = [
  25, 120, 62, 70, 58, 48, 41, 44, 38, 36, 40, 46, 40, 32, 39, 60,
];
const paperWidth = 841.89;
const paperHeight = 595.28;
const left = 20;

function escaped(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/[\\()]/g, '\\$&');
}
function splitText(value: ExportCell, width: number, size: number) {
  const measure = (input: string) =>
    [...input].reduce(
      (length, char) =>
        length +
        (/[MW@%]/.test(char)
          ? 1.02
          : /[A-Z]/.test(char)
            ? 0.78
              : /[ilI1.,: '-]/.test(char)
              ? 0.35
              : 0.63),
      0,
    ) * size;
  const fits = (candidate: string) => measure(candidate) <= width - 8;
  const lines: string[] = [];
  for (const portion of String(value).trim().split(/\s+/)) {
    let word = portion;
    const index = lines.length - 1;
    if (index >= 0 && fits(`${lines[index]} ${word}`)) {
      lines[index] += ` ${word}`;
      continue;
    }
    while (word.length > 1 && !fits(word)) {
      let span = 1;
      while (span < word.length && fits(word.slice(0, span + 1))) span++;
      lines.push(word.slice(0, span));
      word = word.slice(span);
    }
    if (word) lines.push(word);
  }
  return lines.length ? lines : [''];
}

export async function inventoryReportPdf(
  headers: readonly string[],
  rows: readonly ExportCell[][],
  generatedAt: Date,
  filterLabel: string,
) {
  const paths = [
    resolve(process.cwd(), 'brand/logo-light.png'),
    resolve(__dirname, '../../../web/public/brand/logo-light.png'),
  ];
  const logoPath = paths.find((path) => existsSync(path));
  if (!logoPath)
    throw new Error('Approved inventory report logo is unavailable.');
  const logo = await sharp(logoPath)
    .flatten({ background: '#ffffff' })
    .resize({ width: 264, withoutEnlargement: true })
    .jpeg({ quality: 92 })
    .toBuffer({ resolveWithObject: true });
  const objects: Buffer[] = [];
  const add = (obj: string | Buffer) =>
    objects.push(typeof obj === 'string' ? Buffer.from(obj, 'ascii') : obj);
  const catalog = add('');
  const pages = add('');
  const normal = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const bold = add(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  );
  const logoId = add(
    Buffer.concat([
      Buffer.from(
        `<< /Type /XObject /Subtype /Image /Width ${logo.info.width} /Height ${logo.info.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.data.length} >>\nstream\n`,
      ),
      logo.data,
      Buffer.from('\nendstream'),
    ]),
  );
  const ids: number[] = [];
  const pageCommands: string[][] = [];
  const tableWidth = widths.reduce((sum, width) => sum + width, 0);
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    font = 'F1',
    color = '0.10 0.15 0.20',
  ) =>
    `BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${y} Tm (${escaped(value)}) Tj ET`;
  const rect = (x: number, y: number, w: number, h: number, color: string) =>
    `${color} rg ${x} ${y} ${w} ${h} re f`;
  const totals = [6, 7, 8, 9, 10, 11, 12, 13, 14].map((col) =>
    rows.reduce((sum, row) => sum + Number(row[col]), 0),
  );
  let commands: string[] = [];
  let y = 0;
  function row(values: readonly ExportCell[], header = false, striped = false) {
    const size = header ? 7 : 7.2;
    const wrapped = values.map((value, index) =>
      splitText(value, widths[index]!, size),
    );
    const height = Math.max(
      18,
      wrapped.reduce((total, lines) => Math.max(total, lines.length), 0) * 9 +
        8,
    );
    if (!header && y - height < 32) newPage();
    if (header || striped)
      commands.push(
        rect(
          left,
          y - height,
          tableWidth,
          height,
          header ? '0.13 0.19 0.26' : '0.94 0.96 0.97',
        ),
      );
    let x = left;
    wrapped.forEach((lines, column) => {
      lines.forEach((line, index) =>
        commands.push(
          text(
            line,
            x + 4,
            y - 11 - index * 9,
            size,
            header ? 'F2' : 'F1',
            header ? '1 1 1' : undefined,
          ),
        ),
      );
      x += widths[column]!;
    });
    y -= height;
  }
  function newPage() {
    commands = [];
    pageCommands.push(commands);
    const h = 42;
    const w = (h * logo.info.width) / logo.info.height;
    commands.push(
      `q ${w} 0 0 ${h} ${left} 540 cm /Logo Do Q`,
      text('INVENTORY REPORT', 240, 558, 23, 'F2'),
      text(
        `Generated ${generatedAt.toISOString()}  |  Internal use only`,
        241,
        540,
        9,
      ),
    );
    commands.push(rect(left, 480, tableWidth, 43, '0.92 0.94 0.96'));
    commands.push(
      text(
        `Products: ${rows.length}   Tracked physical: ${totals[0]}   Reservation commitments: ${totals[1]}   Rentable: ${totals[2]}   Rented: ${totals[3]}   Maintenance: ${totals[4]}   Damaged: ${totals[5]}`,
        left + 7,
        506,
        9,
        'F2',
      ),
    );
    commands.push(
      text(
        `Filters: ${filterLabel}  |  Commitments are not included in the physical total.`,
        left + 7,
        490,
        8,
      ),
    );
    y = 469;
    row(
      headers.length === 16
        ? [
            '#',
            'Product',
            'Category',
            'Inventory ref.',
            'Tracking',
            'Status',
            'Physical total',
            'Open res.',
            'Ready',
            'Rented',
            'Maint.',
            'Damaged',
            'Missing',
            'Lost',
            'Retired',
            'Updated (UTC)',
          ]
        : headers,
      true,
    );
  }
  newPage();
  rows.forEach((values, index) =>
    row(
      values.map((value, column) =>
        column === 15 && typeof value === 'string'
          ? value.slice(0, 16).replace('T', ' ')
          : column === 4 && typeof value === 'string'
            ? value.charAt(0) + value.slice(1).toLowerCase()
            : value,
      ),
      false,
      index % 2 === 0,
    ),
  );
  pageCommands.forEach((page, index) => {
    page.push(
      text(`Mensah Rentals & Services Inc.  |  Internal use only`, left, 17, 8),
      text(
        `Page ${index + 1} of ${pageCommands.length}`,
        paperWidth - 98,
        17,
        8,
      ),
    );
    const content = page.join('\n');
    const stream = add(
      `<< /Length ${Buffer.byteLength(content, 'ascii')} >>\nstream\n${content}\nendstream`,
    );
    ids.push(
      add(
        `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${paperWidth} ${paperHeight}] /Resources << /Font << /F1 ${normal} 0 R /F2 ${bold} 0 R >> /XObject << /Logo ${logoId} 0 R >> >> /Contents ${stream} 0 R >>`,
      ),
    );
  });
  objects[catalog - 1] = Buffer.from(
    `<< /Type /Catalog /Pages ${pages} 0 R >>`,
  );
  objects[pages - 1] = Buffer.from(
    `<< /Type /Pages /Count ${ids.length} /Kids [${ids.map((id) => `${id} 0 R`).join(' ')}] >>`,
  );
  const output = [Buffer.from('%PDF-1.4\n')];
  let length = output[0]!.length;
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(length);
    const part = Buffer.concat([
      Buffer.from(`${index + 1} 0 obj\n`),
      object,
      Buffer.from('\nendobj\n'),
    ]);
    output.push(part);
    length += part.length;
  }
  output.push(
    Buffer.from(
      `xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets
        .slice(1)
        .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
        .join(
          '',
        )}trailer\n<< /Size ${offsets.length} /Root ${catalog} 0 R >>\nstartxref\n${length}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(output);
}
