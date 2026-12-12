"use client";

import React, { useMemo, useRef, useState } from "react";
import { CalendarPlus, Receipt, Upload, X, CheckCircle2, Layers } from "lucide-react";
import { formatINR, getCurrentMonth, getMonthOptions, getTodayDate } from "@/lib/format";
import type { RentStatus, Tenant } from "@/types";

interface LedgerFormsProps {
  tenants: Tenant[];
  onCreated: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

export function LedgerForms({ tenants, onCreated, showToast }: LedgerFormsProps) {
  const monthOptions = useMemo(() => getMonthOptions(12, 3), []);
  const firstTenant = tenants[0];

  // Form 1: Generate Monthly Rent Entry (Single or All)
  const [genMode, setGenMode] = useState<"single" | "bulk">("single");
  const [genTenantId, setGenTenantId] = useState<string>(firstTenant?.id || "");
  const [genMonth, setGenMonth] = useState<string>(getCurrentMonth());
  const [genRentAmount, setGenRentAmount] = useState<string>(
    firstTenant ? String(firstTenant.monthly_rent) : ""
  );
  const [genExtraCharges, setGenExtraCharges] = useState<string>("0");
  const [genExtraNotes, setGenExtraNotes] = useState<string>("");
  const [genStatus, setGenStatus] = useState<RentStatus>("Due");
  const [genSaving, setGenSaving] = useState(false);

  // Form 2: Manual Payment Record on Behalf of Tenant
  const [payTenantId, setPayTenantId] = useState<string>(firstTenant?.id || "");
  const [payMonth, setPayMonth] = useState<string>(getCurrentMonth());
  const [payAmount, setPayAmount] = useState<string>(
    firstTenant ? String(firstTenant.monthly_rent) : ""
  );
  const [payDate, setPayDate] = useState<string>(getTodayDate());
  const [payStatus, setPayStatus] = useState<"Paid / Verified" | "Pending Verification">(
    "Paid / Verified"
  );
  const [payNotes, setPayNotes] = useState<string>("");
  const [payFile, setPayFile] = useState<File | null>(null);
  const [payPreview, setPayPreview] = useState<string | null>(null);
  const [paySaving, setPaySaving] = useState(false);
  const payFileRef = useRef<HTMLInputElement | null>(null);

  const handleGenTenantChange = (id: string) => {
    setGenTenantId(id);
    const t = tenants.find((item) => item.id === id);
    if (t) setGenRentAmount(String(t.monthly_rent));
  };

  const handlePayTenantChange = (id: string) => {
    setPayTenantId(id);
    const t = tenants.find((item) => item.id === id);
    if (t) setPayAmount(String(t.monthly_rent));
  };

  const handleGenerateRent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tenants.length === 0) {
      showToast("Add at least one tenant first.", "error");
      return;
    }

    setGenSaving(true);
    try {
      if (genMode === "bulk") {
        const res = await fetch("/api/admin/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bulk: true,
            month: genMonth,
            extra_charges: Number(genExtraCharges || 0),
            extra_notes: genExtraNotes,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Bulk generation failed.");
        showToast(
          `Generated ${data.createdCount} rent entries (${data.skippedCount} already existed).`,
          "success"
        );
      } else {
        const selectedId = genTenantId || tenants[0]?.id;
        const res = await fetch("/api/admin/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenant_id: selectedId,
            month: genMonth,
            rent_amount: Number(genRentAmount),
            extra_charges: Number(genExtraCharges || 0),
            extra_notes: genExtraNotes,
            status: genStatus,
            payment_date: genStatus === "Paid / Verified" ? getTodayDate() : null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to add rent entry.");
        showToast("Monthly rent entry added.", "success");
      }

      setGenExtraCharges("0");
      setGenExtraNotes("");
      await onCreated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Operation failed.", "error");
    } finally {
      setGenSaving(false);
    }
  };

  const handleManualPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tenants.length === 0) {
      showToast("Add at least one tenant first.", "error");
      return;
    }

    setPaySaving(true);
    try {
      let screenshotUrl: string | null = null;
      if (payFile) {
        const fd = new FormData();
        fd.append("file", payFile);
        fd.append("folder", "screenshots");
        const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
        const uploadData = await uploadRes.json();
        if (!uploadRes.ok) throw new Error(uploadData.error || "Screenshot upload failed.");
        screenshotUrl = uploadData.url;
      }

      const targetId = payTenantId || tenants[0]?.id;
      const targetTenant = tenants.find((t) => t.id === targetId);
      const res = await fetch("/api/admin/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant_id: targetId,
          month: payMonth,
          rent_amount: targetTenant?.monthly_rent || Number(payAmount),
          extra_charges: 0,
          paid_amount: Number(payAmount),
          payment_date: payDate,
          screenshot_url: screenshotUrl,
          status: payStatus,
          notes: payNotes || "Added by Owner",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment.");

      showToast("Payment recorded on behalf of tenant.", "success");
      if (payPreview) URL.revokeObjectURL(payPreview);
      setPayFile(null);
      setPayPreview(null);
      setPayNotes("");
      if (payFileRef.current) payFileRef.current.value = "";
      await onCreated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not record payment.", "error");
    } finally {
      setPaySaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {tenants.length === 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Add at least one tenant in the <span className="font-semibold">Tenants</span> tab
          before generating monthly rent bills or recording payments.
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Card 1: Generate Monthly Rent Entry */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm min-w-0">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CalendarPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900">Generate Monthly Rent</h3>
              <p className="text-xs text-slate-500">
                Create rent bills with optional electricity or extra charges
              </p>
            </div>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1 mb-4 w-full">
          <button
            type="button"
            onClick={() => setGenMode("single")}
            className={`flex-1 min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              genMode === "single"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Single Tenant
          </button>
          <button
            type="button"
            onClick={() => setGenMode("bulk")}
            className={`flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              genMode === "bulk"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            All Tenants (Bulk)
          </button>
        </div>

        <form onSubmit={handleGenerateRent} className="space-y-4">
          {genMode === "single" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Select Tenant
              </label>
              <select
                value={genTenantId || firstTenant?.id || ""}
                onChange={(e) => handleGenTenantChange(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    Room {t.room_number} — {t.name} ({formatINR(t.monthly_rent)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Month &amp; Year
              </label>
              <select
                value={genMonth}
                onChange={(e) => setGenMonth(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            {genMode === "single" ? (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                  Base Rent (₹)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={genRentAmount}
                  onChange={(e) => setGenRentAmount(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:border-indigo-600 focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                  Target Tenants
                </label>
                <div className="min-h-[44px] flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700">
                  All {tenants.length} Tenants (Base Rent)
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Electricity / Extra (₹)
              </label>
              <input
                type="number"
                min={0}
                value={genExtraCharges}
                onChange={(e) => setGenExtraCharges(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Extra Charge Note
              </label>
              <input
                type="text"
                placeholder="e.g. Electricity 50 units"
                value={genExtraNotes}
                onChange={(e) => setGenExtraNotes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none"
              />
            </div>
          </div>

          {genMode === "single" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Initial Status
              </label>
              <select
                value={genStatus}
                onChange={(e) => setGenStatus(e.target.value as RentStatus)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                <option value="Due">Due (Unpaid)</option>
                <option value="Paid / Verified">Paid / Verified</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={genSaving || tenants.length === 0}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {genSaving
              ? "Saving..."
              : genMode === "bulk"
              ? "Generate Monthly Bills for All"
              : "Create Rent Entry"}
          </button>
        </form>
      </div>

      {/* Card 2: Manual Payment Record on Behalf of Tenant */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm min-w-0">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Receipt className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">
              Record Payment for Tenant
            </h3>
            <p className="text-xs text-slate-500">
              Manually log cash/UPI payments &amp; attach screenshot on behalf of a tenant
            </p>
          </div>
        </div>

        <form onSubmit={handleManualPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Tenant
            </label>
            <select
              value={payTenantId || firstTenant?.id || ""}
              onChange={(e) => handlePayTenantChange(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  Room {t.room_number} — {t.name} ({formatINR(t.monthly_rent)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Month &amp; Year
              </label>
              <select
                value={payMonth}
                onChange={(e) => setPayMonth(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                {monthOptions.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Amount Paid (₹)
              </label>
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:border-indigo-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Payment Date
              </label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Status
              </label>
              <select
                value={payStatus}
                onChange={(e) =>
                  setPayStatus(e.target.value as "Paid / Verified" | "Pending Verification")
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium focus:border-indigo-600 focus:outline-none"
              >
                <option value="Paid / Verified">Paid / Verified</option>
                <option value="Pending Verification">Pending Verification</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Note (e.g. Cash / Direct GPay)
            </label>
            <input
              type="text"
              placeholder="Optional payment note"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Attach Screenshot (Optional)
            </label>
            <input
              ref={payFileRef}
              id="admin-pay-screenshot"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (payPreview) URL.revokeObjectURL(payPreview);
                setPayFile(file);
                setPayPreview(URL.createObjectURL(file));
              }}
            />
            {!payPreview ? (
              <label
                htmlFor="admin-pay-screenshot"
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 hover:border-indigo-400 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-indigo-600" />
                Choose Receipt Image
              </label>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={payPreview}
                  alt="Preview"
                  className="h-12 w-12 rounded-lg object-cover border border-slate-200"
                />
                <span className="text-xs font-medium text-slate-700 truncate flex-1">
                  {payFile?.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (payPreview) URL.revokeObjectURL(payPreview);
                    setPayFile(null);
                    setPayPreview(null);
                    if (payFileRef.current) payFileRef.current.value = "";
                  }}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-rose-600 p-1 hover:bg-rose-50 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={paySaving || tenants.length === 0}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {paySaving ? "Recording..." : "Save Payment Record"}
          </button>
        </form>
      </div>
    </div>
    </div>
  );
}
