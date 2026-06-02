import { NextRequest, NextResponse } from "next/server";
import { deleteMapping, setMappingActive, updateMapping } from "@/lib/db";

export const runtime = "nodejs";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const id = Number(params.id);
    const body = await request.json();
    const materialName = String(body.materialName ?? "").trim();
    const category = String(body.category ?? "").trim();
    const cutName = String(body.cutName ?? "").trim();

    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "分類設定 ID 不正確。" }, { status: 400 });
    }

    if (!materialName || !category || !cutName) {
      return NextResponse.json({ error: "分類、SAP 物料說明與部位名稱皆為必填。" }, { status: 400 });
    }

    const mapping = await updateMapping(id, {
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
    return NextResponse.json({ error: `更新分類設定失敗：${detail}` }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const id = Number(params.id);
    const body = await request.json();

    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "分類設定 ID 不正確。" }, { status: 400 });
    }

    const mapping = await setMappingActive(id, Boolean(body.active));

    return NextResponse.json({ mapping });
  } catch (error) {
    console.error(error);
    const detail = error instanceof Error ? error.message : "unknown_error";
    return NextResponse.json({ error: `切換分類設定失敗：${detail}` }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const id = Number(params.id);

    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "分類設定 ID 不正確。" }, { status: 400 });
    }

    await deleteMapping(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    const detail = error instanceof Error ? error.message : "unknown_error";
    return NextResponse.json({ error: `刪除分類設定失敗：${detail}` }, { status: 500 });
  }
}
