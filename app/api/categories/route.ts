import { NextRequest, NextResponse } from "next/server";
import { addCategory, listCategories } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const categories = await listCategories();
  return NextResponse.json({ categories });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const category = String(body.category ?? "").trim();

    if (!category) {
      return NextResponse.json({ error: "請輸入分類名稱。" }, { status: 400 });
    }

    const savedCategory = await addCategory(category);
    const categories = await listCategories();
    return NextResponse.json({ category: savedCategory, categories });
  } catch (error) {
    console.error(error);
    const detail = error instanceof Error ? error.message : "unknown_error";
    return NextResponse.json({ error: `新增分類失敗：${detail}` }, { status: 500 });
  }
}
