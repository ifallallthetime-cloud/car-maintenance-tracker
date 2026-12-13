import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import type { ScheduleTemplateItem } from "@/lib/schedule-templates";

export type Vehicle = {
  id: number;
  name: string;
  make: string | null;
  model: string | null;
  year: number | null;
  vin: string | null;
  current_mileage: number;
  schedule_profile: string | null;
  schedule_source: string | null;
  created_at: string;
};

export type MaintenanceRecord = {
  id: number;
  vehicle_id: number;
  service_type: string;
  service_date: string;
  mileage: number;
  cost: number | null;
  notes: string | null;
  created_at: string;
};

export type ServiceSchedule = {
  id: number;
  vehicle_id: number;
  service_type: string;
  interval_miles: number | null;
  interval_months: number | null;
  enabled: number;
  source: string | null;
  notes: string | null;
  created_at: string;
};

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "car-maintenance.db");

function ensureColumn(
  db: Database.Database,
  table: string,
  column: string,
  definition: string,
) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
    name: string;
  }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function ensureDb() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  db.exec(`
    CREATE TABLE IF NOT EXISTS vehicles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      make TEXT,
      model TEXT,
      year INTEGER,
      vin TEXT,
      current_mileage INTEGER NOT NULL DEFAULT 0,
      schedule_profile TEXT,
      schedule_source TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS maintenance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      service_type TEXT NOT NULL,
      service_date TEXT NOT NULL,
      mileage INTEGER NOT NULL,
      cost REAL,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS service_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      vehicle_id INTEGER NOT NULL,
      service_type TEXT NOT NULL,
      interval_miles INTEGER,
      interval_months INTEGER,
      enabled INTEGER NOT NULL DEFAULT 1,
      source TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE
    );
  `);

  ensureColumn(db, "vehicles", "schedule_profile", "TEXT");
  ensureColumn(db, "vehicles", "schedule_source", "TEXT");

  return db;
}

declare global {
  // eslint-disable-next-line no-var
  var __carMaintenanceDb: Database.Database | undefined;
}

export function getDb() {
  if (!globalThis.__carMaintenanceDb) {
    globalThis.__carMaintenanceDb = ensureDb();
  }
  return globalThis.__carMaintenanceDb;
}

export function listVehicles(): Vehicle[] {
  return getDb()
    .prepare("SELECT * FROM vehicles ORDER BY name COLLATE NOCASE")
    .all() as Vehicle[];
}

export function getVehicle(id: number): Vehicle | undefined {
  return getDb().prepare("SELECT * FROM vehicles WHERE id = ?").get(id) as
    | Vehicle
    | undefined;
}

export function createVehicle(input: {
  name: string;
  make?: string | null;
  model?: string | null;
  year?: number | null;
  vin?: string | null;
  current_mileage?: number;
  schedule_profile?: string | null;
  schedule_source?: string | null;
}): Vehicle {
  const result = getDb()
    .prepare(
      `INSERT INTO vehicles
        (name, make, model, year, vin, current_mileage, schedule_profile, schedule_source)
       VALUES
        (@name, @make, @model, @year, @vin, @current_mileage, @schedule_profile, @schedule_source)`,
    )
    .run({
      name: input.name,
      make: input.make ?? null,
      model: input.model ?? null,
      year: input.year ?? null,
      vin: input.vin ?? null,
      current_mileage: input.current_mileage ?? 0,
      schedule_profile: input.schedule_profile ?? null,
      schedule_source: input.schedule_source ?? null,
    });

  return getVehicle(Number(result.lastInsertRowid))!;
}

export function updateVehicleDetails(
  id: number,
  input: {
    make?: string | null;
    model?: string | null;
    year?: number | null;
    schedule_profile?: string | null;
    schedule_source?: string | null;
  },
): Vehicle | undefined {
  getDb()
    .prepare(
      `UPDATE vehicles
       SET make = COALESCE(@make, make),
           model = COALESCE(@model, model),
           year = COALESCE(@year, year),
           schedule_profile = COALESCE(@schedule_profile, schedule_profile),
           schedule_source = COALESCE(@schedule_source, schedule_source)
       WHERE id = @id`,
    )
    .run({
      id,
      make: input.make ?? null,
      model: input.model ?? null,
      year: input.year ?? null,
      schedule_profile: input.schedule_profile ?? null,
      schedule_source: input.schedule_source ?? null,
    });
  return getVehicle(id);
}

export function deleteVehicle(id: number): boolean {
  const result = getDb().prepare("DELETE FROM vehicles WHERE id = ?").run(id);
  return result.changes > 0;
}

export function listMaintenance(vehicleId?: number): MaintenanceRecord[] {
  if (vehicleId) {
    return getDb()
      .prepare(
        `SELECT * FROM maintenance_records
         WHERE vehicle_id = ?
         ORDER BY service_date DESC, id DESC`,
      )
      .all(vehicleId) as MaintenanceRecord[];
  }

  return getDb()
    .prepare(
      `SELECT * FROM maintenance_records
       ORDER BY service_date DESC, id DESC`,
    )
    .all() as MaintenanceRecord[];
}

export function createMaintenance(input: {
  vehicle_id: number;
  service_type: string;
  service_date: string;
  mileage: number;
  cost?: number | null;
  notes?: string | null;
}): MaintenanceRecord {
  const db = getDb();
  const insert = db.prepare(
    `INSERT INTO maintenance_records
      (vehicle_id, service_type, service_date, mileage, cost, notes)
     VALUES
      (@vehicle_id, @service_type, @service_date, @mileage, @cost, @notes)`,
  );

  const updateMileage = db.prepare(
    `UPDATE vehicles
     SET current_mileage = MAX(current_mileage, @mileage)
     WHERE id = @vehicle_id`,
  );

  const tx = db.transaction(() => {
    const result = insert.run({
      vehicle_id: input.vehicle_id,
      service_type: input.service_type,
      service_date: input.service_date,
      mileage: input.mileage,
      cost: input.cost ?? null,
      notes: input.notes ?? null,
    });
    updateMileage.run({
      vehicle_id: input.vehicle_id,
      mileage: input.mileage,
    });
    return Number(result.lastInsertRowid);
  });

  const id = tx();
  return db
    .prepare("SELECT * FROM maintenance_records WHERE id = ?")
    .get(id) as MaintenanceRecord;
}

export function deleteMaintenance(id: number): boolean {
  const result = getDb()
    .prepare("DELETE FROM maintenance_records WHERE id = ?")
    .run(id);
  return result.changes > 0;
}

export function listSchedules(vehicleId?: number): ServiceSchedule[] {
  if (vehicleId) {
    return getDb()
      .prepare(
        `SELECT * FROM service_schedules
         WHERE vehicle_id = ?
         ORDER BY service_type COLLATE NOCASE`,
      )
      .all(vehicleId) as ServiceSchedule[];
  }

  return getDb()
    .prepare(
      `SELECT * FROM service_schedules
       ORDER BY vehicle_id, service_type COLLATE NOCASE`,
    )
    .all() as ServiceSchedule[];
}

export function replaceVehicleSchedules(
  vehicleId: number,
  items: ScheduleTemplateItem[],
  source: string,
): ServiceSchedule[] {
  const db = getDb();
  const clear = db.prepare(
    "DELETE FROM service_schedules WHERE vehicle_id = ?",
  );
  const insert = db.prepare(
    `INSERT INTO service_schedules
      (vehicle_id, service_type, interval_miles, interval_months, enabled, source, notes)
     VALUES
      (@vehicle_id, @service_type, @interval_miles, @interval_months, 1, @source, @notes)`,
  );

  const tx = db.transaction(() => {
    clear.run(vehicleId);
    for (const item of items) {
      insert.run({
        vehicle_id: vehicleId,
        service_type: item.service_type,
        interval_miles: item.interval_miles,
        interval_months: item.interval_months,
        source,
        notes: item.notes ?? null,
      });
    }
  });

  tx();
  return listSchedules(vehicleId);
}

export function updateSchedule(
  id: number,
  input: {
    interval_miles?: number | null;
    interval_months?: number | null;
    enabled?: boolean;
    notes?: string | null;
  },
): ServiceSchedule | undefined {
  const existing = getDb()
    .prepare("SELECT * FROM service_schedules WHERE id = ?")
    .get(id) as ServiceSchedule | undefined;
  if (!existing) return undefined;

  getDb()
    .prepare(
      `UPDATE service_schedules
       SET interval_miles = @interval_miles,
           interval_months = @interval_months,
           enabled = @enabled,
           notes = @notes,
           source = 'manual'
       WHERE id = @id`,
    )
    .run({
      id,
      interval_miles:
        input.interval_miles === undefined
          ? existing.interval_miles
          : input.interval_miles,
      interval_months:
        input.interval_months === undefined
          ? existing.interval_months
          : input.interval_months,
      enabled:
        input.enabled === undefined
          ? existing.enabled
          : input.enabled
            ? 1
            : 0,
      notes: input.notes === undefined ? existing.notes : input.notes,
    });

  return getDb()
    .prepare("SELECT * FROM service_schedules WHERE id = ?")
    .get(id) as ServiceSchedule;
}
