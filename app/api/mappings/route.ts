import { NextRequest, NextResponse } from "next/server";
import { listMappings, upsertMapping } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const mappings = await listMappings();

  return NextResponse.json({ mappings });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const materialName = String(body.materialName ?? "").trim();
    const category = String(body.category ?? "").trim();
    const cutName = String(body.cutName ?? "").trim();

    if (!materialName || !category || !cutName) {
      return NextResponse.json({ error: "分類、SAP 物料說明與部位名稱皆為必填。" }, { status: 400 });
    }

    const mapping = await upsertMapping({
      materialName,
      category,
      cutName,
      includeInAverage: Boolean(body.includeInAverage),
      active: Boolean(body.active)
    });

    return NextResponse.json({ mapping });
  } catch (error) {
    console.error(error);
    const detail = error instanceof Error ? error.message : "unknown_error";
    return NextResponse.json({ error: `新增分類設定失敗：${detail}` }, { status: 500 });
  }
}
