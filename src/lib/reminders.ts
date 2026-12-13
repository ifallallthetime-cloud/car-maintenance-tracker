import type { MaintenanceRecord, ServiceSchedule, Vehicle } from "@/lib/db";

export type ReminderStatus = "overdue" | "due_soon" | "ok" | "unknown";

export type Reminder = {
  vehicle_id: number;
  vehicle_name: string;
  schedule_id: number;
  service_type: string;
  status: ReminderStatus;
  due_mileage: number | null;
  due_date: string | null;
  miles_remaining: number | null;
  days_remaining: number | null;
  last_service_date: string | null;
  last_service_mileage: number | null;
  interval_miles: number | null;
  interval_months: number | null;
  reason: string;
};

const DUE_SOON_MILES = 500;
const DUE_SOON_DAYS = 30;

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

function daysBetween(a: Date, b: Date) {
  const ms = b.getTime() - a.getTime();
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function computeReminders(
  vehicles: Vehicle[],
  schedules: ServiceSchedule[],
  records: MaintenanceRecord[],
  now = new Date(),
): Reminder[] {
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const reminders: Reminder[] = [];

  for (const schedule of schedules) {
    if (!schedule.enabled) continue;
    const vehicle = vehicleMap.get(schedule.vehicle_id);
    if (!vehicle) continue;

    const history = records
      .filter(
        (r) =>
          r.vehicle_id === schedule.vehicle_id &&
          r.service_type.toLowerCase() === schedule.service_type.toLowerCase(),
      )
      .sort((a, b) => {
        if (a.service_date === b.service_date) return b.id - a.id;
        return a.service_date < b.service_date ? 1 : -1;
      });

    const last = history[0] ?? null;
    const dueMileage =
      last && schedule.interval_miles != null
        ? last.mileage + schedule.interval_miles
        : schedule.interval_miles != null
          ? schedule.interval_miles
          : null;

    const dueDate =
      last && schedule.interval_months != null
        ? toIsoDate(addMonths(new Date(last.service_date), schedule.interval_months))
        : schedule.interval_months != null && !last
          ? toIsoDate(addMonths(now, 0)) // due until first logged service
          : null;

    const milesRemaining =
      dueMileage != null ? dueMileage - vehicle.current_mileage : null;
    const daysRemaining =
      dueDate != null ? daysBetween(now, new Date(dueDate)) : null;

    let status: ReminderStatus = "unknown";
    const reasons: string[] = [];

    if (!last) {
      status = "due_soon";
      reasons.push("No prior service logged — schedule a baseline service.");
    } else {
      const mileageOverdue = milesRemaining != null && milesRemaining <= 0;
      const dateOverdue = daysRemaining != null && daysRemaining <= 0;
      const mileageSoon =
        milesRemaining != null &&
        milesRemaining > 0 &&
        milesRemaining <= DUE_SOON_MILES;
      const dateSoon =
        daysRemaining != null &&
        daysRemaining > 0 &&
        daysRemaining <= DUE_SOON_DAYS;

      if (mileageOverdue || dateOverdue) {
        status = "overdue";
      } else if (mileageSoon || dateSoon) {
        status = "due_soon";
      } else if (milesRemaining != null || daysRemaining != null) {
        status = "ok";
      }

      if (milesRemaining != null) {
        reasons.push(
          mileageOverdue
            ? `${Math.abs(milesRemaining).toLocaleString()} miles overdue`
            : `${milesRemaining.toLocaleString()} miles remaining`,
        );
      }
      if (daysRemaining != null) {
        reasons.push(
          dateOverdue
            ? `${Math.abs(daysRemaining)} days overdue`
            : `${daysRemaining} days remaining`,
        );
      }
    }

    reminders.push({
      vehicle_id: vehicle.id,
      vehicle_name: vehicle.name,
      schedule_id: schedule.id,
      service_type: schedule.service_type,
      status,
      due_mileage: dueMileage,
      due_date: dueDate,
      miles_remaining: milesRemaining,
      days_remaining: daysRemaining,
      last_service_date: last?.service_date ?? null,
      last_service_mileage: last?.mileage ?? null,
      interval_miles: schedule.interval_miles,
      interval_months: schedule.interval_months,
      reason: reasons.join(" · ") || "Interval not set",
    });
  }

  const rank: Record<ReminderStatus, number> = {
    overdue: 0,
    due_soon: 1,
    unknown: 2,
    ok: 3,
  };

  return reminders.sort((a, b) => {
    const byStatus = rank[a.status] - rank[b.status];
    if (byStatus !== 0) return byStatus;
    const aMiles = a.miles_remaining ?? Number.POSITIVE_INFINITY;
    const bMiles = b.miles_remaining ?? Number.POSITIVE_INFINITY;
    return aMiles - bMiles;
  });
}
