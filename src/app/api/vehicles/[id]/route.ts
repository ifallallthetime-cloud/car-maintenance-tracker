import { NextResponse } from "next/server";
import { deleteVehicle, getVehicle } from "@/lib/db";


type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const vehicle = getVehicle(Number(id));

  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  return NextResponse.json(vehicle);
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const deleted = deleteVehicle(Number(id));

  if (!deleted) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
