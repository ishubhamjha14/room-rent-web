"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  DoorOpen,
  ExternalLink,
  Image as ImageIcon,
  Pencil,
  Phone,
  Plus,
  Trash2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import {
  formatDateDisplay,
  formatINR,
  formatMobileDisplay,
  formatMonthLabel,
} from "@/lib/format";
import { StatusBadge } from "../StatusBadge";
import type { RentRecordWithTenant, RentStatus, Tenant } from "@/types";

interface AdminTenantProfileProps {
  tenant: Tenant;
  records: RentRecordWithTenant[];
  actionBusyId: string | null;
  onBack: () => void;
  onEditTenant: (tenant: Tenant) => void;
  onAddDue: () => void;
  onEditRecord: (record: RentRecordWithTenant) => void;
  onUpdateStatus: (record: RentRecordWithTenant, nextStatus: RentStatus) => Promise<void>;
  onDeleteRecord: (recordId: string) => Promise<void>;
  onInspectRecord: (record: RentRecordWithTenant) => void;
}

export function AdminTenantProfile({
  tenant,
  records,
  actionBusyId,
  onBack,
  onEditTenant,
  onAddDue,
  onEditRecord,
  onUpdateStatus,
  onDeleteRecord,
  onInspectRecord,
}: AdminTenantProfileProps) {
  const totalDue = useMemo(() => {
    return records
      .filter((r) => r.status === "Due" || r.status === "Rejected")
      .reduce((sum, r) => {
        const expected = Number(r.rent_amount) + Number(r.extra_charges || 0);
        return sum + Math.max(0, expected - Number(r.paid_amount || 0));
      }, 0);
  }, [records]);

  const totalVerifiedPaid = useMemo(() => {
    return records
      .filter((r) => r.status === "Paid / Verified")
      .reduce((sum, r) => sum + Number(r.paid_amount || 0), 0);
  }, [records]);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Tenants
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/tenant/${tenant.mobile}`}
            target="_blank"
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Tenant Portal
          </Link>
          <button
            type="button"
            onClick={() => onEditTenant(tenant)}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit Info
          </button>
          <button
            type="button"
            onClick={onAddDue}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-rose-700 shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Due
          </button>
        </div>
      </div>

      {/* Tenant Details + Prominent Current Due Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white text-lg sm:text-xl font-bold shadow-sm">
              {tenant.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 break-words">
                  {tenant.name}
                </h2>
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
                  Move-in {formatDateDisplay(tenant.joining_date)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Base Monthly Rent
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-slate-900">
                {formatINR(tenant.monthly_rent)}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                Total Paid
              </p>
              <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
                {formatINR(totalVerifiedPaid)}
              </p>
            </div>

            <div
              className={`rounded-xl border px-4 py-3 min-w-0 ${
                totalDue > 0
                  ? "border-rose-300 bg-rose-50 ring-1 ring-rose-200"
                  : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <p
                className={`text-[11px] font-semibold uppercase tracking-wider ${
                  totalDue > 0 ? "text-rose-700" : "text-emerald-700"
                }`}
              >
                Total Current Due
              </p>
              <p
                className={`mt-0.5 text-xl font-extrabold flex items-center gap-1.5 ${
                  totalDue > 0 ? "text-rose-700" : "text-emerald-700"
                }`}
              >
                {totalDue > 0 ? (
                  <>
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {formatINR(totalDue)}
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

      {/* Complete Month-by-Month Payment & Due History */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Payment &amp; Due History
            </h3>
            <p className="text-xs text-slate-500">
              Complete ledger for {tenant.name} (Room {tenant.room_number})
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {records.length} {records.length === 1 ? "Entry" : "Entries"}
          </span>
        </div>

        {records.length === 0 ? (
          <div className="p-8 sm:p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">
              No rent or due entries recorded for {tenant.name} yet.
            </p>
            <button
              type="button"
              onClick={onAddDue}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add First Due Entry
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="hidden md:table w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">Month</th>
                    <th className="py-3.5 px-4">Rent / Due</th>
                    <th className="py-3.5 px-4">Paid &amp; Date</th>
                    <th className="py-3.5 px-4">Screenshot</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {records.map((rec) => {
                    const totalExpected =
                      Number(rec.rent_amount) + Number(rec.extra_charges || 0);
                    const busy = actionBusyId === rec.id;

                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-4 px-5">
                          <p className="font-semibold text-slate-900">
                            {formatMonthLabel(rec.month)}
                          </p>
                          {(rec.notes || rec.extra_notes) && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {rec.notes || rec.extra_notes}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <p className="font-semibold text-slate-900">
                            {formatINR(totalExpected)}
                          </p>
                          {rec.extra_charges > 0 && (
                            <p className="text-[11px] text-slate-500">
                              +{formatINR(rec.extra_charges)}{" "}
                              {rec.extra_notes || "extra"}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <p className="font-semibold text-slate-900">
                            {rec.paid_amount > 0 ? formatINR(rec.paid_amount) : "—"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDateDisplay(rec.payment_date)}
                          </p>
                        </td>
                        <td className="py-4 px-4">
                          {rec.screenshot_url ? (
                            <button
                              type="button"
                              onClick={() => onInspectRecord(rec)}
                              className="group inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1 pr-2.5 hover:border-indigo-300 cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={rec.screenshot_url}
                                alt="Receipt thumbnail"
                                className="h-8 w-8 rounded object-cover"
                              />
                              <span className="text-xs font-semibold text-indigo-600 group-hover:underline">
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
                        <td className="py-4 px-4">
                          <StatusBadge status={rec.status} />
                        </td>
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {rec.status === "Pending Verification" && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => onUpdateStatus(rec, "Paid / Verified")}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => onUpdateStatus(rec, "Rejected")}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              </>
                            )}
                            {(rec.status === "Due" || rec.status === "Rejected") && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onUpdateStatus(rec, "Paid / Verified")}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Mark Paid
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onEditRecord(rec)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onDeleteRecord(rec.id)}
                              title="Delete entry"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
                const totalExpected =
                  Number(rec.rent_amount) + Number(rec.extra_charges || 0);
                const busy = actionBusyId === rec.id;

                return (
                  <div key={rec.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {formatMonthLabel(rec.month)}
                        </p>
                        {(rec.notes || rec.extra_notes) && (
                          <p className="text-xs text-slate-500 mt-0.5 break-words">
                            {rec.notes || rec.extra_notes}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0">
                        <StatusBadge status={rec.status} />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">Rent / Due</span>
                        <span className="font-bold text-slate-900">
                          {formatINR(totalExpected)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Paid</span>
                        <span className="font-bold text-slate-900">
                          {rec.paid_amount > 0 ? formatINR(rec.paid_amount) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Date</span>
                        <span className="font-medium text-slate-800">
                          {formatDateDisplay(rec.payment_date)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {rec.screenshot_url ? (
                        <button
                          type="button"
                          onClick={() => onInspectRecord(rec)}
                          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={rec.screenshot_url}
                            alt="Receipt"
                            className="h-7 w-7 rounded object-cover"
                          />
                          Inspect
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">No screenshot</span>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        {rec.status === "Pending Verification" && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onUpdateStatus(rec, "Paid / Verified")}
                              className="min-h-[44px] rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onUpdateStatus(rec, "Rejected")}
                              className="min-h-[44px] rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {(rec.status === "Due" || rec.status === "Rejected") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onUpdateStatus(rec, "Paid / Verified")}
                            className="min-h-[44px] rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onEditRecord(rec)}
                          className="min-h-[44px] rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onDeleteRecord(rec.id)}
                          aria-label="Delete entry"
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
