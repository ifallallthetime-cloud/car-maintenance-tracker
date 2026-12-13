export type ScheduleTemplateItem = {
  service_type: string;
  interval_miles: number | null;
  interval_months: number | null;
  notes?: string;
};

export type ScheduleProfile = "classic" | "modern";

/** Classic / low-mileage oriented defaults (time matters as much as miles). */
export const CLASSIC_SCHEDULE: ScheduleTemplateItem[] = [
  {
    service_type: "Oil change",
    interval_miles: 3000,
    interval_months: 6,
    notes: "Conventional oil; change at least twice a year even with low miles.",
  },
  {
    service_type: "Tire rotation",
    interval_miles: 5000,
    interval_months: 6,
    notes: "Carfax rule of thumb: rotate about every oil change / 6 months.",
  },
  {
    service_type: "Chassis lubrication",
    interval_miles: 3000,
    interval_months: 6,
    notes: "Common on classics with grease fittings.",
  },
  {
    service_type: "Brake fluid flush",
    interval_miles: null,
    interval_months: 24,
    notes: "Hygroscopic fluid; time-based for stored/classic cars.",
  },
  {
    service_type: "Coolant flush",
    interval_miles: 24000,
    interval_months: 24,
  },
  {
    service_type: "Transmission fluid",
    interval_miles: 30000,
    interval_months: 36,
  },
  {
    service_type: "Battery check",
    interval_miles: null,
    interval_months: 12,
    notes: "Classics that sit need annual battery/charging system checks.",
  },
  {
    service_type: "Annual inspection",
    interval_miles: null,
    interval_months: 12,
    notes: "Belts, hoses, brakes, fuel system, leaks, and rubber perishables.",
  },
  {
    service_type: "Fuel system / carburetor service",
    interval_miles: 12000,
    interval_months: 12,
    notes: "Especially important for carbureted classics and seasonal storage.",
  },
];

/**
 * Modern recurring intervals aligned with Carfax's public checklist
 * (5k conventional oil, 10k synthetic/filters, tire rotation ~5k/6 mo).
 */
export const MODERN_SCHEDULE: ScheduleTemplateItem[] = [
  {
    service_type: "Oil change",
    interval_miles: 5000,
    interval_months: 6,
    notes: "Carfax: ~5k conventional / ~10k synthetic — edit if you run synthetic.",
  },
  {
    service_type: "Tire rotation",
    interval_miles: 5000,
    interval_months: 6,
  },
  {
    service_type: "Engine air filter",
    interval_miles: 15000,
    interval_months: 12,
  },
  {
    service_type: "Cabin air filter",
    interval_miles: 15000,
    interval_months: 12,
  },
  {
    service_type: "Brake fluid flush",
    interval_miles: 30000,
    interval_months: 24,
  },
  {
    service_type: "Coolant flush",
    interval_miles: 60000,
    interval_months: 60,
  },
  {
    service_type: "Spark plugs",
    interval_miles: 60000,
    interval_months: 60,
  },
  {
    service_type: "Transmission fluid",
    interval_miles: 50000,
    interval_months: 60,
  },
  {
    service_type: "Annual inspection",
    interval_miles: 12000,
    interval_months: 12,
  },
];

/** Light make-specific overrides for common modern OEM patterns. */
const MAKE_OVERRIDES: Record<string, Partial<Record<string, Partial<ScheduleTemplateItem>>>> = {
  honda: {
    "Oil change": { interval_miles: 7500, interval_months: 12 },
  },
  toyota: {
    "Oil change": { interval_miles: 10000, interval_months: 12 },
  },
  ford: {
    "Oil change": { interval_miles: 7500, interval_months: 12 },
  },
  chevrolet: {
    "Oil change": { interval_miles: 7500, interval_months: 12 },
  },
  chevy: {
    "Oil change": { interval_miles: 7500, interval_months: 12 },
  },
  bmw: {
    "Oil change": { interval_miles: 10000, interval_months: 12 },
  },
};

export function resolveScheduleProfile(year: number | null | undefined): ScheduleProfile {
  if (year == null || Number.isNaN(year)) return "classic";
  return year <= 1995 ? "classic" : "modern";
}

export function buildScheduleTemplate(input: {
  year?: number | null;
  make?: string | null;
  profile?: ScheduleProfile;
}): ScheduleTemplateItem[] {
  const profile = input.profile ?? resolveScheduleProfile(input.year);
  const base =
    profile === "classic"
      ? CLASSIC_SCHEDULE.map((item) => ({ ...item }))
      : MODERN_SCHEDULE.map((item) => ({ ...item }));

  const makeKey = input.make?.trim().toLowerCase() ?? "";
  const overrides = MAKE_OVERRIDES[makeKey];
  if (!overrides || profile === "classic") return base;

  return base.map((item) => {
    const override = overrides[item.service_type];
    return override ? { ...item, ...override } : item;
  });
}

export const SERVICE_TYPES = Array.from(
  new Set([
    ...CLASSIC_SCHEDULE.map((s) => s.service_type),
    ...MODERN_SCHEDULE.map((s) => s.service_type),
    "Brake service",
    "Other",
  ]),
);
