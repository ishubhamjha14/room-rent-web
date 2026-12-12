import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getSettings, getStorageMode, listRentRecords, listTenants } from "@/lib/db";
import { getCurrentMonth } from "@/lib/format";
import type { DashboardSummary } from "@/types";

export async function GET() {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const [tenants, records, settings] = await Promise.all([
      listTenants(),
      listRentRecords(),
      getSettings(),
    ]);

    const currentMonth = getCurrentMonth();

    const collectedThisMonth = records
      .filter((r) => r.month === currentMonth && r.status === "Paid / Verified")
      .reduce((sum, r) => sum + Number(r.paid_amount || 0), 0);

    const pendingCount = records.filter((r) => r.status === "Pending Verification").length;

    const totalDueAmount = records
      .filter((r) => r.status === "Due" || r.status === "Rejected")
      .reduce((sum, r) => {
        const expected = Number(r.rent_amount) + Number(r.extra_charges || 0);
        const remaining = Math.max(0, expected - Number(r.paid_amount || 0));
        return sum + remaining;
      }, 0);

    const summary: DashboardSummary = {
      totalTenants: tenants.length,
      collectedThisMonth,
      pendingCount,
      totalDueAmount,
      currentMonth,
    };

    return NextResponse.json({
      summary,
      tenants,
      records,
      settings,
      mode: getStorageMode(),
      identity: session.identity,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load admin dashboard" },
      { status: 500 }
    );
  }
}
