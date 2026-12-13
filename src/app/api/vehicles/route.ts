import { NextResponse } from "next/server";
import {
  createVehicle,
  listVehicles,
  replaceVehicleSchedules,
  updateVehicleDetails,
} from "@/lib/db";
import { lookupOemSchedule } from "@/lib/oem-lookup";

export async function GET() {
  return NextResponse.json(listVehicles());
}

export async function POST(request: Request) {
  const body = await request.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const lookupEnabled = body.lookup_oem !== false;

  let year = body.year ? Number(body.year) : null;
  let make = body.make?.trim() || null;
  let model = body.model?.trim() || null;
  const vin = body.vin?.trim() || null;

  let lookup = null;
  if (lookupEnabled) {
    lookup = await lookupOemSchedule({
      vin,
      year,
      make,
      model,
    });
    year = year || lookup.year;
    make = make || lookup.make;
    model = model || lookup.model;
  }

  const vehicle = createVehicle({
    name,
    make,
    model,
    year,
    vin,
    current_mileage: body.current_mileage
      ? Number(body.current_mileage)
      : 0,
    schedule_profile: lookup?.profile ?? null,
    schedule_source: lookup?.source ?? "builtin-oem-style",
  });

  if (lookup) {
    updateVehicleDetails(vehicle.id, {
      make: lookup.make,
      model: lookup.model,
      year: lookup.year,
      schedule_profile: lookup.profile,
      schedule_source: lookup.source,
    });
    replaceVehicleSchedules(vehicle.id, lookup.schedule, lookup.source);
  }

  const refreshed = listVehicles().find((v) => v.id === vehicle.id) ?? vehicle;

  return NextResponse.json(
    {
      vehicle: refreshed,
      lookup,
    },
    { status: 201 },
  );
}
