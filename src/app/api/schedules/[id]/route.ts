import { NextResponse } from "next/server";
import { updateSchedule } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

function parseOptionalNumber(value: unknown) {
  if (value === undefined) return undefined;
  if (value === "" || value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const body = await request.json();

  const schedule = updateSchedule(Number(id), {
    interval_miles: parseOptionalNumber(body.interval_miles),
    interval_months: parseOptionalNumber(body.interval_months),
    enabled: typeof body.enabled === "boolean" ? body.enabled : undefined,
    notes: body.notes === undefined ? undefined : body.notes,
  });

  if (!schedule) {
    return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
  }

  return NextResponse.json(schedule);
}
