import crypto from "crypto";
import { cookies } from "next/headers";
import { getSupabaseAdmin, isSupabaseConfigured } from "./supabase";

export const ADMIN_COOKIE_NAME = "rentflow_admin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function getSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || "local-dev-rentflow-session-secret-key-2026";
}

function signPayload(payloadB64: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payloadB64).digest("base64url");
}

export function createAdminSessionToken(identity: string): string {
  const payload = {
    sub: identity,
    role: "admin",
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifyAdminSessionToken(token?: string | null): { valid: boolean; sub?: string } {
  if (!token || !token.includes(".")) return { valid: false };
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return { valid: false };

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return { valid: false };
    }
    if (parsed.role !== "admin") return { valid: false };
    return { valid: true, sub: String(parsed.sub || "Owner") };
  } catch {
    return { valid: false };
  }
}

export async function isAdminAuthenticated(): Promise<{ authenticated: boolean; identity?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const result = verifyAdminSessionToken(token);
  return { authenticated: result.valid, identity: result.sub };
}

export async function verifyAdminCredentials(input: {
  mode: "pin" | "password";
  pin?: string;
  email?: string;
  password?: string;
}): Promise<{ ok: boolean; identity?: string; error?: string }> {
  if (input.mode === "pin") {
    const expectedPin = process.env.ADMIN_PIN || "11225544";
    const provided = (input.pin || "").trim();
    if (!provided) {
      return { ok: false, error: "Please enter your Owner PIN." };
    }
    if (provided === expectedPin) {
      return { ok: true, identity: process.env.ADMIN_EMAIL || "TBA" };
    }
    return { ok: false, error: "Invalid Owner PIN." };
  }

  const email = (input.email || "").trim().toLowerCase();
  const password = input.password || "";

  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  // Try Supabase Auth first if configured
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error && data.user) {
        return { ok: true, identity: data.user.email || email };
      }
    } catch {
      // Fall through to env credentials check
    }
  }

  const expectedEmail = (process.env.ADMIN_EMAIL || "TBA").toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD || "admin123";

  if (email === expectedEmail && password === expectedPassword) {
    return { ok: true, identity: email };
  }

  return { ok: false, error: "Invalid email or password." };
}
