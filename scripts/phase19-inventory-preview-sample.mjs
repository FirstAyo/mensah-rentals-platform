import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [runtime] = process.argv.slice(2);
if (!runtime)
  throw new Error('Provide the bundled dependency runtime directory.');
const bundleRequire = createRequire(resolve(runtime, 'node', 'package.json'));
const { FileBlob, SpreadsheetFile } = await import(
  pathToFileURL(bundleRequire.resolve('@oai/artifact-tool')).href
);
const xlsx = resolve('outputs/phase-19-3-samples/mensah-inventory-demo.xlsx');
const book = await SpreadsheetFile.importXlsx(await FileBlob.load(xlsx));
const output = resolve('tmp/phase19-inventory-preview');
await mkdir(output, { recursive: true });
const tabs = await book.inspect({
  kind: 'sheet',
  include: 'id,name',
  maxChars: 1200,
});
console.log(tabs.ndjson);
const checks = [
  ['Summary', 'A1:E18'],
  ['Inventory', 'A1:Q11'],
];
const assetSheet = [
  'Serialized assets',
  'Serialized Assets',
  'Serialized',
].find((name) => {
  try {
    return Boolean(book.worksheets.getItem(name));
  } catch {
    return false;
  }
});
if (assetSheet) checks.push([assetSheet, 'A1:H10']);
for (const [sheetName, range] of checks) {
  const blob = await book.render({ sheetName, range, scale: 1, format: 'png' });
  await writeFile(
    resolve(output, `${sheetName.toLowerCase().replaceAll(' ', '-')}.png`),
    new Uint8Array(await blob.arrayBuffer()),
  );
}
