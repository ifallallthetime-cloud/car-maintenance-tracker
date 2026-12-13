import { NextResponse } from "next/server";
import { deleteMaintenance } from "@/lib/db";


type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const deleted = deleteMaintenance(Number(id));

  if (!deleted) {
    return NextResponse.json({ error: "Record not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
