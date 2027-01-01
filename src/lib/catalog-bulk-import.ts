import * as XLSX from 'xlsx';
import { parsePriceInput } from './menu-pricing';

export type BulkImportItemExtra = { name: string; priceInr: number };

export type BulkImportRow = {
  category: string;
  name: string;
  description?: string;
  priceInr: number | null;
  variantName?: string;
  isAvailable: boolean;
  isNonVeg: boolean;
  isFeatured: boolean;
  imageUrl?: string;
  itemExtras?: BulkImportItemExtra[];
};

export type BulkImportResult = {
  categoriesCreated: number;
  itemsCreated: number;
  rowsSkipped: number;
  errors: string[];
};

export type BulkImportSampleOptions = {
  showVegBadge: boolean;
  featured: boolean;
  categories?: string[];
  sizes?: string[];
  sizesByCategory?: Record<string, string[]>;
};

const HEADER_ALIASES: Record<string, keyof BulkImportRow | 'type' | 'skip' | 'itemExtras'> = {
  category: 'category',
  categories: 'category',
  item_name: 'name',
  product_name: 'name',
  product: 'name',
  name: 'name',
  item: 'name',
  description: 'description',
  desc: 'description',
  price: 'priceInr',
  price_inr: 'priceInr',
  priceinr: 'priceInr',
  mrp: 'priceInr',
  variant: 'variantName',
  variant_name: 'variantName',
  variation: 'variantName',
  size: 'variantName',
  model: 'variantName',
  available: 'isAvailable',
  in_stock: 'isAvailable',
  stock: 'isAvailable',
  type: 'type',
  food_type: 'type',
  veg_nonveg: 'type',
  non_veg: 'isNonVeg',
  nonveg: 'isNonVeg',
  is_non_veg: 'isNonVeg',
  featured: 'isFeatured',
  is_featured: 'isFeatured',
  special: 'isFeatured',
  image_url: 'imageUrl',
  image: 'imageUrl',
  photo_url: 'imageUrl',
  photo: 'imageUrl',
  customize_options: 'itemExtras',
  customization_options: 'itemExtras',
  item_extras: 'itemExtras',
  extras: 'itemExtras',
};

function normHeader(cell: unknown): string {
  return String(cell ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
}

function parseYesNo(raw: unknown, defaultValue: boolean): boolean {
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultValue;
  const v = String(raw).trim().toLowerCase();
  if (['yes', 'y', 'true', '1', 'in stock', 'available'].includes(v)) return true;
  if (['no', 'n', 'false', '0', 'out of stock', 'unavailable'].includes(v)) return false;
  return defaultValue;
}

function parseNonVegType(raw: unknown): boolean | undefined {
  const v = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ');
  if (!v) return undefined;
  if (['non veg', 'nonveg', 'nv', 'non vegetarian'].includes(v)) return true;
  if (['veg', 'vegetarian', 'v'].includes(v)) return false;
  return undefined;
}

function parseImageUrl(raw: unknown): string | undefined {
  const v = String(raw ?? '').trim();
  return /^https?:\/\//i.test(v) ? v : undefined;
}

/** Semicolon-separated entries: `Extra ghee:30` or free `No onion`. */
export function parseCustomizeOptionsCell(raw: unknown): BulkImportItemExtra[] | undefined {
  const text = String(raw ?? '').trim();
  if (!text) return undefined;
  const out: BulkImportItemExtra[] = [];
  for (const chunk of text.split(/[;\n]+/)) {
    const part = chunk.trim();
    if (!part) continue;
    const colon = part.indexOf(':');
    let name: string;
    let priceInr = 0;
    if (colon >= 0) {
      name = part.slice(0, colon).trim();
      const price = parsePriceInput(part.slice(colon + 1).trim());
      priceInr = price ?? 0;
    } else {
      name = part;
    }
    if (!name) continue;
    out.push({ name, priceInr });
  }
  return out.length ? out : undefined;
}

function uniqueNames(values: Array<string | number | undefined>) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const name = String(raw ?? '').trim();
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export function bulkImportColumns({ showVegBadge, featured }: BulkImportSampleOptions): string[] {
  return [
    'category',
    'item_name',
    'description',
    ...(showVegBadge ? ['type'] : []),
    'variant_name',
    'price_inr',
    'available',
    ...(featured ? ['featured'] : []),
    'customize_options',
    'image_url',
  ];
}

function sizesFor(opts: BulkImportSampleOptions, category: string, fallback: string[]) {
  const named = uniqueNames(opts.sizesByCategory?.[category] ?? []);
  return named.length ? named : uniqueNames(opts.sizes ?? fallback);
}

function sampleRows(opts: BulkImportSampleOptions): Record<string, string | number>[] {
  const { showVegBadge, featured } = opts;
  const cats = uniqueNames(opts.categories ?? []);
  const type = (value: string): Record<string, string> => (showVegBadge ? { type: value } : {});
  const pin = (value: string): Record<string, string> => (featured ? { featured: value } : {});
  const customize = (value: string): Record<string, string> => ({ customize_options: value });
  if (showVegBadge) {
    const catA = cats[0] ?? 'Starters';
    const catB = cats[1] ?? catA;
    const aSizes = sizesFor(opts, catA, ['Half', 'Full']);
    const bSizes = sizesFor(opts, catB, ['Half', 'Full']);
    const rows: Record<string, string | number>[] = [
      { category: catA, item_name: 'Paneer tikka', description: 'Char-grilled cottage cheese', ...type('veg'), variant_name: aSizes[0] ?? '', price_inr: 180, available: 'yes', ...pin('no'), ...customize('Extra butter:20; Less spicy'), image_url: '' },
    ];
    if (aSizes[1]) {
      rows.push({ category: catA, item_name: 'Paneer tikka', description: 'Char-grilled cottage cheese', ...type('veg'), variant_name: aSizes[1], price_inr: 280, available: 'yes', ...pin('no'), customize_options: '', image_url: '' });
    }
    rows.push({ category: catB, item_name: 'Butter chicken', description: 'Tomato gravy', ...type('non-veg'), variant_name: bSizes[0] ?? '', price_inr: 320, available: 'yes', ...pin('yes'), customize_options: '', image_url: '' });
    return rows;
  }
  const catA = cats[0] ?? 'Mobile';
  const catB = cats[1] ?? 'Computer';
  const aSizes = sizesFor(opts, catA, ['128GB', '256GB']);
  const bSizes = sizesFor(opts, catB, []);
  return [
    { category: catA, item_name: 'Vivo X1', description: '6.5" display, 128GB', variant_name: aSizes[0] ?? '128GB', price_inr: 15999, available: 'yes', ...pin('no'), customize_options: '', image_url: '' },
    { category: catA, item_name: 'Vivo X1', description: '6.5" display, 128GB', variant_name: aSizes[1] ?? '256GB', price_inr: 17999, available: 'yes', ...pin('no'), customize_options: '', image_url: '' },
    { category: catB, item_name: 'Office keyboard', description: '', variant_name: bSizes[0] ?? '', price_inr: 1299, available: 'yes', ...pin('yes'), customize_options: '', image_url: '' },
  ];
}

export function parseBulkImportRecords(rows: Record<string, unknown>[]): BulkImportRow[] {
  const out: BulkImportRow[] = [];
  for (const raw of rows) {
    const mapped: Partial<BulkImportRow> & { type?: boolean } = {
      isAvailable: true,
      isNonVeg: false,
      isFeatured: false,
      priceInr: null,
    };
    for (const [key, value] of Object.entries(raw)) {
      const field = HEADER_ALIASES[normHeader(key)];
      if (!field || field === 'skip') continue;
      if (field === 'priceInr') {
        mapped.priceInr = typeof value === 'number' ? value : parsePriceInput(String(value ?? ''));
      } else if (field === 'isAvailable') {
        mapped.isAvailable = parseYesNo(value, true);
      } else if (field === 'isNonVeg') {
        mapped.isNonVeg = parseYesNo(value, false);
      } else if (field === 'type') {
        const parsed = parseNonVegType(value);
        if (parsed !== undefined) mapped.isNonVeg = parsed;
      } else if (field === 'isFeatured') {
        mapped.isFeatured = parseYesNo(value, false);
      } else if (field === 'imageUrl') {
        mapped.imageUrl = parseImageUrl(value);
      } else if (field === 'variantName') {
        const s = String(value ?? '').trim();
        if (s) mapped.variantName = s;
      } else if (field === 'itemExtras') {
        mapped.itemExtras = parseCustomizeOptionsCell(value);
      } else if (field === 'name' || field === 'category' || field === 'description') {
        mapped[field] = String(value ?? '').trim();
      }
    }
    if (!mapped.category || !mapped.name) continue;
    out.push({
      category: mapped.category,
      name: mapped.name,
      description: mapped.description,
      priceInr: mapped.priceInr ?? null,
      variantName: mapped.variantName,
      isAvailable: mapped.isAvailable ?? true,
      isNonVeg: mapped.isNonVeg ?? false,
      isFeatured: mapped.isFeatured ?? false,
      imageUrl: mapped.imageUrl,
      itemExtras: mapped.itemExtras,
    });
  }
  return out;
}

export function parseBulkImportFile(file: File): Promise<BulkImportRow[]> {
  return file.arrayBuffer().then((buf) => {
    const wb = XLSX.read(buf, { type: 'array' });
    const sheetName = wb.SheetNames.find((n) => n.trim().toLowerCase() === 'items') ?? wb.SheetNames[0];
    const sheet = sheetName ? wb.Sheets[sheetName] : undefined;
    if (!sheet) return [];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    return parseBulkImportRecords(rows);
  });
}

const SAMPLE_DROPDOWN_ROWS = 500;

function sheetXml(content: unknown) {
  if (typeof content === 'string') return content;
  if (content instanceof Uint8Array) return new TextDecoder().decode(content);
  if (ArrayBuffer.isView(content)) return new TextDecoder().decode(content as Uint8Array);
  return '';
}

function withListDropdowns(
  xlsx: Uint8Array,
  validations: { sqref: string; formula: string; strict: boolean }[],
) {
  if (!validations.length) return xlsx;
  const cfb = XLSX.CFB.read(xlsx, { type: 'array' });
  const entry = XLSX.CFB.find(cfb, '/xl/worksheets/sheet1.xml');
  if (!entry) return xlsx;
  const block = `<dataValidations count="${validations.length}">${validations
    .map(
      (v) =>
        `<dataValidation type="list" allowBlank="1" showErrorMessage="${v.strict ? 1 : 0}" sqref="${v.sqref}"><formula1>${v.formula.startsWith('=') ? v.formula : `=${v.formula}`}</formula1></dataValidation>`,
    )
    .join('')}</dataValidations>`;
  const xml = sheetXml(entry.content);
  const next = xml.includes('</sheetData>')
    ? xml.replace('</sheetData>', `</sheetData>${block}`)
    : xml.replace('</worksheet>', `${block}</worksheet>`);
  const bytes = new TextEncoder().encode(next);
  entry.content = bytes;
  entry.size = bytes.length;
  return new Uint8Array(XLSX.CFB.write(cfb, { fileType: 'zip', type: 'array', compression: true }) as ArrayBuffer);
}

export function buildBulkImportSample(opts: BulkImportSampleOptions) {
  const rows = sampleRows(opts);
  const cols = bulkImportColumns(opts);
  const categories = uniqueNames([...(opts.categories ?? []), ...rows.map((row) => row.category)]);
  const sizes = uniqueNames([...(opts.sizes ?? []), ...rows.map((row) => row.variant_name)]);
  const yesNo = ['yes', 'no'] as const;
  const listCols: string[][] = [categories];
  if (opts.showVegBadge) listCols.push(['veg', 'non-veg']);
  let variantCol = -1;
  if (sizes.length) {
    variantCol = listCols.length;
    listCols.push(sizes);
  }
  const yesNoCol = listCols.length;
  listCols.push([...yesNo]);
  const listRows = Math.max(...listCols.map((list) => list.length), 1);
  const listSheet = Array.from({ length: listRows }, (_, i) => listCols.map((list) => list[i] ?? ''));
  const ws = XLSX.utils.json_to_sheet(rows, { header: cols });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Items');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(listSheet), 'Lists');
  wb.Workbook = { Sheets: [{ Hidden: 0 }, { Hidden: 1 }] };
  const raw = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
  const col = (name: string) => XLSX.utils.encode_col(cols.indexOf(name));
  const sqref = (name: string) => `${col(name)}2:${col(name)}${SAMPLE_DROPDOWN_ROWS}`;
  const listRef = (index: number, length: number) => `Lists!$${XLSX.utils.encode_col(index)}$1:$${XLSX.utils.encode_col(index)}$${length}`;
  const validations: { sqref: string; formula: string; strict: boolean }[] = [];
  if (categories.length) validations.push({ sqref: sqref('category'), formula: listRef(0, categories.length), strict: false });
  if (opts.showVegBadge) validations.push({ sqref: sqref('type'), formula: listRef(1, 2), strict: true });
  if (variantCol >= 0) validations.push({ sqref: sqref('variant_name'), formula: listRef(variantCol, sizes.length), strict: false });
  validations.push({ sqref: sqref('available'), formula: listRef(yesNoCol, 2), strict: true });
  if (opts.featured) validations.push({ sqref: sqref('featured'), formula: listRef(yesNoCol, 2), strict: true });
  return withListDropdowns(raw, validations);
}

export function downloadBulkImportSample(opts: BulkImportSampleOptions) {
  const bytes = buildBulkImportSample(opts);
  const url = URL.createObjectURL(
    new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'quickpick-bulk-import-sample.xlsx';
  link.click();
  URL.revokeObjectURL(url);
}

type CategoryRef = { id: string; name: string; priceVariants?: { id: string; name: string }[] };

type ApiFn = (path: string, options?: { method?: string; body?: unknown }) => Promise<unknown>;

function categoryKey(name: string) {
  return name.trim().toLowerCase();
}

function itemGroupKey(category: string, name: string) {
  return `${categoryKey(category)}\0${name.trim().toLowerCase()}`;
}

export async function runBulkImport(
  locationId: string,
  priceVariantScope: 'category' | 'product',
  initialCategories: CategoryRef[],
  rows: BulkImportRow[],
  api: ApiFn,
): Promise<BulkImportResult> {
  const errors: string[] = [];
  let categoriesCreated = 0;
  let itemsCreated = 0;
  let rowsSkipped = 0;

  const categories = [...initialCategories];
  const byKey = new Map(categories.map((c) => [categoryKey(c.name), c]));

  async function ensureCategory(name: string): Promise<CategoryRef | null> {
    const key = categoryKey(name);
    const existing = byKey.get(key);
    if (existing) return existing;
    try {
      const created = (await api(`/api/locations/${locationId}/quickmenu/categories`, {
        method: 'POST',
        body: { name: name.trim() },
      })) as CategoryRef;
      categories.push(created);
      byKey.set(key, created);
      categoriesCreated += 1;
      return created;
    } catch {
      errors.push(`Could not create category "${name}"`);
      return null;
    }
  }

  const groups = new Map<string, BulkImportRow[]>();
  for (const row of rows) {
    const gk = itemGroupKey(row.category, row.name);
    const list = groups.get(gk) ?? [];
    list.push(row);
    groups.set(gk, list);
  }

  for (const group of groups.values()) {
    const first = group[0]!;
    const category = await ensureCategory(first.category);
    if (!category) {
      rowsSkipped += group.length;
      continue;
    }

    const description = group.map((r) => r.description?.trim()).find((d) => d) ?? undefined;
    const isAvailable = group.every((r) => r.isAvailable);
    const isNonVeg = group.some((r) => r.isNonVeg);
    const isFeatured = group.some((r) => r.isFeatured);
    const imageUrl = group.map((r) => r.imageUrl).find((url) => url);
    const itemExtras = group.map((r) => r.itemExtras).find((extras) => extras?.length);

    const body: Record<string, unknown> = {
      name: first.name.trim(),
      description,
      isAvailable,
      isNonVeg,
      isFeatured,
      ...(imageUrl ? { imageUrl } : {}),
      ...(itemExtras ? { itemExtras } : {}),
    };

    if (priceVariantScope === 'product') {
      const withVariant = group.filter((r) => r.variantName && r.priceInr != null);
      const singlePrice = group.find((r) => r.priceInr != null && !r.variantName);
      if (withVariant.length > 0) {
        body.itemPriceOptions = withVariant.map((r) => ({
          name: r.variantName!,
          priceInr: r.priceInr!,
        }));
      } else if (singlePrice?.priceInr != null) {
        body.priceInr = singlePrice.priceInr;
      } else if (group.length === 1 && first.priceInr != null) {
        body.priceInr = first.priceInr;
      } else {
        errors.push(`"${first.name}" in "${first.category}": missing price`);
        rowsSkipped += group.length;
        continue;
      }
    } else {
      const catVariants = category.priceVariants ?? [];
      if (catVariants.length > 0) {
        const variantPrices: { variantId: string; priceInr: number }[] = [];
        for (const row of group) {
          if (row.priceInr == null) continue;
          const match = catVariants.find(
            (v) => v.name.trim().toLowerCase() === (row.variantName ?? '').trim().toLowerCase(),
          );
          if (match) variantPrices.push({ variantId: match.id, priceInr: row.priceInr });
        }
        if (variantPrices.length === 0 && group.length === 1 && first.priceInr != null) {
          if (catVariants.length === 1) {
            variantPrices.push({ variantId: catVariants[0]!.id, priceInr: first.priceInr });
          } else {
            errors.push(
              `"${first.name}": set variant_name to one of: ${catVariants.map((v) => v.name).join(', ')}`,
            );
            rowsSkipped += group.length;
            continue;
          }
        }
        if (variantPrices.length === 0) {
          errors.push(`"${first.name}" in "${first.category}": missing variant prices`);
          rowsSkipped += group.length;
          continue;
        }
        body.variantPrices = variantPrices;
      } else if (first.priceInr != null) {
        body.priceInr = first.priceInr;
      } else {
        errors.push(`"${first.name}" in "${first.category}": missing price`);
        rowsSkipped += group.length;
        continue;
      }
    }

    try {
      await api(`/api/locations/${locationId}/quickmenu/categories/${category.id}/items`, {
        method: 'POST',
        body,
      });
      itemsCreated += 1;
    } catch {
      errors.push(`Could not add "${first.name}" in "${first.category}"`);
      rowsSkipped += group.length;
    }
  }

  return { categoriesCreated, itemsCreated, rowsSkipped, errors };
}
