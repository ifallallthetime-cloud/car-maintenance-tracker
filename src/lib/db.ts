import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

export type Vehicle = {
  id: number;
  name: string;
  make: string | null;
  model: string | null;
  year: number | null;
  vin: string | null;
  current_mileage: number;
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

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "car-maintenance.db");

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
  `);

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
}): Vehicle {
  const result = getDb()
    .prepare(
      `INSERT INTO vehicles (name, make, model, year, vin, current_mileage)
       VALUES (@name, @make, @model, @year, @vin, @current_mileage)`,
    )
    .run({
      name: input.name,
      make: input.make ?? null,
      model: input.model ?? null,
      year: input.year ?? null,
      vin: input.vin ?? null,
      current_mileage: input.current_mileage ?? 0,
    });

  return getVehicle(Number(result.lastInsertRowid))!;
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
