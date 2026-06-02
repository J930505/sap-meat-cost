import { getBatchData, updateBatchUnclassifiedRows } from "./db";
import {
  ClassifiedRow,
  summarizeByCategory,
  summarizeByCut,
  summarizeOverall,
  summarizeUnclassified
} from "./calculations";

export async function buildBatchResult(batchId: number) {
  const { batch, mappings, purchaseRows } = await getBatchData(batchId);

  if (!batch) return null;

  const mappingByName = new Map(mappings.filter((item) => item.active).map((item) => [item.materialName, item]));
  const classifiedRows: ClassifiedRow[] = purchaseRows
    .filter((row) => row.quantity !== null && row.amount !== null)
    .map((row) => {
      const mapping = mappingByName.get(row.materialName);
      return {
        materialCode: row.materialCode,
        materialName: row.materialName,
        quantity: row.quantity ?? 0,
        amount: row.amount ?? 0,
        category: mapping?.category ?? null,
        cutName: mapping?.cutName ?? null,
        includeInAverage: mapping?.includeInAverage ?? false
      };
    });

  const validDetails = purchaseRows
    .filter((row) => row.isValid && row.quantity !== null && row.amount !== null)
    .map((row) => {
      const mapping = mappingByName.get(row.materialName);
      return {
        id: row.id,
        storeCode: row.storeCode,
        storeName: row.storeName,
        materialCode: row.materialCode,
        materialName: row.materialName,
        quantity: row.quantity ?? 0,
        unit: row.unit,
        postingDate: row.postingDate,
        amount: row.amount ?? 0,
        currency: row.currency,
        category: mapping?.category ?? null,
        cutName: mapping?.cutName ?? null,
        unitCost: row.unitCost,
        includeInAverage: mapping?.includeInAverage ?? false
      };
    });
  const excludedDetails = purchaseRows
    .filter((row) => !row.isValid)
    .map((row) => ({
      id: row.id,
      storeCode: row.storeCode,
      storeName: row.storeName,
      materialCode: row.materialCode,
      materialName: row.materialName,
      quantity: row.quantity,
      unit: row.unit,
      postingDate: row.postingDate,
      amount: row.amount,
      currency: row.currency,
      invalidReason: row.invalidReason
    }));
  const unclassified = summarizeUnclassified(classifiedRows);

  await updateBatchUnclassifiedRows(batchId, unclassified.length);

  return {
    batch: {
      ...batch,
      unclassifiedRows: unclassified.length
    },
    overall: summarizeOverall(classifiedRows),
    categories: summarizeByCategory(classifiedRows),
    cuts: summarizeByCut(classifiedRows),
    unclassified,
    validDetails,
    excludedDetails
  };
}
