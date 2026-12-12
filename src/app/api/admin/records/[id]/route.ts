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
    const status = body.status as RentStatus;

    if (!ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid rent status." }, { status: 400 });
    }

    const record = await updateRentRecordStatus(id, status, {
      notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
      paid_amount: body.paid_amount !== undefined ? Number(body.paid_amount) : undefined,
      payment_date: typeof body.payment_date === "string" ? body.payment_date : undefined,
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
