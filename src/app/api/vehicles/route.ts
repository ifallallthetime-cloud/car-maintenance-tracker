import { NextResponse } from "next/server";
import { createVehicle, listVehicles } from "@/lib/db";


export async function GET() {
  return NextResponse.json(listVehicles());
}

export async function POST(request: Request) {
  const body = await request.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const vehicle = createVehicle({
    name,
    make: body.make?.trim() || null,
    model: body.model?.trim() || null,
    year: body.year ? Number(body.year) : null,
    vin: body.vin?.trim() || null,
    current_mileage: body.current_mileage
      ? Number(body.current_mileage)
      : 0,
  });

  return NextResponse.json(vehicle, { status: 201 });
}
