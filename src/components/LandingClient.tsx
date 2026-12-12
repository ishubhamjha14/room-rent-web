"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Phone,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  Mail,
  Lock,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { isValidIndianMobile, normalizeMobile } from "@/lib/format";
import { useToast } from "./ToastProvider";

interface LandingClientProps {
  propertyName: string;
  ownerName: string;
  mode: "supabase" | "local";
  initialAdminAuth: boolean;
}

const DEMO_TENANTS = [
  { name: "Aarav (Paid)", mobile: "9876543210", room: "101" },
  { name: "Priya (Pending)", mobile: "9123456789", room: "102" },
  { name: "Rohan (Due)", mobile: "9988776655", room: "103" },
];

export function LandingClient({
  propertyName,
  ownerName,
  mode,
  initialAdminAuth,
}: LandingClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Tenant lookup state
  const [mobileInput, setMobileInput] = useState("");
  const [tenantLoading, setTenantLoading] = useState(false);
  const [tenantError, setTenantError] = useState<string | null>(null);

  // Admin login state
  const [authMode, setAuthMode] = useState<"pin" | "password">("pin");
  const [pin, setPin] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  const handleMobileChange = (val: string) => {
    const digitsOnly = val.replace(/\D/g, "").slice(0, 10);
    setMobileInput(digitsOnly);
    if (tenantError) setTenantError(null);
  };

  const handleTenantSubmit = async (e: React.FormEvent, overrideMobile?: string) => {
    e.preventDefault();
    const cleaned = normalizeMobile(overrideMobile ?? mobileInput);

    if (!isValidIndianMobile(cleaned)) {
      setTenantError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setTenantLoading(true);
    setTenantError(null);

    try {
      const res = await fetch(`/api/tenant/lookup?mobile=${encodeURIComponent(cleaned)}`);
      const data = await res.json();

      if (!res.ok) {
        setTenantError(data.error || "Number not registered. Please contact the room owner.");
        return;
      }

      showToast(`Welcome back, ${data.tenant.name}!`, "success");
      router.push(`/tenant/${cleaned}`);
    } catch {
      setTenantError("Unable to check number right now. Please try again.");
    } finally {
      setTenantLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoading(true);
    setAdminError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          authMode === "pin"
            ? { mode: "pin", pin }
            : { mode: "password", email, password }
        ),
      });
      const data = await res.json();

      if (!res.ok) {
        setAdminError(data.error || "Invalid credentials.");
        return;
      }

      showToast("Signed in to Owner Dashboard", "success");
      router.push("/admin");
      router.refresh();
    } catch {
      setAdminError("Login request failed. Please try again.");
    } finally {
      setAdminLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50 via-white to-indigo-50/40 overflow-x-hidden">
      {/* Top Bar */}
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {propertyName}
              </p>
              <p className="text-xs text-slate-500 truncate">Managed by {ownerName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                mode === "supabase"
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                  : "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600/20"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === "supabase" ? "bg-emerald-500" : "bg-indigo-500"
                }`}
              />
              {mode === "supabase" ? "Supabase Live" : "Local Mode"}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-14">
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-12">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-600/15 mb-3 sm:mb-4">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Fast, Transparent Room Rent Portal (₹ INR)
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Check Rent, Pay via UPI &amp; Track Receipts
          </h1>
          <p className="mt-2.5 sm:mt-3 text-sm sm:text-base text-slate-600">
            Tenants can instantly view their monthly rent and upload payment screenshots using
            their 10-digit mobile number—no passwords required.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-stretch">
          {/* Card 1: Tenant Login */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm hover:shadow-md transition-shadow min-w-0">
            <div>
              <div className="flex items-center gap-3 mb-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-600/15">
                  <Phone className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    For Tenants
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">Check Rent &amp; Pay</h2>
                </div>
              </div>

              <p className="text-sm text-slate-600 mb-6">
                Enter your registered 10-digit Indian mobile number to view your room details,
                owner&apos;s UPI QR code, and payment history.
              </p>

              <form onSubmit={(e) => handleTenantSubmit(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="tenant-mobile"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                  >
                    10-Digit Mobile Number
                  </label>
                  <div className="flex rounded-xl border border-slate-300 bg-white focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20 overflow-hidden transition-all">
                    <span className="inline-flex items-center px-3.5 bg-slate-50 border-r border-slate-200 text-sm font-semibold text-slate-600 select-none">
                      🇮🇳 +91
                    </span>
                    <input
                      id="tenant-mobile"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      placeholder="9876543210"
                      value={mobileInput}
                      onChange={(e) => handleMobileChange(e.target.value)}
                      className="w-full px-3.5 py-3 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                </div>

                {tenantError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                    <span>{tenantError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={tenantLoading}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {tenantLoading ? "Looking up profile..." : "View My Profile"}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            {mode === "local" && (
              <div className="mt-6 pt-5 border-t border-slate-100">
                <p className="text-xs font-medium text-slate-500 mb-2">
                  Quick Demo Tenants (click to open):
                </p>
                <div className="flex flex-wrap gap-2">
                  {DEMO_TENANTS.map((dt) => (
                    <button
                      key={dt.mobile}
                      type="button"
                      onClick={(e) => {
                        setMobileInput(dt.mobile);
                        handleTenantSubmit(e, dt.mobile);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 transition-colors cursor-pointer"
                    >
                      <span className="font-semibold">Rm {dt.room}</span>
                      <span>• {dt.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Card 2: Owner / Admin Login */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm hover:shadow-md transition-shadow min-w-0">
            <div>
              <div className="flex items-center justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-600/15">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                      For Property Owner
                    </span>
                    <h2 className="text-xl font-bold text-slate-900">Owner / Admin Login</h2>
                  </div>
                </div>
              </div>

              {initialAdminAuth ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-4">
                  <div className="flex items-center gap-2.5 text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <p className="text-sm font-semibold">
                      You are already signed in as Owner.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => router.push("/admin")}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                  >
                    Open Owner Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="inline-flex rounded-xl bg-slate-100 p-1 mb-5 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("pin");
                        setAdminError(null);
                      }}
                      className={`flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                        authMode === "pin"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      Quick Owner PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("password");
                        setAdminError(null);
                      }}
                      className={`flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                        authMode === "password"
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      Email &amp; Password
                    </button>
                  </div>

                  <form onSubmit={handleAdminSubmit} className="space-y-4">
                    {authMode === "pin" ? (
                      <div>
                        <label
                          htmlFor="admin-pin"
                          className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                        >
                          Owner Security PIN
                        </label>
                        <div className="relative">
                          <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            id="admin-pin"
                            type="password"
                            inputMode="numeric"
                            maxLength={8}
                            placeholder="Enter PIN (e.g. 1234)"
                            value={pin}
                            onChange={(e) => {
                              setPin(e.target.value);
                              if (adminError) setAdminError(null);
                            }}
                            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-3 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label
                            htmlFor="admin-email"
                            className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                          >
                            Owner Email
                          </label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="admin-email"
                              type="text"
                              autoComplete="username"
                              placeholder="TBA"
                              value={email}
                              onChange={(e) => {
                                setEmail(e.target.value);
                                if (adminError) setAdminError(null);
                              }}
                              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                            />
                          </div>
                        </div>
                        <div>
                          <label
                            htmlFor="admin-password"
                            className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                          >
                            Password
                          </label>
                          <div className="relative">
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                              id="admin-password"
                              type="password"
                              placeholder="••••••••"
                              value={password}
                              onChange={(e) => {
                                setPassword(e.target.value);
                                if (adminError) setAdminError(null);
                              }}
                              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-base sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {adminError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
                      >
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                        <span>{adminError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={adminLoading}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {adminLoading ? "Verifying..." : "Access Owner Dashboard"}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                </>
              )}
            </div>

            {mode === "local" && !initialAdminAuth && (
              <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Demo PIN: <code className="font-mono font-semibold text-slate-800">1234</code>
                </span>
                <span>
                  Demo Login:{" "}
                  <code className="font-mono font-semibold text-slate-800">
                    TBA
                  </code>{" "}
                  / <code className="font-mono font-semibold text-slate-800">admin123</code>
                </span>
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-4 px-4 text-center text-xs text-slate-500">
        {propertyName} • Room Rent &amp; UPI Verification Portal
      </footer>
    </div>
  );
}
