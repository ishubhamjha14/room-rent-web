import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/db";

export async function GET() {
  return NextResponse.json({
    ok: true,
    mode: getStorageMode(),
  });
}
