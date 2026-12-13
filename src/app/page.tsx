import { Suspense } from "react";
import { connection } from "next/server";
import { TrackerApp } from "@/components/TrackerApp";
import {
  listMaintenance,
  listSchedules,
  listVehicles,
  replaceVehicleSchedules,
  updateVehicleDetails,
} from "@/lib/db";
import { lookupOemSchedule } from "@/lib/oem-lookup";
import { computeReminders } from "@/lib/reminders";

async function TrackerLoader() {
  await connection();

  const vehicles = listVehicles();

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

  const nextVehicles = listVehicles();
  const records = listMaintenance();
  const schedules = listSchedules();
  const reminders = computeReminders(nextVehicles, schedules, records);

  return (
    <TrackerApp
      initialVehicles={nextVehicles}
      initialRecords={records}
      initialSchedules={schedules}
      initialReminders={reminders}
    />
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-10 text-slate-600">
          Loading garage log…
        </div>
      }
    >
      <TrackerLoader />
    </Suspense>
  );
}
