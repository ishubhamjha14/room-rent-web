import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { deleteRentRecord, updateRentRecordStatus } from "@/lib/db";
import type { RentStatus } from "@/types";

const ALLOWED_STATUSES: RentStatus[] = [
  "Due",
  "Pending Verification",
  "Paid / Verified",
  "Rejected",
];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const status = body.status as RentStatus | undefined;

    if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid rent status." }, { status: 400 });
    }

    if (body.month !== undefined && !/^\d{4}-\d{2}$/.test(String(body.month))) {
      return NextResponse.json({ error: "Invalid month format." }, { status: 400 });
    }

    const record = await updateRentRecordStatus(id, status, {
      month: typeof body.month === "string" ? body.month.trim() : undefined,
      rent_amount: body.rent_amount !== undefined ? Number(body.rent_amount) : undefined,
      extra_charges:
        body.extra_charges !== undefined ? Number(body.extra_charges) : undefined,
      extra_notes:
        body.extra_notes !== undefined
          ? body.extra_notes === null
            ? null
            : String(body.extra_notes).trim()
          : undefined,
      notes:
        body.notes !== undefined
          ? body.notes === null
            ? null
            : String(body.notes).trim()
          : undefined,
      paid_amount: body.paid_amount !== undefined ? Number(body.paid_amount) : undefined,
      payment_date:
        body.payment_date !== undefined
          ? body.payment_date === null
            ? null
            : String(body.payment_date)
          : undefined,
    });

    return NextResponse.json({ record });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update record" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    await deleteRentRecord(id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete record" },
      { status: 400 }
    );
  }
}
