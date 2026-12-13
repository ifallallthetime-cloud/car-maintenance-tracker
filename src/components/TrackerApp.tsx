"use client";

import { FormEvent, useMemo, useState } from "react";
import type { MaintenanceRecord, ServiceSchedule, Vehicle } from "@/lib/db";
import type { Reminder } from "@/lib/reminders";
import { SERVICE_TYPES } from "@/lib/schedule-templates";
import { ThemeToggle } from "@/components/ThemeToggle";

type Props = {
  initialVehicles: Vehicle[];
  initialRecords: MaintenanceRecord[];
  initialSchedules: ServiceSchedule[];
  initialReminders: Reminder[];
};

type LookupInfo = {
  source: string;
  profile: string;
  notes: string[];
  recalls: Array<{ campaignNumber: string; component: string; summary: string }>;
};

export function TrackerApp({
  initialVehicles,
  initialRecords,
  initialSchedules,
  initialReminders,
}: Props) {
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [records, setRecords] = useState(initialRecords);
  const [schedules, setSchedules] = useState(initialSchedules);
  const [reminders, setReminders] = useState(initialReminders);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | "all">(
    "all",
  );
  const [scheduleVehicleId, setScheduleVehicleId] = useState<number | "all">(
    "all",
  );
  const [reminderVehicleId, setReminderVehicleId] = useState<number | "all">(
    "all",
  );
  const [error, setError] = useState<string | null>(null);
  const [lookupInfo, setLookupInfo] = useState<LookupInfo | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredRecords = useMemo(() => {
    if (selectedVehicleId === "all") return records;
    return records.filter((r) => r.vehicle_id === selectedVehicleId);
  }, [records, selectedVehicleId]);

  const filteredSchedules = useMemo(() => {
    if (scheduleVehicleId === "all") return schedules;
    return schedules.filter((s) => s.vehicle_id === scheduleVehicleId);
  }, [schedules, scheduleVehicleId]);

  const dueReminders = useMemo(
    () =>
      reminders.filter(
        (r) => r.status === "overdue" || r.status === "due_soon",
      ),
    [reminders],
  );

  const attentionReminders = useMemo(() => {
    if (reminderVehicleId === "all") return dueReminders;
    return dueReminders.filter((r) => r.vehicle_id === reminderVehicleId);
  }, [dueReminders, reminderVehicleId]);

  const vehicleAttention = useMemo(() => {
    const map = new Map<number, "overdue" | "due_soon">();
    for (const reminder of dueReminders) {
      const current = map.get(reminder.vehicle_id);
      if (reminder.status === "overdue" || current === "overdue") {
        map.set(reminder.vehicle_id, "overdue");
      } else {
        map.set(reminder.vehicle_id, "due_soon");
      }
    }
    return map;
  }, [dueReminders]);

  const vehicleName = (id: number) =>
    vehicles.find((v) => v.id === id)?.name ?? `Vehicle #${id}`;

  async function refresh() {
    const [nextVehicles, nextRecords, nextSchedules, nextReminders] =
      await Promise.all([
        fetch("/api/vehicles").then((r) => r.json()),
        fetch("/api/maintenance").then((r) => r.json()),
        fetch("/api/schedules").then((r) => r.json()),
        fetch("/api/reminders").then((r) => r.json()),
      ]);
    setVehicles(nextVehicles);
    setRecords(nextRecords);
    setSchedules(nextSchedules);
    setReminders(nextReminders);
  }

  async function onAddVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLookupInfo(null);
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
          lookup_oem: true,
        }),
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || "Could not add vehicle");
      }

      const body = await res.json();
      if (body.lookup) {
        setLookupInfo({
          source: body.lookup.source,
          profile: body.lookup.profile,
          notes: body.lookup.notes ?? [],
          recalls: body.lookup.recalls ?? [],
        });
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
      if (scheduleVehicleId === id) setScheduleVehicleId("all");
      if (reminderVehicleId === id) setReminderVehicleId("all");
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

  async function refreshLookup(vehicleId: number) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_id: vehicleId,
          action: "refresh_lookup",
        }),
      });
      if (!res.ok) throw new Error("Could not refresh manufacturer schedule");
      const body = await res.json();
      if (body.lookup) {
        setLookupInfo({
          source: body.lookup.source,
          profile: body.lookup.profile,
          notes: body.lookup.notes ?? [],
          recalls: body.lookup.recalls ?? [],
        });
      }
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not refresh manufacturer schedule",
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleSchedule(schedule: ServiceSchedule) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/schedules/${schedule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !schedule.enabled }),
      });
      if (!res.ok) throw new Error("Could not update schedule");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update schedule");
    } finally {
      setBusy(false);
    }
  }

  async function saveScheduleIntervals(
    schedule: ServiceSchedule,
    miles: string,
    months: string,
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/schedules/${schedule.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          interval_miles: miles,
          interval_months: months,
        }),
      });
      if (!res.ok) throw new Error("Could not update intervals");
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update intervals",
      );
    } finally {
      setBusy(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-4 py-10 sm:px-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="text-sm font-medium tracking-[0.18em] text-teal-800 uppercase dark:text-teal-300">
            Garage log
          </p>
          <ThemeToggle />
        </div>
        <h1 className="font-display text-4xl tracking-tight text-stone-900 sm:text-5xl dark:text-stone-50">
          Car Maintenance Tracker
        </h1>
        <p className="max-w-2xl text-base text-stone-600 dark:text-stone-300">
          Local SQLite history plus a scheduler that reminds you when service is
          due — tuned for classics, with an internet lookup when you add a car.
        </p>
      </header>

      {error ? (
        <p className="border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-200">
          {error}
        </p>
      ) : null}

      {lookupInfo ? (
        <div className="space-y-2 border border-teal-200 bg-teal-50/80 px-4 py-3 text-sm text-teal-950 dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-50">
          <p className="font-medium">
            Schedule loaded ({lookupInfo.profile} · {lookupInfo.source})
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {lookupInfo.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          {lookupInfo.recalls.length > 0 ? (
            <div className="pt-2">
              <p className="font-medium">NHTSA recalls found</p>
              <ul className="mt-1 space-y-2">
                {lookupInfo.recalls.map((recall) => (
                  <li key={`${recall.campaignNumber}-${recall.component}`}>
                    <span className="font-medium">{recall.component}</span>
                    {recall.campaignNumber ? ` (${recall.campaignNumber})` : ""}
                    {recall.summary ? ` — ${recall.summary}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl text-stone-900 dark:text-stone-50">Vehicles</h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {vehicles.length} saved locally
            {vehicleAttention.size > 0
              ? " · highlighted cars need attention"
              : ""}
          </p>
        </div>
        {vehicles.length === 0 ? (
          <p className="border border-dashed border-stone-300 dark:border-slate-600 bg-white/50 dark:bg-slate-900/50 px-4 py-8 text-center text-stone-500 dark:text-stone-400">
            No vehicles yet. Add one to start logging service.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {vehicles.map((vehicle) => {
              const attention = vehicleAttention.get(vehicle.id);
              const borderClass =
                attention === "overdue"
                  ? "border-2 border-red-500 bg-red-50/40 dark:border-red-400 dark:bg-red-950/40"
                  : attention === "due_soon"
                    ? "border-2 border-amber-500 bg-amber-50/40 dark:border-amber-400 dark:bg-amber-950/30"
                    : "border border-stone-200 dark:border-slate-700 bg-white";

              return (
                <li
                  key={vehicle.id}
                  className={`flex items-start justify-between gap-3 p-4 ${borderClass}`}
                >
                  <div>
                    <p className="font-medium text-stone-900 dark:text-stone-50">{vehicle.name}</p>
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      {[vehicle.year, vehicle.make, vehicle.model]
                        .filter(Boolean)
                        .join(" ") || "No year/make/model"}
                    </p>
                    <p className="mt-2 text-sm text-teal-900 dark:text-teal-200">
                      {vehicle.current_mileage.toLocaleString()} mi
                      {vehicle.schedule_profile
                        ? ` · ${vehicle.schedule_profile} schedule`
                        : ""}
                    </p>
                    {attention ? (
                      <p
                        className={`mt-2 text-xs font-semibold tracking-wide uppercase ${
                          attention === "overdue"
                            ? "text-red-700 dark:text-red-300"
                            : "text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {attention === "overdue"
                          ? "Maintenance overdue"
                          : "Maintenance due soon"}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => removeVehicle(vehicle.id)}
                    className="text-sm text-stone-400 dark:text-stone-500 hover:text-red-700 dark:text-red-300"
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-stone-900 dark:text-stone-50">
              Maintenance reminders
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Due when either the mile or month interval hits first
              (Carfax-style).
            </p>
          </div>
          <label className="text-sm text-stone-600 dark:text-stone-300">
            Filter{" "}
            <select
              value={reminderVehicleId}
              onChange={(e) =>
                setReminderVehicleId(
                  e.target.value === "all" ? "all" : Number(e.target.value),
                )
              }
              className="ml-2 rounded-md border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1"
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
        {attentionReminders.length === 0 ? (
          <p className="border border-dashed border-stone-300 dark:border-slate-600 bg-white/50 dark:bg-slate-900/50 px-4 py-8 text-center text-stone-500 dark:text-stone-400">
            Nothing overdue or due soon. Log services to keep reminders accurate.
          </p>
        ) : (
          <ul className="grid gap-3">
            {attentionReminders.map((reminder) => (
              <li
                key={`${reminder.schedule_id}-${reminder.service_type}`}
                className={`border px-4 py-3 ${
                  reminder.status === "overdue"
                    ? "border-red-300 dark:border-red-700 bg-red-50/90 dark:bg-red-950/50"
                    : "border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/40"
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium text-stone-900 dark:text-stone-50">
                    {reminder.vehicle_name} · {reminder.service_type}
                  </p>
                  <span className="text-xs font-semibold tracking-wide uppercase">
                    {reminder.status === "overdue" ? "Overdue" : "Due soon"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{reminder.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-8">
        <form
          onSubmit={onAddMaintenance}
          className="space-y-4 border border-slate-300/80 dark:border-slate-600 bg-white/70 dark:bg-slate-900/70 p-5"
        >
          <div>
            <h2 className="font-display text-xl text-stone-900 dark:text-stone-50">Log service</h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Resets the matching reminder clock for that service type.
            </p>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-stone-700 dark:text-stone-200">Vehicle</span>
            <select
              name="vehicle_id"
              required
              disabled={vehicles.length === 0}
              className="w-full rounded-md border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 outline-none focus:border-teal-700 dark:focus:border-teal-400"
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
              <span className="font-medium text-stone-700 dark:text-stone-200">Service</span>
              <select
                name="service_type"
                required
                className="w-full rounded-md border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 outline-none focus:border-teal-700 dark:focus:border-teal-400"
              >
                {SERVICE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">Date</span>
              <input
                name="service_date"
                type="date"
                required
                defaultValue={today}
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">Mileage</span>
              <input
                name="mileage"
                type="number"
                min={0}
                required
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">Cost</span>
              <input
                name="cost"
                type="number"
                min={0}
                step="0.01"
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-stone-700 dark:text-stone-200">Notes</span>
            <textarea
              name="notes"
              rows={3}
              className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
            />
          </label>
          <button
            type="submit"
            disabled={busy || vehicles.length === 0}
            className="rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-800 dark:hover:bg-stone-700 disabled:opacity-60"
          >
            Log service
          </button>
        </form>

        <form
          onSubmit={onAddVehicle}
          className="space-y-4 border border-slate-300/80 dark:border-slate-600 bg-white/70 dark:bg-slate-900/70 p-5"
        >
          <div>
            <h2 className="font-display text-xl text-stone-900 dark:text-stone-50">Add vehicle</h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              VIN triggers NHTSA decode + schedule lookup. Year ≤ 1995 uses the
              classic profile.
            </p>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-stone-700 dark:text-stone-200">Name</span>
            <input
              name="name"
              required
              placeholder="Weekend roadster"
              className="w-full rounded-md border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 outline-none focus:border-teal-700 dark:focus:border-teal-400"
            />
          </label>
          <div className="grid grid-cols-3 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">Year</span>
              <input
                name="year"
                type="number"
                min={1900}
                max={2100}
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">Make</span>
              <input
                name="make"
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">Model</span>
              <input
                name="model"
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">VIN</span>
              <input
                name="vin"
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium text-stone-700 dark:text-stone-200">Mileage</span>
              <input
                name="current_mileage"
                type="number"
                min={0}
                defaultValue={0}
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 outline-none focus:border-teal-700 dark:border-slate-600 dark:bg-slate-950 dark:text-stone-100 dark:focus:border-teal-400"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-teal-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-900 disabled:opacity-60"
          >
            Save & look up schedule
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-stone-900 dark:text-stone-50">
              Service schedules
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Edit intervals anytime. Whichever limit comes first wins.
            </p>
          </div>
          <label className="text-sm text-stone-600 dark:text-stone-300">
            Vehicle{" "}
            <select
              value={scheduleVehicleId}
              onChange={(e) =>
                setScheduleVehicleId(
                  e.target.value === "all" ? "all" : Number(e.target.value),
                )
              }
              className="ml-2 rounded-md border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1"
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

        {vehicles.length > 0 && scheduleVehicleId !== "all" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => refreshLookup(scheduleVehicleId)}
            className="rounded-md border border-teal-800 dark:border-teal-400 px-3 py-1.5 text-sm text-teal-900 dark:text-teal-200 hover:bg-teal-50 dark:bg-teal-950/30 disabled:opacity-60"
          >
            Re-run manufacturer lookup for {vehicleName(scheduleVehicleId)}
          </button>
        ) : null}

        {filteredSchedules.length === 0 ? (
          <p className="border border-dashed border-stone-300 dark:border-slate-600 bg-white/50 dark:bg-slate-900/50 px-4 py-8 text-center text-stone-500 dark:text-stone-400">
            No schedules yet. Add a vehicle to generate one.
          </p>
        ) : (
          <div className="overflow-x-auto border border-stone-200 dark:border-slate-700 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-stone-500 dark:text-stone-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Vehicle</th>
                  <th className="px-4 py-3 font-medium">Service</th>
                  <th className="px-4 py-3 font-medium">Miles</th>
                  <th className="px-4 py-3 font-medium">Months</th>
                  <th className="px-4 py-3 font-medium">On</th>
                  <th className="px-4 py-3 font-medium" />
                </tr>
              </thead>
              <tbody>
                {filteredSchedules.map((schedule) => (
                  <ScheduleRow
                    key={`${schedule.id}-${schedule.interval_miles}-${schedule.interval_months}-${schedule.enabled}`}
                    schedule={schedule}
                    vehicleLabel={vehicleName(schedule.vehicle_id)}
                    busy={busy}
                    onToggle={() => toggleSchedule(schedule)}
                    onSave={(miles, months) =>
                      saveScheduleIntervals(schedule, miles, months)
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-stone-900 dark:text-stone-50">
              Service history
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              Newest first from the local database
            </p>
          </div>
          <label className="text-sm text-stone-600 dark:text-stone-300">
            Filter{" "}
            <select
              value={selectedVehicleId}
              onChange={(e) =>
                setSelectedVehicleId(
                  e.target.value === "all" ? "all" : Number(e.target.value),
                )
              }
              className="ml-2 rounded-md border border-stone-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1"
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
          <p className="border border-dashed border-stone-300 dark:border-slate-600 bg-white/50 dark:bg-slate-900/50 px-4 py-8 text-center text-stone-500 dark:text-stone-400">
            No service records yet.
          </p>
        ) : (
          <div className="overflow-x-auto border border-stone-200 dark:border-slate-700 bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800 text-stone-500 dark:text-stone-400">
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
                    className="border-b border-stone-100 dark:border-slate-800 last:border-0"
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
                    <td className="max-w-xs truncate px-4 py-3 text-stone-500 dark:text-stone-400">
                      {record.notes || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => removeRecord(record.id)}
                        className="text-stone-400 dark:text-stone-500 hover:text-red-700 dark:text-red-300"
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

function ScheduleRow({
  schedule,
  vehicleLabel,
  busy,
  onToggle,
  onSave,
}: {
  schedule: ServiceSchedule;
  vehicleLabel: string;
  busy: boolean;
  onToggle: () => void;
  onSave: (miles: string, months: string) => void;
}) {
  const [miles, setMiles] = useState(
    schedule.interval_miles == null ? "" : String(schedule.interval_miles),
  );
  const [months, setMonths] = useState(
    schedule.interval_months == null ? "" : String(schedule.interval_months),
  );

  return (
    <tr className="border-b border-stone-100 dark:border-slate-800 last:border-0">
      <td className="px-4 py-3">{vehicleLabel}</td>
      <td className="px-4 py-3">
        <div>{schedule.service_type}</div>
        {schedule.notes ? (
          <div className="max-w-xs text-xs text-stone-500 dark:text-stone-400">{schedule.notes}</div>
        ) : null}
      </td>
      <td className="px-4 py-3">
        <input
          value={miles}
          onChange={(e) => setMiles(e.target.value)}
          className="w-24 rounded-md border border-stone-300 dark:border-slate-600 px-2 py-1"
          placeholder="—"
        />
      </td>
      <td className="px-4 py-3">
        <input
          value={months}
          onChange={(e) => setMonths(e.target.value)}
          className="w-20 rounded-md border border-stone-300 dark:border-slate-600 px-2 py-1"
          placeholder="—"
        />
      </td>
      <td className="px-4 py-3">
        <button
          type="button"
          disabled={busy}
          onClick={onToggle}
          className="text-teal-800 dark:text-teal-300 hover:underline"
        >
          {schedule.enabled ? "Yes" : "No"}
        </button>
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(miles, months)}
          className="text-stone-700 dark:text-stone-200 hover:text-stone-900 dark:text-stone-50"
        >
          Save
        </button>
      </td>
    </tr>
  );
}
