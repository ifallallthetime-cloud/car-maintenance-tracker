import { NextResponse } from "next/server";
import {
  getVehicle,
  listSchedules,
  replaceVehicleSchedules,
  updateVehicleDetails,
} from "@/lib/db";
import { lookupOemSchedule } from "@/lib/oem-lookup";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const vehicleId = searchParams.get("vehicleId");
  return NextResponse.json(
    listSchedules(vehicleId ? Number(vehicleId) : undefined),
  );
}

export async function POST(request: Request) {
  const body = await request.json();
  const vehicleId = Number(body.vehicle_id);
  const vehicle = getVehicle(vehicleId);

  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  if (body.action === "refresh_lookup") {
    const lookup = await lookupOemSchedule({
      vin: vehicle.vin,
      year: vehicle.year,
      make: vehicle.make,
      model: vehicle.model,
    });

    updateVehicleDetails(vehicleId, {
      make: lookup.make ?? vehicle.make,
      model: lookup.model ?? vehicle.model,
      year: lookup.year ?? vehicle.year,
      schedule_profile: lookup.profile,
      schedule_source: lookup.source,
    });

    const schedules = replaceVehicleSchedules(
      vehicleId,
      lookup.schedule,
      lookup.source,
    );

    return NextResponse.json({ schedules, lookup });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
