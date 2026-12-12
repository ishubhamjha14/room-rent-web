"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, UserPlus, Save, Trash2, ArrowLeft, IndianRupee } from "lucide-react";
import { getCurrentMonth, getMonthOptions, getTodayDate, normalizeMobile } from "@/lib/format";
import type { RentRecordWithTenant, RentStatus, Tenant } from "@/types";

interface TenantFormModalProps {
  isOpen: boolean;
  editingTenant: Tenant | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

export function TenantFormModal({
  isOpen,
  editingTenant,
  onClose,
  onSaved,
  showToast,
}: TenantFormModalProps) {
  const [name, setName] = useState(editingTenant?.name || "");
  const [mobile, setMobile] = useState(editingTenant?.mobile || "");
  const [roomNumber, setRoomNumber] = useState(editingTenant?.room_number || "");
  const [monthlyRent, setMonthlyRent] = useState(
    editingTenant ? String(editingTenant.monthly_rent) : ""
  );
  const [joiningDate, setJoiningDate] = useState(
    editingTenant?.joining_date || getTodayDate()
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedMobile = normalizeMobile(mobile);
    if (!/^[0-9]{10}$/.test(cleanedMobile)) {
      showToast("Please enter a valid 10-digit Indian mobile number.", "error");
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingTenant
        ? `/api/admin/tenants/${editingTenant.id}`
        : "/api/admin/tenants";
      const method = editingTenant ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          mobile: cleanedMobile,
          room_number: roomNumber.trim(),
          monthly_rent: Number(monthlyRent),
          joining_date: joiningDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save tenant.");

      showToast(
        editingTenant ? "Tenant details updated." : "New tenant added successfully.",
        "success"
      );
      await onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save tenant.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 sm:px-5 py-3 sticky top-0 bg-white z-10">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <UserPlus className="w-4 h-4 text-indigo-600 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {editingTenant ? "Edit Tenant" : "Add New Tenant"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Aarav Mehta"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                10-Digit Mobile
              </label>
              <div className="flex min-h-[44px] rounded-xl border border-slate-300 overflow-hidden focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20">
                <span className="bg-slate-50 border-r border-slate-200 px-2.5 flex items-center text-xs font-semibold text-slate-600">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="w-full px-3 py-2.5 text-base sm:text-sm focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Room Number
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 101"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Monthly Rent (₹)
              </label>
              <input
                type="number"
                required
                min={0}
                step={1}
                placeholder="8500"
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Move-in Date
              </label>
              <input
                type="date"
                required
                value={joiningDate}
                onChange={(e) => setJoiningDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : editingTenant ? "Update Tenant" : "Add Tenant"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteConfirmModalProps {
  tenant: Tenant | null;
  onClose: () => void;
  onConfirm: (tenant: Tenant) => Promise<void>;
  loading: boolean;
}

export function DeleteConfirmModal({
  tenant,
  onClose,
  onConfirm,
  loading,
}: DeleteConfirmModalProps) {
  useEffect(() => {
    if (!tenant) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [tenant, onClose]);

  if (!tenant) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-[95vw] max-w-sm max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <Trash2 className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        </div>
        <h3 className="text-base font-bold text-slate-900">Delete Tenant?</h3>
        <p className="mt-1.5 text-sm text-slate-600">
          Remove <span className="font-semibold text-slate-900">{tenant.name}</span> (Room{" "}
          {tenant.room_number}) and all their associated rent records? This cannot be undone.
        </p>

        <div className="mt-5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => onConfirm(tenant)}
            className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DueFormModalProps {
  isOpen: boolean;
  tenant: Tenant;
  editingRecord: RentRecordWithTenant | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

const DUE_REASON_PRESETS = ["Monthly Rent", "Electricity Bill", "Previous Balance"];

export function DueFormModal({
  isOpen,
  tenant,
  editingRecord,
  onClose,
  onSaved,
  showToast,
}: DueFormModalProps) {
  const monthOptions = useMemo(() => getMonthOptions(12, 3), []);

  const [month, setMonth] = useState(editingRecord?.month || getCurrentMonth());
  const [amount, setAmount] = useState(() =>
    editingRecord
      ? String(Number(editingRecord.rent_amount) + Number(editingRecord.extra_charges || 0))
      : String(tenant.monthly_rent)
  );
  const [notes, setNotes] = useState(
    editingRecord ? editingRecord.notes || editingRecord.extra_notes || "" : "Monthly Rent"
  );
  const [status, setStatus] = useState<RentStatus>(editingRecord?.status || "Due");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      showToast("Please enter a valid due amount (₹).", "error");
      return;
    }

    setSaving(true);
    try {
      if (editingRecord) {
        const res = await fetch(`/api/admin/records/${editingRecord.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            month,
            rent_amount: numericAmount,
            extra_charges: 0,
            extra_notes: null,
            notes: notes.trim() || null,
            status,
            ...(status === "Due" ? { paid_amount: 0, payment_date: null } : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update due entry.");
        showToast("Due entry updated successfully.", "success");
      } else {
        const res = await fetch("/api/admin/records", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenant_id: tenant.id,
            month,
            rent_amount: numericAmount,
            extra_charges: 0,
            paid_amount: 0,
            status: "Due",
            notes: notes.trim() || "Monthly Rent",
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to add due entry.");
        showToast("Due amount added to tenant ledger.", "success");
      }

      await onSaved();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save due entry.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 sm:px-5 py-3 sticky top-0 bg-white z-10">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <IndianRupee className="w-4 h-4 text-rose-600 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {editingRecord ? "Edit Due Entry" : "Add Due Amount"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
            Tenant:{" "}
            <span className="font-semibold text-slate-900">
              {tenant.name} (Room {tenant.room_number})
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Month &amp; Year
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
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
                Due Amount (₹)
              </label>
              <input
                type="number"
                required
                min={0}
                step={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm font-semibold focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Reason / Note (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Monthly Rent, Electricity Bill, Previous Balance"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DUE_REASON_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNotes(preset)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                    notes === preset
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Status
            </label>
            {editingRecord ? (
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RentStatus)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm font-medium text-slate-900 focus:border-indigo-600 focus:outline-none"
              >
                <option value="Due">Due / Unpaid</option>
                <option value="Paid / Verified">Paid / Verified</option>
                <option value="Pending Verification">Pending Verification</option>
                <option value="Rejected">Rejected</option>
              </select>
            ) : (
              <div className="min-h-[44px] flex items-center rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700">
                Due / Unpaid
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : editingRecord ? "Update Entry" : "Save Due Entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
