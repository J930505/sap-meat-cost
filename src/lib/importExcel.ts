import * as XLSX from "xlsx";

export type RequiredField =
  | "storeCode"
  | "storeName"
  | "materialCode"
  | "materialName"
  | "quantity"
  | "unit"
  | "postingDate"
  | "amount"
  | "currency";

export type ParsedPurchaseRow = {
  storeCode: string | null;
  storeName: string | null;
  materialCode: string | null;
  materialName: string;
  quantity: number | null;
  unit: string | null;
  postingDate: Date | null;
  amount: number | null;
  currency: string | null;
  unitCost: number | null;
  isValid: boolean;
  invalidReason: string | null;
};

export type ExcelParseResult = {
  rows: ParsedPurchaseRow[];
  totalRows: number;
  validRows: number;
  excludedRows: number;
  missingFields: string[];
};

const fieldLabels: Record<RequiredField, string> = {
  storeCode: "工廠",
  storeName: "工廠說明",
  materialCode: "物料",
  materialName: "物料說明",
  quantity: "數量",
  unit: "基礎計量單位",
  postingDate: "過帳日期",
  amount: "金額〈本國貨幣〉",
  currency: "幣別"
};

const aliases: Record<RequiredField, string[]> = {
  storeCode: ["工廠"],
  storeName: ["工廠說明"],
  materialCode: ["物料"],
  materialName: ["物料說明"],
  quantity: ["數量"],
  unit: ["基礎計量單位", "基本計量單位", "計量單位"],
  postingDate: ["過帳日期"],
  amount: ["金額〈本國貨幣〉", "金額(本國貨幣)", "金額 本國貨幣", "本國貨幣金額"],
  currency: ["幣別", "貨幣"]
};

function normalizeHeader(value: unknown) {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .replace(/[<>]/g, (char) => (char === "<" ? "〈" : "〉"))
    .trim();
}

function parseNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value === null || value === undefined) return null;

  const text = String(value).trim();
  if (!text) return null;

  const isNegativeParentheses = /^\(.+\)$/.test(text);
  const normalized = text.replace(/[,\s]/g, "").replace(/[()]/g, "");
  const parsed = Number(normalized);

  if (!Number.isFinite(parsed)) return null;
  return isNegativeParentheses ? -parsed : parsed;
}

function parseText(value: unknown) {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

function parsePostingDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;

  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(Date.UTC(1899, 11, 30 + value));
  }

  const text = parseText(value);
  if (!text) return null;

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return parsed;

  const serial = parseNumber(text);
  if (serial !== null) return new Date(Date.UTC(1899, 11, 30 + serial));

  return null;
}

function isLikelyTotalRow(materialName: string | null, quantity: number | null, postingDate: Date | null) {
  const name = materialName ?? "";
  return (
    /合計|總計|小計|total/i.test(name) ||
    (!materialName && quantity === null) ||
    (!postingDate && quantity === null)
  );
}

function buildHeaderMap(headerRow: unknown[]) {
  const normalizedHeaders = headerRow.map(normalizeHeader);
  const map = new Map<RequiredField, number>();

  for (const field of Object.keys(aliases) as RequiredField[]) {
    const candidates = aliases[field].map(normalizeHeader);
    const index = normalizedHeaders.findIndex((header) => candidates.includes(header));
    if (index >= 0) map.set(field, index);
  }

  return map;
}

function findHeaderRow(rows: unknown[][]) {
  for (let rowIndex = 0; rowIndex < Math.min(rows.length, 25); rowIndex += 1) {
    const map = buildHeaderMap(rows[rowIndex] ?? []);
    if (map.size >= 6 && map.has("materialName") && map.has("quantity") && map.has("amount")) {
      return { rowIndex, map };
    }
  }

  return { rowIndex: -1, map: new Map<RequiredField, number>() };
}

function readCell(row: unknown[], map: Map<RequiredField, number>, field: RequiredField) {
  const index = map.get(field);
  return index === undefined ? null : row[index];
}

function validateRow(row: ParsedPurchaseRow) {
  const reasons: string[] = [];

  if (row.quantity === null || row.quantity <= 0) reasons.push("數量空白、0 或負數");
  if (row.amount === null) reasons.push("金額空白或非數字");
  if ((row.unit ?? "").toUpperCase() !== "KG") reasons.push("基礎計量單位不是 KG");
  if (!row.materialName) reasons.push("物料說明空白");
  if (isLikelyTotalRow(row.materialName, row.quantity, row.postingDate)) reasons.push("SAP 合計列或摘要列");

  return reasons;
}

export function parseSapExcel(buffer: Buffer): ExcelParseResult {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true, raw: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : null;
  if (!sheet) {
    return { rows: [], totalRows: 0, validRows: 0, excludedRows: 0, missingFields: Object.values(fieldLabels) };
  }

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null, raw: true });
  const { rowIndex: headerRowIndex, map } = findHeaderRow(matrix);
  const missingFields = (Object.keys(fieldLabels) as RequiredField[])
    .filter((field) => !map.has(field))
    .map((field) => fieldLabels[field]);

  if (headerRowIndex < 0 || missingFields.length > 0) {
    return { rows: [], totalRows: 0, validRows: 0, excludedRows: 0, missingFields };
  }

  const dataRows = matrix.slice(headerRowIndex + 1).filter((row) => row.some((cell) => cell !== null && cell !== ""));
  const parsedRows = dataRows.map((row) => {
    const quantity = parseNumber(readCell(row, map, "quantity"));
    const amount = parseNumber(readCell(row, map, "amount"));
    const materialName = parseText(readCell(row, map, "materialName")) ?? "";
    const parsed: ParsedPurchaseRow = {
      storeCode: parseText(readCell(row, map, "storeCode")),
      storeName: parseText(readCell(row, map, "storeName")),
      materialCode: parseText(readCell(row, map, "materialCode")),
      materialName,
      quantity,
      unit: parseText(readCell(row, map, "unit")),
      postingDate: parsePostingDate(readCell(row, map, "postingDate")),
      amount,
      currency: parseText(readCell(row, map, "currency")),
      unitCost: quantity && amount !== null && quantity > 0 ? amount / quantity : null,
      isValid: false,
      invalidReason: null
    };
    const reasons = validateRow(parsed);
    parsed.isValid = reasons.length === 0;
    parsed.invalidReason = reasons.length > 0 ? reasons.join("、") : null;
    return parsed;
  });

  const validRows = parsedRows.filter((row) => row.isValid).length;

  return {
    rows: parsedRows,
    totalRows: parsedRows.length,
    validRows,
    excludedRows: parsedRows.length - validRows,
    missingFields: []
  };
}
