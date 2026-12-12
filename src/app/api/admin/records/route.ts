import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  createAdminRentRecord,
  generateBulkMonthlyRent,
  listRentRecords,
} from "@/lib/db";
import type { RentStatus } from "@/types";

export async function GET(req: NextRequest) {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const month = req.nextUrl.searchParams.get("month") || undefined;
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const roomNumber = req.nextUrl.searchParams.get("room") || undefined;
    const tenantId = req.nextUrl.searchParams.get("tenantId") || undefined;

    const records = await listRentRecords({ month, status, roomNumber, tenantId });
    return NextResponse.json({ records });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load rent records" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body.bulk === true) {
      const month = String(body.month || "").trim();
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return NextResponse.json({ error: "Invalid month format." }, { status: 400 });
      }
      const result = await generateBulkMonthlyRent({
        month,
        extra_charges: Number(body.extra_charges || 0),
        extra_notes: typeof body.extra_notes === "string" ? body.extra_notes.trim() : undefined,
      });
      return NextResponse.json(result, { status: 201 });
    }

    const record = await createAdminRentRecord({
      tenant_id: String(body.tenant_id || ""),
      month: String(body.month || ""),
      rent_amount: Number(body.rent_amount || 0),
      extra_charges: Number(body.extra_charges || 0),
      extra_notes: typeof body.extra_notes === "string" ? body.extra_notes.trim() : undefined,
      paid_amount: body.paid_amount !== undefined ? Number(body.paid_amount) : undefined,
      payment_date: body.payment_date || null,
      screenshot_url: body.screenshot_url || null,
      status: (body.status as RentStatus) || "Due",
      notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create rent record" },
      { status: 400 }
    );
  }
}
