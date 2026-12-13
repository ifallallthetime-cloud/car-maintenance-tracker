import { NextResponse } from "next/server";
import {
  listMaintenance,
  listSchedules,
  listVehicles,
  replaceVehicleSchedules,
  updateVehicleDetails,
} from "@/lib/db";
import { lookupOemSchedule } from "@/lib/oem-lookup";
import { computeReminders } from "@/lib/reminders";

export async function GET() {
  const vehicles = listVehicles();

  // Backfill schedules for vehicles created before scheduler existed.
  for (const vehicle of vehicles) {
    const existing = listSchedules(vehicle.id);
    if (existing.length) continue;
    const lookup = await lookupOemSchedule({
      vin: vehicle.vin,
      year: vehicle.year,
      make: vehicle.make,
      model: vehicle.model,
    });
    updateVehicleDetails(vehicle.id, {
      schedule_profile: lookup.profile,
      schedule_source: lookup.source,
    });
    replaceVehicleSchedules(vehicle.id, lookup.schedule, lookup.source);
  }

  const reminders = computeReminders(
    listVehicles(),
    listSchedules(),
    listMaintenance(),
  );

  return NextResponse.json(reminders);
}
