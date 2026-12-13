import {
  buildScheduleTemplate,
  resolveScheduleProfile,
  type ScheduleProfile,
  type ScheduleTemplateItem,
} from "@/lib/schedule-templates";

export type OemLookupResult = {
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  fuelType: string | null;
  profile: ScheduleProfile;
  schedule: ScheduleTemplateItem[];
  source: string;
  notes: string[];
  recalls: Array<{ campaignNumber: string; component: string; summary: string }>;
};

type NhtsaDecodeResult = Record<string, string>;

async function decodeVin(vin: string): Promise<NhtsaDecodeResult | null> {
  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`;
  const res = await fetch(url, { next: { revalidate: 0 } });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    Results?: NhtsaDecodeResult[];
  };
  const row = data.Results?.[0];
  if (!row) return null;
  if (row.ErrorCode && row.ErrorCode !== "0" && !row.Make) return null;
  return row;
}

async function fetchRecalls(make: string, model: string, year: number) {
  const url = new URL("https://api.nhtsa.gov/recalls/recallsByVehicle");
  url.searchParams.set("make", make);
  url.searchParams.set("model", model);
  url.searchParams.set("modelYear", String(year));

  try {
    const res = await fetch(url.toString(), { next: { revalidate: 0 } });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        NHTSACampaignNumber?: string;
        Component?: string;
        Summary?: string;
      }>;
    };
    return (data.results ?? []).slice(0, 8).map((r) => ({
      campaignNumber: r.NHTSACampaignNumber ?? "",
      component: r.Component ?? "",
      summary: (r.Summary ?? "").slice(0, 280),
    }));
  } catch {
    return [];
  }
}

/**
 * Optional paid OEM schedule provider.
 * Set VEHICLE_DATABASES_API_KEY to enable VIN-based factory schedules.
 */
async function fetchVehicleDatabasesSchedule(vin: string): Promise<{
  items: ScheduleTemplateItem[];
  notes: string[];
} | null> {
  const key = process.env.VEHICLE_DATABASES_API_KEY;
  if (!key) return null;

  try {
    const res = await fetch(
      `https://api.vehicledatabases.com/vehicle-maintenance/v4/${encodeURIComponent(vin)}`,
      {
        headers: { "x-authkey": key },
        next: { revalidate: 0 },
      },
    );
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      status?: string;
      data?: {
        maintenance?: Array<{
          mileage?: { miles?: number };
          service_items?: string[];
        }>;
      };
    };

    if (payload.status !== "success" || !payload.data?.maintenance?.length) {
      return null;
    }

    const recurring = new Map<string, number[]>();
    for (const bucket of payload.data.maintenance) {
      const miles = bucket.mileage?.miles;
      if (!miles) continue;
      for (const raw of bucket.service_items ?? []) {
        const name = normalizeServiceName(raw);
        if (!name) continue;
        const list = recurring.get(name) ?? [];
        list.push(miles);
        recurring.set(name, list);
      }
    }

    const items: ScheduleTemplateItem[] = [];
    for (const [service_type, milesList] of recurring) {
      const interval = inferIntervalMiles(milesList);
      if (!interval) continue;
      items.push({
        service_type,
        interval_miles: interval,
        interval_months: null,
        notes: "Derived from manufacturer mileage schedule (Vehicle Databases).",
      });
    }

    if (!items.length) return null;

    return {
      items,
      notes: [
        "Loaded factory mileage schedule via Vehicle Databases API and converted repeating items into intervals.",
      ],
    };
  } catch {
    return null;
  }
}

function normalizeServiceName(raw: string): string | null {
  const text = raw.trim().toLowerCase();
  if (!text) return null;
  if (text.includes("oil") && text.includes("filter")) return "Oil change";
  if (text.includes("engine oil") || text === "replace engine oil") return "Oil change";
  if (text.includes("tire") && text.includes("rotat")) return "Tire rotation";
  if (text.includes("cabin air")) return "Cabin air filter";
  if (text.includes("air cleaner") || text.includes("engine air")) {
    return "Engine air filter";
  }
  if (text.includes("brake fluid")) return "Brake fluid flush";
  if (text.includes("coolant") || text.includes("antifreeze")) return "Coolant flush";
  if (text.includes("spark plug")) return "Spark plugs";
  if (text.includes("trans") && text.includes("fluid")) return "Transmission fluid";
  return raw
    .replace(/^replace\s+/i, "")
    .replace(/^inspect\s+/i, "Inspect ")
    .trim()
    .slice(0, 80);
}

function inferIntervalMiles(milesList: number[]): number | null {
  const sorted = [...new Set(milesList)].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    gaps.push(sorted[i] - sorted[i - 1]);
  }
  if (!gaps.length) return null;
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)] || null;
}

export async function lookupOemSchedule(input: {
  vin?: string | null;
  year?: number | null;
  make?: string | null;
  model?: string | null;
}): Promise<OemLookupResult> {
  const notes: string[] = [];
  let year = input.year ?? null;
  let make = input.make?.trim() || null;
  let model = input.model?.trim() || null;
  let trim: string | null = null;
  let fuelType: string | null = null;
  let source = "builtin-oem-style";
  let schedule: ScheduleTemplateItem[] = [];
  let recalls: OemLookupResult["recalls"] = [];

  const vin = input.vin?.trim().toUpperCase() || null;

  if (vin && vin.length >= 11) {
    try {
      const decoded = await decodeVin(vin);
      if (decoded) {
        year = year || (decoded.ModelYear ? Number(decoded.ModelYear) : null);
        make = make || decoded.Make || null;
        model = model || decoded.Model || null;
        trim = decoded.Trim || null;
        fuelType = decoded.FuelTypePrimary || null;
        notes.push("Decoded vehicle identity from NHTSA vPIC.");
        source = "nhtsa-vpic+builtin";
      } else {
        notes.push("NHTSA VIN decode returned no usable vehicle data.");
      }
    } catch {
      notes.push("NHTSA VIN decode failed; using entered year/make/model.");
    }

    const oem = await fetchVehicleDatabasesSchedule(vin);
    if (oem) {
      schedule = oem.items;
      notes.push(...oem.notes);
      source = "vehicle-databases+nhtsa";
    }
  } else if (vin) {
    notes.push("VIN too short for a reliable decode; using entered details.");
  }

  const profile = resolveScheduleProfile(year);

  if (!schedule.length) {
    schedule = buildScheduleTemplate({ year, make, profile });
    notes.push(
      profile === "classic"
        ? "Applied classic-car schedule (time-heavy intervals for low-mileage / stored vehicles)."
        : "Applied modern OEM-style schedule based on Carfax public intervals and common manufacturer patterns.",
    );
  } else {
    // Ensure core reminders exist even when OEM feed is sparse.
    const builtin = buildScheduleTemplate({ year, make, profile });
    const existing = new Set(schedule.map((s) => s.service_type.toLowerCase()));
    for (const item of builtin) {
      if (!existing.has(item.service_type.toLowerCase())) {
        schedule.push(item);
      }
    }
  }

  if (make && model && year) {
    recalls = await fetchRecalls(make, model, year);
    if (recalls.length) {
      notes.push(`Found ${recalls.length} NHTSA recall campaign(s) for this vehicle.`);
    }
  }

  if (!vin && !year && !make) {
    notes.push(
      "No VIN/year/make provided — defaulted to classic schedule. Add details and re-run lookup anytime.",
    );
  }

  return {
    year,
    make: make ? titleCase(make) : null,
    model: model ? titleCase(model) : null,
    trim,
    fuelType,
    profile,
    schedule,
    source,
    notes,
    recalls,
  };
}

function titleCase(value: string) {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
