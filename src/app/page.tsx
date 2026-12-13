import { Suspense } from "react";
import { connection } from "next/server";
import { TrackerApp } from "@/components/TrackerApp";
import { listMaintenance, listVehicles } from "@/lib/db";

async function TrackerLoader() {
  await connection();

  const vehicles = listVehicles();
  const records = listMaintenance();

  return (
    <TrackerApp initialVehicles={vehicles} initialRecords={records} />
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
