import { NextRequest, NextResponse } from "next/server";
import { getSettings, getStorageMode, getTenantByMobile, listRentRecords } from "@/lib/db";
import { isValidIndianMobile, normalizeMobile } from "@/lib/format";

export async function GET(req: NextRequest) {
  try {
    const rawMobile = req.nextUrl.searchParams.get("mobile") || "";
    const mobile = normalizeMobile(rawMobile);

    if (!isValidIndianMobile(mobile)) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile number." },
        { status: 400 }
      );
    }

    const tenant = await getTenantByMobile(mobile);
    if (!tenant) {
      return NextResponse.json(
        { error: "Number not registered. Please contact the room owner." },
        { status: 404 }
      );
    }

    const [records, settings] = await Promise.all([
      listRentRecords({ tenantId: tenant.id }),
      getSettings(),
    ]);

    return NextResponse.json({
      tenant,
      records,
      settings,
      mode: getStorageMode(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load tenant profile" },
      { status: 500 }
    );
  }
}
