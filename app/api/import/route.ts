import { NextRequest, NextResponse } from "next/server";
import { parseSapExcel } from "@/lib/importExcel";
import { buildBatchResult } from "@/lib/results";
import { createImportBatch } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "請先選擇要上傳的 Excel 檔案。" }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      return NextResponse.json({ error: "檔案格式需為 .xlsx。" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = parseSapExcel(buffer);

    if (parsed.missingFields.length > 0) {
      return NextResponse.json(
        { error: `Excel 缺少必要欄位：${parsed.missingFields.join("、")}` },
        { status: 400 }
      );
    }

    if (parsed.validRows === 0) {
      return NextResponse.json({ error: "沒有任何有效資料可計算，請確認數量、金額、單位與物料說明。" }, { status: 400 });
    }

    const batch = await createImportBatch(
      {
        fileName: file.name,
        totalRows: parsed.totalRows,
        validRows: parsed.validRows,
        excludedRows: parsed.excludedRows,
        unclassifiedRows: 0,
        amountBasis: "SAP 成本金額",
        periodType: "檔案內全部資料"
      },
      parsed.rows.map((row) => ({
        storeCode: row.storeCode,
        storeName: row.storeName,
        materialCode: row.materialCode,
        materialName: row.materialName || "(空白)",
        quantity: row.quantity,
        unit: row.unit,
        postingDate: row.postingDate?.toISOString() ?? null,
        amount: row.amount,
        currency: row.currency,
        category: null,
        cutName: null,
        unitCost: row.unitCost,
        isValid: row.isValid,
        invalidReason: row.invalidReason
      }))
    );

    const result = await buildBatchResult(batch.id);

    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "匯入失敗，請確認 Excel 內容後再試一次。" }, { status: 500 });
  }
}
