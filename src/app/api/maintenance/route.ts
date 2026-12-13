import { NextResponse } from "next/server";
import { createMaintenance, getVehicle, listMaintenance } from "@/lib/db";


export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const vehicleId = searchParams.get("vehicleId");

  return NextResponse.json(
    listMaintenance(vehicleId ? Number(vehicleId) : undefined),
  );
}

export async function POST(request: Request) {
  const body = await request.json();
  const vehicleId = Number(body.vehicle_id);
  const serviceType =
    typeof body.service_type === "string" ? body.service_type.trim() : "";
  const serviceDate =
    typeof body.service_date === "string" ? body.service_date.trim() : "";
  const mileage = Number(body.mileage);

  if (!vehicleId || !getVehicle(vehicleId)) {
    return NextResponse.json({ error: "Valid vehicle is required" }, { status: 400 });
  }

  if (!serviceType) {
    return NextResponse.json(
      { error: "Service type is required" },
      { status: 400 },
    );
  }

  if (!serviceDate) {
    return NextResponse.json(
      { error: "Service date is required" },
      { status: 400 },
    );
  }

  if (!Number.isFinite(mileage) || mileage < 0) {
    return NextResponse.json(
      { error: "Valid mileage is required" },
      { status: 400 },
    );
  }

  const record = createMaintenance({
    vehicle_id: vehicleId,
    service_type: serviceType,
    service_date: serviceDate,
    mileage,
    cost:
      body.cost === "" || body.cost == null ? null : Number(body.cost),
    notes: body.notes?.trim() || null,
  });

  return NextResponse.json(record, { status: 201 });
}
