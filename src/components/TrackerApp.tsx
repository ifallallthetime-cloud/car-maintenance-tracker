"use client";

import { FormEvent, useMemo, useState } from "react";
import type { MaintenanceRecord, Vehicle } from "@/lib/db";

type Props = {
  initialVehicles: Vehicle[];
  initialRecords: MaintenanceRecord[];
};

const SERVICE_TYPES = [
  "Oil change",
  "Tire rotation",
  "Brake service",
  "Battery",
  "Inspection",
  "Other",
];

export function TrackerApp({ initialVehicles, initialRecords }: Props) {
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [records, setRecords] = useState(initialRecords);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | "all">(
    "all",
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredRecords = useMemo(() => {
    if (selectedVehicleId === "all") return records;
    return records.filter((r) => r.vehicle_id === selectedVehicleId);
  }, [records, selectedVehicleId]);

  const vehicleName = (id: number) =>
    vehicles.find((v) => v.id === id)?.name ?? `Vehicle #${id}`;

  async function refresh() {
    const [nextVehicles, nextRecords] = await Promise.all([
      fetch("/api/vehicles").then((r) => r.json()),
      fetch("/api/maintenance").then((r) => r.json()),
    ]);
    setVehicles(nextVehicles);
    setRecords(nextRecords);
  }

  async function onAddVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          make: data.get("make"),
          model: data.get("model"),
          year: data.get("year"),
          vin: data.get("vin"),
          current_mileage: data.get("current_mileage"),
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Could not add vehicle");
      }

      form.reset();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add vehicle");
    } finally {
      setBusy(false);
    }
  }

  async function onAddMaintenance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const form = event.currentTarget;
    const data = new FormData(form);

    try {
      const res = await fetch("/api/maintenance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_id: data.get("vehicle_id"),
          service_type: data.get("service_type"),
          service_date: data.get("service_date"),
          mileage: data.get("mileage"),
          cost: data.get("cost"),
          notes: data.get("notes"),
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Could not log service");
      }

      form.reset();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log service");
    } finally {
      setBusy(false);
    }
  }

  async function removeVehicle(id: number) {
    if (!confirm("Delete this vehicle and all of its service history?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/vehicles/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete vehicle");
      if (selectedVehicleId === id) setSelectedVehicleId("all");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete vehicle");
    } finally {
      setBusy(false);
    }
  }

  async function removeRecord(id: number) {
    if (!confirm("Delete this service record?")) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/maintenance/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete record");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete record");
    } finally {
      setBusy(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <p className="text-sm font-medium tracking-[0.18em] text-teal-800 uppercase">
          Garage log
        </p>
        <h1 className="font-display text-4xl tracking-tight text-stone-900 sm:text-5xl">
          Car Maintenance Tracker
        </h1>
        <p className="max-w-2xl text-base text-stone-600">
          Keep vehicles and service history in a local SQLite database on your
          machine.
        </p>
      </header>

      {error ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <section className="grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={onAddVehicle}
          className="space-y-4 border border-slate-300/80 bg-white/70 p-5"
        >
          <div>
            <h2 className="font-display text-xl text-stone-900">Add vehicle</h2>
            <p className="text-sm text-stone-500">
              Nickname plus optional year/make/model.
            </p>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-stone-700">Name</span>
            <input
              name="name"
              required
              placeholder="Daily driver"
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700"
            />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Year</span>
              <input
                name="year"
                type="number"
                min={1900}
                max={2100}
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Make</span>
              <input
                name="make"
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Model</span>
              <input
                name="model"
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">VIN</span>
              <input
                name="vin"
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Mileage</span>
              <input
                name="current_mileage"
                type="number"
                min={0}
                defaultValue={0}
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-teal-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-900 disabled:opacity-60"
          >
            Save vehicle
          </button>
        </form>

        <form
          onSubmit={onAddMaintenance}
          className="space-y-4 border border-slate-300/80 bg-white/70 p-5"
        >
          <div>
            <h2 className="font-display text-xl text-stone-900">Log service</h2>
            <p className="text-sm text-stone-500">
              Records update vehicle mileage when higher.
            </p>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-stone-700">Vehicle</span>
            <select
              name="vehicle_id"
              required
              disabled={vehicles.length === 0}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700"
            >
              {vehicles.length === 0 ? (
                <option value="">Add a vehicle first</option>
              ) : (
                vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.name}
                  </option>
                ))
              )}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Service</span>
              <select
                name="service_type"
                required
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700"
              >
                {SERVICE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Date</span>
              <input
                name="service_date"
                type="date"
                required
                defaultValue={today}
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Mileage</span>
              <input
                name="mileage"
                type="number"
                min={0}
                required
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700">Cost</span>
              <input
                name="cost"
                type="number"
                min={0}
                step="0.01"
                className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
              />
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-stone-700">Notes</span>
            <textarea
              name="notes"
              rows={3}
              className="w-full rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-teal-700"
            />
          </label>
          <button
            type="submit"
            disabled={busy || vehicles.length === 0}
            className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-800 disabled:opacity-60"
          >
            Log service
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-stone-900">Vehicles</h2>
            <p className="text-sm text-stone-500">
              {vehicles.length} saved locally
            </p>
          </div>
        </div>
        {vehicles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 bg-white/50 px-4 py-8 text-center text-stone-500">
            No vehicles yet. Add one to start logging service.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {vehicles.map((vehicle) => (
              <li
                key={vehicle.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4"
              >
                <div>
                  <p className="font-medium text-stone-900">{vehicle.name}</p>
                  <p className="text-sm text-stone-500">
                    {[vehicle.year, vehicle.make, vehicle.model]
                      .filter(Boolean)
                      .join(" ") || "No year/make/model"}
                  </p>
                  <p className="mt-2 text-sm text-teal-900">
                    {vehicle.current_mileage.toLocaleString()} mi
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeVehicle(vehicle.id)}
                  className="text-sm text-stone-400 hover:text-red-700"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-stone-900">
              Service history
            </h2>
            <p className="text-sm text-stone-500">
              Newest first from the local database
            </p>
          </div>
          <label className="text-sm text-stone-600">
            Filter{" "}
            <select
              value={selectedVehicleId}
              onChange={(e) =>
                setSelectedVehicleId(
                  e.target.value === "all" ? "all" : Number(e.target.value),
                )
              }
              className="ml-2 rounded-md border border-stone-300 bg-white px-2 py-1"
            >
              <option value="all">All vehicles</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {filteredRecords.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 bg-white/50 px-4 py-8 text-center text-stone-500">
            No service records yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Vehicle</th>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Mileage</th>
                  <th className="px-4 py-3 font-medium">Cost</th>
                  <th className="px-4 py-3 font-medium">Notes</th>
                  <th className="px-4 py-3 font-medium" />
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="border-b border-stone-100 last:border-0"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      {record.service_date}
                    </td>
                    <td className="px-4 py-3">{vehicleName(record.vehicle_id)}</td>
                    <td className="px-4 py-3">{record.service_type}</td>
                    <td className="px-4 py-3">
                      {record.mileage.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      {record.cost == null
                        ? "—"
                        : `$${record.cost.toFixed(2)}`}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-stone-500">
                      {record.notes || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => removeRecord(record.id)}
                        className="text-stone-400 hover:text-red-700"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
