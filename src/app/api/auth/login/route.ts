import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  isAdminAuthenticated,
  verifyAdminCredentials,
} from "@/lib/auth";
import { getStorageMode } from "@/lib/db";

export async function GET() {
  const session = await isAdminAuthenticated();
  return NextResponse.json({
    authenticated: session.authenticated,
    identity: session.identity || null,
    mode: getStorageMode(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = body.mode === "password" ? "password" : "pin";
    const result = await verifyAdminCredentials({
      mode,
      pin: body.pin,
      email: body.email,
      password: body.password,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error || "Unauthorized" }, { status: 401 });
    }

    const token = createAdminSessionToken(result.identity || "Owner");
    const response = NextResponse.json({
      authenticated: true,
      identity: result.identity,
    });

    const isHttps =
      req.nextUrl.protocol === "https:" ||
      req.headers.get("x-forwarded-proto") === "https";

    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
