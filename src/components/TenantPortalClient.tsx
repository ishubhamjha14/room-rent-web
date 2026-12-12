"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Calendar,
  DoorOpen,
  IndianRupee,
  Phone,
  Upload,
  Image as ImageIcon,
  X,
  Send,
  Receipt,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  formatDateDisplay,
  formatINR,
  formatMobileDisplay,
  formatMonthLabel,
  getCurrentMonth,
  getMonthOptions,
  getTodayDate,
} from "@/lib/format";
import { StatusBadge } from "./StatusBadge";
import { UpiQrCard } from "./UpiQrCard";
import { ImageModal } from "./ImageModal";
import { useToast } from "./ToastProvider";
import type { AppSettings, RentRecordWithTenant, Tenant } from "@/types";

interface TenantPortalClientProps {
  tenant: Tenant;
  initialRecords: RentRecordWithTenant[];
  settings: AppSettings;
}

export function TenantPortalClient({
  tenant,
  initialRecords,
  settings,
}: TenantPortalClientProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [records, setRecords] = useState<RentRecordWithTenant[]>(initialRecords);

  const monthOptions = useMemo(() => getMonthOptions(12, 3), []);

  // Pick oldest Due/Rejected month or current month by default
  const defaultMonth = useMemo(() => {
    const dueRec = initialRecords.find(
      (r) => r.status === "Due" || r.status === "Rejected"
    );
    return dueRec?.month || getCurrentMonth();
  }, [initialRecords]);

  const computeExpectedForMonth = (monthVal: string, recs: RentRecordWithTenant[]) => {
    const match = recs.find(
      (r) => r.month === monthVal && (r.status === "Due" || r.status === "Rejected")
    );
    if (match) {
      return Number(match.rent_amount) + Number(match.extra_charges || 0);
    }
    return Number(tenant.monthly_rent);
  };

  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [amountPaid, setAmountPaid] = useState<string>(() =>
    String(computeExpectedForMonth(defaultMonth, initialRecords))
  );
  const [paymentDate, setPaymentDate] = useState<string>(getTodayDate());
  const [notes, setNotes] = useState<string>("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal state for viewing uploaded screenshots
  const [modalImage, setModalImage] = useState<{
    url: string;
    title: string;
    subtitle: string;
  } | null>(null);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state?.__rentTenant;
      if (!state || state.modal !== "screenshot") {
        setModalImage(null);
      }
      if (state?.view === "pay") {
        document.getElementById("submit-payment-form")?.scrollIntoView({ behavior: "smooth" });
      } else if (!state) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const openScreenshotModal = useCallback(
    (payload: { url: string; title: string; subtitle: string }) => {
      setModalImage(payload);
      window.history.pushState(
        { __rentTenant: { modal: "screenshot" } },
        "",
        `${window.location.pathname}?modal=screenshot`
      );
    },
    []
  );

  const closeScreenshotModal = useCallback(() => {
    if (window.history.state?.__rentTenant?.modal === "screenshot") {
      window.history.back();
    } else {
      setModalImage(null);
    }
  }, []);

  const handleHeaderBack = useCallback(() => {
    if (modalImage) {
      closeScreenshotModal();
      return;
    }
    if (window.history.state?.__rentTenant) {
      window.history.back();
      return;
    }
    router.push("/");
  }, [modalImage, closeScreenshotModal, router]);

  const dueRecords = useMemo(() => {
    return records.filter((r) => {
      if (r.status !== "Due" && r.status !== "Rejected") return false;
      const expected = Number(r.rent_amount) + Number(r.extra_charges || 0);
      return expected - Number(r.paid_amount || 0) > 0;
    });
  }, [records]);

  const dueBalance = useMemo(() => {
    return dueRecords.reduce((sum, r) => {
      const expected = Number(r.rent_amount) + Number(r.extra_charges || 0);
      return sum + Math.max(0, expected - Number(r.paid_amount || 0));
    }, 0);
  }, [dueRecords]);

  const handleMonthChange = (newMonth: string) => {
    setSelectedMonth(newMonth);
    setAmountPaid(String(computeExpectedForMonth(newMonth, records)));
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please choose an image file (JPG, PNG, WebP).", "error");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      showToast("Screenshot must be smaller than 8 MB.", "error");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setScreenshotFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const clearSelectedFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setScreenshotFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const refreshRecords = async () => {
    const res = await fetch(
      `/api/tenant/lookup?mobile=${encodeURIComponent(tenant.mobile)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      const data = await res.json();
      setRecords(data.records || []);
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountPaid);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast("Please enter a valid amount paid (₹).", "error");
      return;
    }
    if (!screenshotFile) {
      showToast("Please upload your UPI payment screenshot.", "error");
      return;
    }

    setSubmitting(true);
    try {
      // 1. Upload screenshot file
      const formData = new FormData();
      formData.append("file", screenshotFile);
      formData.append("folder", "screenshots");

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || !uploadData.url) {
        throw new Error(uploadData.error || "Screenshot upload failed.");
      }

      // 2. Submit payment record
      const payRes = await fetch("/api/tenant/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mobile: tenant.mobile,
          month: selectedMonth,
          paid_amount: numericAmount,
          payment_date: paymentDate,
          screenshot_url: uploadData.url,
          notes,
        }),
      });
      const payData = await payRes.json();
      if (!payRes.ok) {
        throw new Error(payData.error || "Failed to save payment record.");
      }

      showToast("Screenshot uploaded successfully! Status: Pending Verification.", "success");
      clearSelectedFile();
      setNotes("");
      await refreshRecords();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not submit payment.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const quickPayRecord = (rec: RentRecordWithTenant) => {
    setSelectedMonth(rec.month);
    const total = Number(rec.rent_amount) + Number(rec.extra_charges || 0);
    const remaining = Math.max(0, total - Number(rec.paid_amount || 0));
    setAmountPaid(String(remaining > 0 ? remaining : total));
    if (rec.notes || rec.extra_notes) {
      setNotes(rec.notes || rec.extra_notes || "");
    }
    if (window.history.state?.__rentTenant?.view !== "pay") {
      window.history.pushState(
        { __rentTenant: { view: "pay" } },
        "",
        `${window.location.pathname}?view=pay`
      );
    }
    document.getElementById("submit-payment-form")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleHeaderBack}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
              aria-label="Go back"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">
                {settings.property_name}
              </p>
              <p className="text-[11px] text-slate-500 truncate">Tenant Rent Portal</p>
            </div>
          </div>

          <Link
            href="/"
            className="hidden sm:inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
          >
            Switch Number
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
        {/* Tenant Profile Header */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 sm:gap-5">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
              <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white text-lg sm:text-xl font-bold shadow-sm">
                {tenant.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 break-words">
                    {tenant.name}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-600/20 shrink-0">
                    <DoorOpen className="w-3.5 h-3.5" />
                    Room {tenant.room_number}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    {formatMobileDisplay(tenant.mobile)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    Joined {formatDateDisplay(tenant.joining_date)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:w-auto">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Monthly Rent
                </p>
                <p className="mt-0.5 text-base sm:text-xl font-extrabold text-slate-900 truncate">
                  {formatINR(tenant.monthly_rent)}
                </p>
              </div>
              <div
                className={`rounded-xl border px-3.5 py-3 min-w-0 ${
                  dueBalance > 0
                    ? "border-rose-200 bg-rose-50"
                    : "border-emerald-200 bg-emerald-50"
                }`}
              >
                <p
                  className={`text-[11px] font-semibold uppercase tracking-wider ${
                    dueBalance > 0 ? "text-rose-700" : "text-emerald-700"
                  }`}
                >
                  Current Due
                </p>
                <p
                  className={`mt-0.5 text-base sm:text-xl font-extrabold flex items-center gap-1 truncate ${
                    dueBalance > 0 ? "text-rose-700" : "text-emerald-700"
                  }`}
                >
                  {dueBalance > 0 ? (
                    <>
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {formatINR(dueBalance)}
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ₹0
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Pending Due Summary Banner */}
        {dueBalance > 0 && (
          <section className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                    Total Pending Due
                  </p>
                  <p className="text-xl sm:text-2xl font-extrabold text-rose-800">
                    {formatINR(dueBalance)}
                  </p>
                  <p className="text-xs text-rose-700 mt-0.5">
                    Please pay the due amount using the UPI QR code below and upload your
                    payment screenshot.
                  </p>
                </div>
              </div>
              {dueRecords.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setAmountPaid(String(dueBalance));
                    document
                      .getElementById("submit-payment-form")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="min-h-[44px] shrink-0 rounded-xl bg-rose-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-rose-700 transition-colors cursor-pointer"
                >
                  Pay Full {formatINR(dueBalance)}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {dueRecords.map((rec) => {
                const expected = Number(rec.rent_amount) + Number(rec.extra_charges || 0);
                const remaining = Math.max(0, expected - Number(rec.paid_amount || 0));
                const reason = rec.notes || rec.extra_notes || "Monthly Rent";
                return (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {formatMonthLabel(rec.month)}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => quickPayRecord(rec)}
                      className="min-h-[40px] shrink-0 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                    >
                      Pay {formatINR(remaining)}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Payment Section: QR Code + Submit Rent Payment Form */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-5 min-w-0">
            <UpiQrCard
              settings={settings}
              suggestedAmount={Number(amountPaid) || tenant.monthly_rent}
              tenantNote={`Room ${tenant.room_number} Rent ${selectedMonth}`}
            />
          </div>

          <div
            id="submit-payment-form"
            className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm min-w-0"
          >
            <div className="flex items-center gap-2.5 mb-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Submit Rent Payment</h2>
                <p className="text-xs text-slate-500">
                  Paid via UPI? Upload your screenshot for owner verification.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-month"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                  >
                    Rent Month &amp; Year
                  </label>
                  <select
                    id="pay-month"
                    value={selectedMonth}
                    onChange={(e) => handleMonthChange(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  >
                    {monthOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="pay-amount"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                  >
                    Amount Paid (₹)
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="pay-amount"
                      type="number"
                      min={1}
                      step="1"
                      required
                      value={amountPaid}
                      onChange={(e) => setAmountPaid(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-9 pr-3.5 py-2.5 text-base sm:text-sm font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="pay-date"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                  >
                    Payment Date
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pay-notes"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5"
                  >
                    Note / UPI Ref (Optional)
                  </label>
                  <input
                    id="pay-notes"
                    type="text"
                    placeholder="e.g. Paid via GPay"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
                  />
                </div>
              </div>

              {/* Upload Payment Screenshot */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
                  Payment Screenshot <span className="text-rose-500">*</span>
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                  className="hidden"
                  id="screenshot-upload"
                />

                {!previewUrl ? (
                  <label
                    htmlFor="screenshot-upload"
                    className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors cursor-pointer"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-xs border border-slate-200 text-indigo-600">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        Tap to upload payment screenshot
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        PNG, JPG, or WebP up to 8 MB
                      </p>
                    </div>
                  </label>
                ) : (
                  <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewUrl}
                      alt="Selected payment screenshot preview"
                      className="h-20 w-20 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-800 truncate">
                        {screenshotFile?.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {screenshotFile
                          ? `${(screenshotFile.size / 1024).toFixed(0)} KB`
                          : "Ready to upload"}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <label
                          htmlFor="screenshot-upload"
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                        >
                          Replace
                        </label>
                        <span className="text-slate-300">•</span>
                        <button
                          type="button"
                          onClick={clearSelectedFile}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {submitting ? "Uploading & Submitting..." : "Submit Payment for Verification"}
              </button>
            </form>
          </div>
        </section>

        {/* Payment History */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">Payment History</h2>
              <p className="text-xs text-slate-500">
                All rent statements and uploaded receipts for Room {tenant.room_number}
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {records.length} {records.length === 1 ? "Record" : "Records"}
            </span>
          </div>

          {records.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No rent records found yet. Submit your first payment above!
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="hidden md:table w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3.5 px-6">Month</th>
                      <th className="py-3.5 px-4">Rent Amount</th>
                      <th className="py-3.5 px-4">Paid Amount</th>
                      <th className="py-3.5 px-4">Payment Date</th>
                      <th className="py-3.5 px-4">Screenshot</th>
                      <th className="py-3.5 px-6 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {records.map((rec) => {
                      const totalRent =
                        Number(rec.rent_amount) + Number(rec.extra_charges || 0);
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-4 px-6">
                            <p className="font-semibold text-slate-900">
                              {formatMonthLabel(rec.month)}
                            </p>
                            {rec.notes && (
                              <p className="text-xs text-slate-500 mt-0.5">{rec.notes}</p>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <p className="font-semibold text-slate-900">
                              {formatINR(totalRent)}
                            </p>
                            {rec.extra_charges > 0 && (
                              <p className="text-[11px] text-slate-500">
                                Base {formatINR(rec.rent_amount)} +{" "}
                                {formatINR(rec.extra_charges)}{" "}
                                {rec.extra_notes ? `(${rec.extra_notes})` : "extra"}
                              </p>
                            )}
                          </td>
                          <td className="py-4 px-4 font-semibold text-slate-900">
                            {rec.paid_amount > 0 ? formatINR(rec.paid_amount) : "—"}
                          </td>
                          <td className="py-4 px-4 text-slate-600">
                            {formatDateDisplay(rec.payment_date)}
                          </td>
                          <td className="py-4 px-4">
                            {rec.screenshot_url ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openScreenshotModal({
                                    url: rec.screenshot_url!,
                                    title: `${formatMonthLabel(rec.month)} Payment`,
                                    subtitle: `${tenant.name} • Room ${tenant.room_number} • ${formatINR(
                                      rec.paid_amount
                                    )}`,
                                  })
                                }
                                className="group inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1 pr-2.5 hover:border-indigo-300 transition-colors cursor-pointer"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={rec.screenshot_url}
                                  alt="Receipt thumbnail"
                                  className="h-8 w-8 rounded object-cover"
                                />
                                <span className="text-xs font-medium text-indigo-600 group-hover:underline">
                                  View
                                </span>
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                <ImageIcon className="w-3.5 h-3.5" />
                                None
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="inline-flex items-center gap-2">
                              <StatusBadge status={rec.status} />
                              {(rec.status === "Due" || rec.status === "Rejected") && (
                                <button
                                  type="button"
                                  onClick={() => quickPayRecord(rec)}
                                  className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                                >
                                  Pay Now
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {records.map((rec) => {
                  const totalRent =
                    Number(rec.rent_amount) + Number(rec.extra_charges || 0);
                  return (
                    <div key={rec.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {formatMonthLabel(rec.month)}
                          </p>
                          <p className="text-xs text-slate-500">
                            Date: {formatDateDisplay(rec.payment_date)}
                          </p>
                        </div>
                        <StatusBadge status={rec.status} />
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                        <div>
                          <span className="text-slate-500 block">Rent Amount</span>
                          <span className="font-bold text-slate-900 text-sm">
                            {formatINR(totalRent)}
                          </span>
                          {rec.extra_charges > 0 && (
                            <span className="block text-[11px] text-slate-500">
                              +{formatINR(rec.extra_charges)} extra
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-500 block">Paid Amount</span>
                          <span className="font-bold text-slate-900 text-sm">
                            {rec.paid_amount > 0 ? formatINR(rec.paid_amount) : "—"}
                          </span>
                        </div>
                      </div>

                      {rec.notes && (
                        <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-1.5">
                          {rec.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {rec.screenshot_url ? (
                          <button
                            type="button"
                            onClick={() =>
                              openScreenshotModal({
                                url: rec.screenshot_url!,
                                title: `${formatMonthLabel(rec.month)} Payment`,
                                subtitle: `${tenant.name} • Room ${tenant.room_number}`,
                              })
                            }
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 cursor-pointer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={rec.screenshot_url}
                              alt="Receipt"
                              className="h-7 w-7 rounded object-cover"
                            />
                            View Screenshot
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">No screenshot</span>
                        )}

                        {(rec.status === "Due" || rec.status === "Rejected") && (
                          <button
                            type="button"
                            onClick={() => quickPayRecord(rec)}
                            className="min-h-[44px] rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                          >
                            Pay This Month
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      <ImageModal
        isOpen={Boolean(modalImage)}
        imageUrl={modalImage?.url || null}
        title={modalImage?.title}
        subtitle={modalImage?.subtitle}
        onClose={closeScreenshotModal}
      />
    </div>
  );
}
