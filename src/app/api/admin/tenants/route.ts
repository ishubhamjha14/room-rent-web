import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { createTenant, listTenants } from "@/lib/db";

export async function GET() {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const tenants = await listTenants();
    return NextResponse.json({ tenants });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load tenants" },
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
    const tenant = await createTenant({
      name: String(body.name || ""),
      mobile: String(body.mobile || ""),
      room_number: String(body.room_number || ""),
      monthly_rent: Number(body.monthly_rent || 0),
      joining_date: String(body.joining_date || new Date().toISOString().slice(0, 10)),
    });
    return NextResponse.json({ tenant }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create tenant" },
      { status: 400 }
    );
  }
}
