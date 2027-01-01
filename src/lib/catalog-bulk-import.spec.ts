import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { buildBulkImportSample, parseBulkImportRecords } from './catalog-bulk-import';

const bytes = buildBulkImportSample({
  showVegBadge: true,
  featured: true,
  categories: ['Biryan', 'Rolls'],
  sizes: ['Half', 'Full', 'PER KG'],
  sizesByCategory: { Biryan: ['Half', 'Full'], Rolls: ['PER KG'] },
});
const xml = Buffer.from(XLSX.CFB.find(XLSX.CFB.read(bytes, { type: 'buffer' }), '/xl/worksheets/sheet1.xml')!.content).toString('utf8');
assert.ok(xml.includes('</sheetData><dataValidations'), 'Excel requires dataValidations immediately after sheetData');
if (xml.includes('<ignoredErrors')) {
  assert.ok(xml.indexOf('<dataValidations') < xml.indexOf('<ignoredErrors'));
}

const rows = parseBulkImportRecords(XLSX.utils.sheet_to_json(XLSX.read(bytes, { type: 'buffer' }).Sheets.Items, { defval: '' }));
assert.equal(rows[0]?.category, 'Biryan');
assert.equal(rows[0]?.variantName, 'Half');
assert.equal(rows[1]?.variantName, 'Full');
assert.equal(rows[2]?.category, 'Rolls');
assert.equal(rows[2]?.variantName, 'PER KG');
assert.equal(rows[0]?.itemExtras?.[0]?.priceInr, 20);

console.log('catalog-bulk-import self-check ok');
