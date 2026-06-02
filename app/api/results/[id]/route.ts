import { NextResponse } from "next/server";
import { buildBatchResult } from "@/lib/results";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const batchId = Number(params.id);
  if (!Number.isInteger(batchId)) {
    return NextResponse.json({ error: "匯入批次 ID 不正確。" }, { status: 400 });
  }

  const result = await buildBatchResult(batchId);
  if (!result) {
    return NextResponse.json({ error: "找不到匯入批次。" }, { status: 404 });
  }

  return NextResponse.json(result);
}
