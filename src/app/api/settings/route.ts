import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getSettings, getStorageMode, updateSettings } from "@/lib/db";

export async function GET() {
  try {
    const settings = await getSettings();
    return NextResponse.json({ settings, mode: getStorageMode() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const updated = await updateSettings({
      property_name: typeof body.property_name === "string" ? body.property_name.trim() : undefined,
      owner_name: typeof body.owner_name === "string" ? body.owner_name.trim() : undefined,
      upi_id: typeof body.upi_id === "string" ? body.upi_id.trim() : undefined,
      qr_code_url: body.qr_code_url !== undefined ? body.qr_code_url : undefined,
    });
    return NextResponse.json({ settings: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings" },
      { status: 400 }
    );
  }
}
