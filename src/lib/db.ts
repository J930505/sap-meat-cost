import { defaultMappings } from "./defaultMappings";

export type ImportBatchRecord = {
  id: number;
  fileName: string;
  importedAt: string;
  totalRows: number;
  validRows: number;
  excludedRows: number;
  unclassifiedRows: number;
  amountBasis: string;
  periodType: string;
};

export type PurchaseRowRecord = {
  id: number;
  importBatchId: number;
  storeCode: string | null;
  storeName: string | null;
  materialCode: string | null;
  materialName: string;
  quantity: number | null;
  unit: string | null;
  postingDate: string | null;
  amount: number | null;
  currency: string | null;
  category: string | null;
  cutName: string | null;
  unitCost: number | null;
  isValid: boolean;
  invalidReason: string | null;
};

export type MaterialMappingRecord = {
  id: number;
  materialName: string;
  category: string;
  cutName: string;
  includeInAverage: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

const supabaseUrl = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

function now() {
  return new Date().toISOString();
}

function assertSupabaseEnv() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("missing_supabase_env");
  }
}

function toMapping(row: Record<string, any>): MaterialMappingRecord {
  return {
    id: Number(row.id),
    materialName: row.material_name,
    category: row.category,
    cutName: row.cut_name,
    includeInAverage: Boolean(row.include_in_average),
    active: Boolean(row.active),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toBatch(row: Record<string, any>): ImportBatchRecord {
  return {
    id: Number(row.id),
    fileName: row.file_name,
    importedAt: row.imported_at,
    totalRows: Number(row.total_rows),
    validRows: Number(row.valid_rows),
    excludedRows: Number(row.excluded_rows),
    unclassifiedRows: Number(row.unclassified_rows),
    amountBasis: row.amount_basis,
    periodType: row.period_type
  };
}

function toPurchaseRow(row: Record<string, any>): PurchaseRowRecord {
  return {
    id: Number(row.id),
    importBatchId: Number(row.import_batch_id),
    storeCode: row.store_code,
    storeName: row.store_name,
    materialCode: row.material_code,
    materialName: row.material_name,
    quantity: row.quantity === null ? null : Number(row.quantity),
    unit: row.unit,
    postingDate: row.posting_date,
    amount: row.amount === null ? null : Number(row.amount),
    currency: row.currency,
    category: row.category,
    cutName: row.cut_name,
    unitCost: row.unit_cost === null ? null : Number(row.unit_cost),
    isValid: Boolean(row.is_valid),
    invalidReason: row.invalid_reason
  };
}

async function supabaseRequest<T>(pathName: string, init: RequestInit = {}) {
  assertSupabaseEnv();

  const response = await fetch(`${supabaseUrl}/rest/v1/${pathName}`, {
    ...init,
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers ?? {})
    }
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`supabase_error:${response.status}:${text}`);
  }

  if (response.status === 204) return null as T;

  const text = await response.text();
  if (!text) return null as T;

  return JSON.parse(text) as T;
}

let supabaseSeeded = false;

async function ensureSupabaseSeeded() {
  if (supabaseSeeded) return;

  const mappings = await supabaseRequest<any[]>("material_mappings?select=id&limit=1");
  if (mappings.length === 0) {
    const categories = Array.from(new Set(defaultMappings.map((item) => item.category))).map((name) => ({ name }));
    await supabaseRequest("categories?on_conflict=name", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(categories)
    });
    await supabaseRequest("material_mappings?on_conflict=material_name", {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(
        defaultMappings.map((item) => ({
          material_name: item.materialName,
          category: item.category,
          cut_name: item.cutName,
          include_in_average: true,
          active: true
        }))
      )
    });
  }

  supabaseSeeded = true;
}

export async function listMappings() {
  await ensureSupabaseSeeded();
  const rows = await supabaseRequest<any[]>("material_mappings?select=*&order=active.desc,category.asc,material_name.asc");
  return rows.map(toMapping);
}

export async function listCategories() {
  await ensureSupabaseSeeded();
  const rows = await supabaseRequest<any[]>("categories?select=name&order=name.asc");
  return rows.map((row) => row.name);
}

export async function addCategory(category: string) {
  const name = category.trim();
  if (!name) throw new Error("category_required");
  await supabaseRequest("categories?on_conflict=name", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ name })
  });
  return name;
}

export async function upsertMapping(input: Omit<MaterialMappingRecord, "id" | "createdAt" | "updatedAt">) {
  await addCategory(input.category);
  const rows = await supabaseRequest<any[]>("material_mappings?on_conflict=material_name", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify({
      material_name: input.materialName,
      category: input.category,
      cut_name: input.cutName,
      include_in_average: input.includeInAverage,
      active: input.active,
      updated_at: now()
    })
  });
  return toMapping(rows[0]);
}

export async function updateMapping(id: number, input: Omit<MaterialMappingRecord, "id" | "createdAt" | "updatedAt">) {
  await addCategory(input.category);
  const rows = await supabaseRequest<any[]>(`material_mappings?id=eq.${id}`, {
    method: "PATCH",
    body: JSON.stringify({
      material_name: input.materialName,
      category: input.category,
      cut_name: input.cutName,
      include_in_average: input.includeInAverage,
      active: input.active,
      updated_at: now()
    })
  });
  if (!rows[0]) throw new Error("mapping_not_found");
  return toMapping(rows[0]);
}

export async function setMappingActive(id: number, active: boolean) {
  const rows = await supabaseRequest<any[]>(`material_mappings?id=eq.${id}`, {
    method: "PATCH",
    body: JSON.stringify({ active, updated_at: now() })
  });
  if (!rows[0]) throw new Error("mapping_not_found");
  return toMapping(rows[0]);
}

export async function deleteMapping(id: number) {
  await supabaseRequest(`material_mappings?id=eq.${id}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" }
  });
}

export async function createImportBatch(input: Omit<ImportBatchRecord, "id" | "importedAt">, rows: Omit<PurchaseRowRecord, "id" | "importBatchId">[]) {
  const batchRows = await supabaseRequest<any[]>("import_batches", {
    method: "POST",
    body: JSON.stringify({
      file_name: input.fileName,
      total_rows: input.totalRows,
      valid_rows: input.validRows,
      excluded_rows: input.excludedRows,
      unclassified_rows: input.unclassifiedRows,
      amount_basis: input.amountBasis,
      period_type: input.periodType
    })
  });
  const batch = toBatch(batchRows[0]);

  if (rows.length > 0) {
    await supabaseRequest("purchase_rows", {
      method: "POST",
      body: JSON.stringify(
        rows.map((row) => ({
          import_batch_id: batch.id,
          store_code: row.storeCode,
          store_name: row.storeName,
          material_code: row.materialCode,
          material_name: row.materialName,
          quantity: row.quantity,
          unit: row.unit,
          posting_date: row.postingDate,
          amount: row.amount,
          currency: row.currency,
          category: row.category,
          cut_name: row.cutName,
          unit_cost: row.unitCost,
          is_valid: row.isValid,
          invalid_reason: row.invalidReason
        }))
      )
    });
  }

  return batch;
}

export async function getBatchData(batchId: number) {
  const [batchRows, mappings, purchaseRows] = await Promise.all([
    supabaseRequest<any[]>(`import_batches?select=*&id=eq.${batchId}`),
    supabaseRequest<any[]>("material_mappings?select=*"),
    supabaseRequest<any[]>(`purchase_rows?select=*&import_batch_id=eq.${batchId}`)
  ]);
  return {
    batch: batchRows[0] ? toBatch(batchRows[0]) : null,
    mappings: mappings.map(toMapping),
    purchaseRows: purchaseRows.map(toPurchaseRow)
  };
}

export async function updateBatchUnclassifiedRows(batchId: number, unclassifiedRows: number) {
  await supabaseRequest(`import_batches?id=eq.${batchId}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ unclassified_rows: unclassifiedRows })
  });
}
