"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Users,
  IndianRupee,
  Clock,
  AlertTriangle,
  LogOut,
  CheckCircle2,
  XCircle,
  Search,
  Filter,
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  QrCode,
  CalendarPlus,
  Receipt,
  Image as ImageIcon,
  Home,
  ChevronRight,
} from "lucide-react";
import {
  formatDateDisplay,
  formatINR,
  formatMobileDisplay,
  formatMonthLabel,
} from "@/lib/format";
import { StatusBadge } from "./StatusBadge";
import { ImageModal } from "./ImageModal";
import { useToast } from "./ToastProvider";
import {
  DeleteConfirmModal,
  DueFormModal,
  TenantFormModal,
} from "./admin/AdminModals";
import { AdminTenantProfile } from "./admin/AdminTenantProfile";
import { LedgerForms } from "./admin/LedgerForms";
import { QrSettingsPanel } from "./admin/QrSettingsPanel";
import type {
  AppSettings,
  DashboardSummary,
  RentRecordWithTenant,
  RentStatus,
  Tenant,
} from "@/types";

interface AdminDashboardClientProps {
  initialSummary: DashboardSummary;
  initialTenants: Tenant[];
  initialRecords: RentRecordWithTenant[];
  initialSettings: AppSettings;
  mode: "supabase" | "local";
  identity?: string;
  initialTab?: ActiveTab;
  initialTenantId?: string | null;
  schemaError?: string;
}

type ActiveTab = "payments" | "tenants" | "ledger" | "settings";
const VALID_TABS: ActiveTab[] = ["payments", "tenants", "ledger", "settings"];

export function AdminDashboardClient({
  initialSummary,
  initialTenants,
  initialRecords,
  initialSettings,
  mode,
  identity,
  initialTab = "payments",
  initialTenantId = null,
  schemaError,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<DashboardSummary>(initialSummary);
  const [tenants, setTenants] = useState<Tenant[]>(initialTenants);
  const [records, setRecords] = useState<RentRecordWithTenant[]>(initialRecords);
  const [settings, setSettings] = useState<AppSettings>(initialSettings);

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    initialTenantId ? "tenants" : initialTab
  );
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(initialTenantId);

  // Payment Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [monthFilter, setMonthFilter] = useState("ALL");
  const [roomFilter, setRoomFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Tenant CRUD & Due Modals
  const [tenantModalOpen, setTenantModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [deletingTenant, setDeletingTenant] = useState<Tenant | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [dueModalOpen, setDueModalOpen] = useState(false);
  const [editingDueRecord, setEditingDueRecord] = useState<RentRecordWithTenant | null>(null);

  // Verification / Image Modal
  const [inspectRecord, setInspectRecord] = useState<RentRecordWithTenant | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state?.__rentAdmin as
        | {
            tab?: ActiveTab;
            tenantId?: string | null;
            modal?: string | null;
            statusFilter?: string;
          }
        | undefined;
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get("tab") as ActiveTab | null;
      const urlTenant = params.get("tenant");

      const nextTenantId = state !== undefined ? state.tenantId ?? null : urlTenant;
      const nextTab =
        state?.tab ||
        (urlTab && VALID_TABS.includes(urlTab) ? urlTab : nextTenantId ? "tenants" : initialTab);
      const nextModal = state?.modal ?? null;

      setActiveTab(nextTab);
      setSelectedTenantId(nextTenantId);

      if (state?.statusFilter !== undefined) {
        setStatusFilter(state.statusFilter);
      } else if (!state) {
        setStatusFilter("ALL");
      }

      if (nextModal !== "tenant-form") setTenantModalOpen(false);
      if (nextModal !== "delete-tenant") setDeletingTenant(null);
      if (nextModal !== "screenshot") setInspectRecord(null);
      if (nextModal !== "due-form") {
        setDueModalOpen(false);
        setEditingDueRecord(null);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [initialTab]);

  const pushAdminHistory = useCallback(
    (
      nextTab: ActiveTab,
      nextModal: string | null = null,
      nextStatus?: string,
      nextTenantId?: string | null
    ) => {
      const resolvedTenantId =
        nextTenantId !== undefined ? nextTenantId : selectedTenantId;
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextTab);
      if (resolvedTenantId && nextTab === "tenants") {
        url.searchParams.set("tenant", resolvedTenantId);
      } else {
        url.searchParams.delete("tenant");
      }
      if (nextModal) url.searchParams.set("modal", nextModal);
      else url.searchParams.delete("modal");

      window.history.pushState(
        {
          __rentAdmin: {
            tab: nextTab,
            tenantId: nextTab === "tenants" ? resolvedTenantId : null,
            modal: nextModal,
            statusFilter: nextStatus ?? statusFilter,
          },
        },
        "",
        `${url.pathname}${url.search}`
      );
    },
    [selectedTenantId, statusFilter]
  );

  const navigateTab = useCallback(
    (nextTab: ActiveTab, nextStatus?: string) => {
      const statusChanged = nextStatus !== undefined && nextStatus !== statusFilter;
      const clearingTenant = nextTab === "tenants" && selectedTenantId !== null;
      if (nextTab === activeTab && !statusChanged && !clearingTenant) return;
      setActiveTab(nextTab);
      setSelectedTenantId(null);
      if (nextStatus !== undefined) setStatusFilter(nextStatus);
      pushAdminHistory(nextTab, null, nextStatus, null);
    },
    [activeTab, statusFilter, selectedTenantId, pushAdminHistory]
  );

  const openTenantProfile = useCallback(
    (tenant: Tenant) => {
      setActiveTab("tenants");
      setSelectedTenantId(tenant.id);
      pushAdminHistory("tenants", null, undefined, tenant.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [pushAdminHistory]
  );

  const closeTenantProfile = useCallback(() => {
    if (window.history.state?.__rentAdmin?.tenantId) {
      window.history.back();
    } else {
      setSelectedTenantId(null);
      const url = new URL(window.location.href);
      url.searchParams.delete("tenant");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}`);
    }
  }, []);

  const openTenantModal = useCallback(
    (tenant: Tenant | null) => {
      setEditingTenant(tenant);
      setTenantModalOpen(true);
      pushAdminHistory(activeTab, "tenant-form");
    },
    [activeTab, pushAdminHistory]
  );

  const closeTenantModal = useCallback(() => {
    if (window.history.state?.__rentAdmin?.modal === "tenant-form") {
      window.history.back();
    } else {
      setTenantModalOpen(false);
    }
  }, []);

  const openDeleteModal = useCallback(
    (tenant: Tenant) => {
      setDeletingTenant(tenant);
      pushAdminHistory(activeTab, "delete-tenant");
    },
    [activeTab, pushAdminHistory]
  );

  const closeDeleteModal = useCallback(() => {
    if (window.history.state?.__rentAdmin?.modal === "delete-tenant") {
      window.history.back();
    } else {
      setDeletingTenant(null);
    }
  }, []);

  const openInspectModal = useCallback(
    (rec: RentRecordWithTenant) => {
      setInspectRecord(rec);
      pushAdminHistory(activeTab, "screenshot");
    },
    [activeTab, pushAdminHistory]
  );

  const closeInspectModal = useCallback(() => {
    if (window.history.state?.__rentAdmin?.modal === "screenshot") {
      window.history.back();
    } else {
      setInspectRecord(null);
    }
  }, []);

  const openDueModal = useCallback(
    (rec: RentRecordWithTenant | null) => {
      setEditingDueRecord(rec);
      setDueModalOpen(true);
      pushAdminHistory(activeTab, "due-form");
    },
    [activeTab, pushAdminHistory]
  );

  const closeDueModal = useCallback(() => {
    if (window.history.state?.__rentAdmin?.modal === "due-form") {
      window.history.back();
    } else {
      setDueModalOpen(false);
      setEditingDueRecord(null);
    }
  }, []);

  const handleHeaderBack = useCallback(() => {
    if (dueModalOpen) {
      closeDueModal();
      return;
    }
    if (tenantModalOpen) {
      closeTenantModal();
      return;
    }
    if (deletingTenant) {
      closeDeleteModal();
      return;
    }
    if (inspectRecord) {
      closeInspectModal();
      return;
    }
    if (selectedTenantId) {
      closeTenantProfile();
      return;
    }
    if (window.history.state?.__rentAdmin) {
      window.history.back();
      return;
    }
    router.push("/");
  }, [
    dueModalOpen,
    tenantModalOpen,
    deletingTenant,
    inspectRecord,
    selectedTenantId,
    closeDueModal,
    closeTenantModal,
    closeDeleteModal,
    closeInspectModal,
    closeTenantProfile,
    router,
  ]);

  const refreshAll = async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.status === 401) {
      router.push("/");
      return;
    }
    if (!res.ok) return;
    const data = await res.json();
    setSummary(data.summary);
    setTenants(data.tenants);
    setRecords(data.records);
    setSettings(data.settings);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/login", { method: "DELETE" });
    showToast("Logged out of Owner Dashboard", "info");
    router.push("/");
    router.refresh();
  };

  const handleUpdateRecordStatus = async (
    record: RentRecordWithTenant,
    nextStatus: RentStatus
  ) => {
    setActionBusyId(record.id);
    try {
      const res = await fetch(`/api/admin/records/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");

      const toastMsg =
        nextStatus === "Paid / Verified"
          ? "Payment verified & marked as Paid!"
          : nextStatus === "Rejected"
          ? "Payment submission rejected."
          : `Status updated to ${nextStatus}.`;
      showToast(toastMsg, nextStatus === "Rejected" ? "info" : "success");

      if (inspectRecord?.id === record.id) {
        closeInspectModal();
      }
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not update status.", "error");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    setActionBusyId(recordId);
    try {
      const res = await fetch(`/api/admin/records/${recordId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete record.");
      showToast("Rent record deleted.", "info");
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed.", "error");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmDeleteTenant = async (tenant: Tenant) => {
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/admin/tenants/${tenant.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete tenant.");
      showToast(`Removed ${tenant.name} (Room ${tenant.room_number}).`, "info");
      closeDeleteModal();
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed.", "error");
    } finally {
      setDeleteLoading(false);
    }
  };

  const availableMonths = useMemo(() => {
    const set = new Set<string>([summary.currentMonth]);
    records.forEach((r) => set.add(r.month));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [records, summary.currentMonth]);

  const availableRooms = useMemo(() => {
    const set = new Set<string>();
    tenants.forEach((t) => set.add(t.room_number));
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [tenants]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (monthFilter !== "ALL" && r.month !== monthFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (roomFilter !== "ALL" && r.tenant?.room_number !== roomFilter) return false;
      if (q) {
        const nameMatch = r.tenant?.name.toLowerCase().includes(q);
        const mobileMatch = r.tenant?.mobile.includes(q);
        const roomMatch = r.tenant?.room_number.toLowerCase().includes(q);
        if (!nameMatch && !mobileMatch && !roomMatch) return false;
      }
      return true;
    });
  }, [records, monthFilter, statusFilter, roomFilter, searchQuery]);

  const filteredTenants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tenants;
    return tenants.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.mobile.includes(q) ||
        t.room_number.toLowerCase().includes(q)
    );
  }, [tenants, searchQuery]);

  const dueByTenantId = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of records) {
      if (r.status === "Due" || r.status === "Rejected") {
        const expected = Number(r.rent_amount) + Number(r.extra_charges || 0);
        const remaining = Math.max(0, expected - Number(r.paid_amount || 0));
        map.set(r.tenant_id, (map.get(r.tenant_id) || 0) + remaining);
      }
    }
    return map;
  }, [records]);

  const selectedTenant = useMemo(() => {
    if (!selectedTenantId) return null;
    return tenants.find((t) => t.id === selectedTenantId) || null;
  }, [tenants, selectedTenantId]);

  const selectedTenantRecords = useMemo(() => {
    if (!selectedTenant) return [];
    return records.filter((r) => r.tenant_id === selectedTenant.id);
  }, [records, selectedTenant]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2.5">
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
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {settings.property_name}
                </p>
                <span
                  className={`hidden sm:inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                    mode === "supabase"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-indigo-50 text-indigo-700"
                  }`}
                >
                  {mode === "supabase" ? "Supabase" : "Local Mode"}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Owner Dashboard {identity ? `• ${identity}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Home className="w-4 h-4" />
              <span className="hidden sm:inline">Portal Home</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
        {schemaError && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 text-sm text-amber-950">
            <p className="font-bold">Supabase Tables Not Initialized Yet</p>
            <p className="mt-1 text-xs sm:text-sm text-amber-900">
              Run <code className="font-mono font-semibold">supabase/schema.sql</code> in your
              Supabase SQL Editor to create the <code className="font-mono">tenants</code>,{" "}
              <code className="font-mono">rent_records</code>,{" "}
              <code className="font-mono">settings</code> tables and the{" "}
              <code className="font-mono">rent-uploads</code> storage bucket, then refresh this
              page. ({schemaError})
            </p>
          </div>
        )}

        {/* 4 Overview KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Rooms / Tenants
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">
              {summary.totalTenants}
            </p>
            <p className="mt-1 text-xs text-slate-500">Active registered tenants</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Collected This Month
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-700">
              {formatINR(summary.collectedThisMonth)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Verified for {formatMonthLabel(summary.currentMonth)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigateTab("payments", "Pending Verification")}
            className="text-left rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-xs hover:bg-amber-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                Pending Verifications
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-amber-900">
              {summary.pendingCount}
            </p>
            <p className="mt-1 text-xs font-medium text-amber-700">
              Click to review screenshots →
            </p>
          </button>

          <button
            type="button"
            onClick={() => navigateTab("payments", "Due")}
            className="text-left rounded-2xl border border-rose-200 bg-rose-50/40 p-5 shadow-xs hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-800">
                Total Due Amount
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-rose-700">
              {formatINR(summary.totalDueAmount)}
            </p>
            <p className="mt-1 text-xs font-medium text-rose-700">
              Across unpaid &amp; due entries →
            </p>
          </button>
        </section>

        {/* Navigation Tabs */}
        <nav className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => navigateTab("payments")}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "payments"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Receipt className="w-4 h-4 shrink-0" />
            Payments &amp; Verifications
            {summary.pendingCount > 0 && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  activeTab === "payments"
                    ? "bg-white text-indigo-700"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {summary.pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateTab("tenants")}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "tenants"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            Tenants ({tenants.length})
          </button>

          <button
            type="button"
            onClick={() => navigateTab("ledger")}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "ledger"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <CalendarPlus className="w-4 h-4 shrink-0" />
            Monthly Rent &amp; Ledger
          </button>

          <button
            type="button"
            onClick={() => navigateTab("settings")}
            className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "settings"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" />
            UPI QR &amp; Settings
          </button>
        </nav>

        {/* TAB 1: PAYMENT VERIFICATION & HISTORY (MASTER VIEW) */}
        {activeTab === "payments" && (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {/* Filter Bar */}
            <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Master Payment Verification &amp; History
                  </h2>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  Showing {filteredRecords.length} of {records.length} records
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search name, room, mobile..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-base sm:text-sm focus:border-indigo-600 focus:outline-none"
                  />
                </div>

                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm font-medium text-slate-800 focus:border-indigo-600 focus:outline-none"
                >
                  <option value="ALL">All Months</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>

                <select
                  value={roomFilter}
                  onChange={(e) => setRoomFilter(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm font-medium text-slate-800 focus:border-indigo-600 focus:outline-none"
                >
                  <option value="ALL">All Rooms</option>
                  {availableRooms.map((rm) => (
                    <option key={rm} value={rm}>
                      Room {rm}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base sm:text-sm font-medium text-slate-800 focus:border-indigo-600 focus:outline-none"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Pending Verification">Pending Verification</option>
                  <option value="Paid / Verified">Paid / Verified</option>
                  <option value="Due">Due</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No rent records match your current filters.
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="hidden md:table w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-5">Tenant &amp; Room</th>
                        <th className="py-3.5 px-4">Month</th>
                        <th className="py-3.5 px-4">Total Rent</th>
                        <th className="py-3.5 px-4">Paid &amp; Date</th>
                        <th className="py-3.5 px-4">Screenshot</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredRecords.map((rec) => {
                        const totalExpected =
                          Number(rec.rent_amount) + Number(rec.extra_charges || 0);
                        const busy = actionBusyId === rec.id;

                        return (
                          <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-4 px-5">
                              <div className="flex items-center gap-2.5">
                                <span className="inline-flex h-8 min-w-[2.5rem] items-center justify-center rounded-lg bg-indigo-50 px-2 text-xs font-bold text-indigo-700">
                                  {rec.tenant?.room_number || "—"}
                                </span>
                                <div>
                                  <p className="font-semibold text-slate-900">
                                    {rec.tenant?.name || "Unknown Tenant"}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {rec.tenant
                                      ? formatMobileDisplay(rec.tenant.mobile)
                                      : ""}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <p className="font-medium text-slate-900">
                                {formatMonthLabel(rec.month)}
                              </p>
                              {rec.notes && (
                                <p className="text-xs text-slate-500 truncate max-w-[160px]">
                                  {rec.notes}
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
                                  onClick={() => openInspectModal(rec)}
                                  className="group inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1 pr-2.5 hover:border-indigo-300 cursor-pointer"
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={rec.screenshot_url}
                                    alt="Receipt thumbnail"
                                    className="h-9 w-9 rounded object-cover"
                                  />
                                  <span className="text-xs font-semibold text-indigo-600 group-hover:underline">
                                    Inspect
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
                                      onClick={() =>
                                        handleUpdateRecordStatus(rec, "Paid / Verified")
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Approve
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleUpdateRecordStatus(rec, "Rejected")}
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
                                    onClick={() =>
                                      handleUpdateRecordStatus(rec, "Paid / Verified")
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Mark Paid
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteRecord(rec.id)}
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
                  {filteredRecords.map((rec) => {
                    const totalExpected =
                      Number(rec.rent_amount) + Number(rec.extra_charges || 0);
                    const busy = actionBusyId === rec.id;

                    return (
                      <div key={rec.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="inline-flex h-9 min-w-[2.5rem] shrink-0 items-center justify-center rounded-xl bg-indigo-50 px-2 text-xs font-bold text-indigo-700">
                              Rm {rec.tenant?.room_number || "—"}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 truncate">
                                {rec.tenant?.name || "Unknown Tenant"}
                              </p>
                              <p className="text-xs text-slate-500">
                                {formatMonthLabel(rec.month)}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0">
                            <StatusBadge status={rec.status} />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                          <div className="min-w-0">
                            <span className="text-slate-500 block">Rent</span>
                            <span className="font-bold text-slate-900">
                              {formatINR(totalExpected)}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-slate-500 block">Paid</span>
                            <span className="font-bold text-slate-900">
                              {rec.paid_amount > 0 ? formatINR(rec.paid_amount) : "—"}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-slate-500 block">Date</span>
                            <span className="font-medium text-slate-800">
                              {formatDateDisplay(rec.payment_date)}
                            </span>
                          </div>
                        </div>

                        {(rec.extra_charges > 0 || rec.notes) && (
                          <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-1.5 break-words">
                            {rec.extra_charges > 0 && (
                              <span className="font-medium">
                                +{formatINR(rec.extra_charges)}{" "}
                                {rec.extra_notes || "extra"}
                                {rec.notes ? " • " : ""}
                              </span>
                            )}
                            {rec.notes}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {rec.screenshot_url ? (
                            <button
                              type="button"
                              onClick={() => openInspectModal(rec)}
                              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-600 cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={rec.screenshot_url}
                                alt="Receipt"
                                className="h-7 w-7 rounded object-cover"
                              />
                              Inspect Screenshot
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
                                  onClick={() =>
                                    handleUpdateRecordStatus(rec, "Paid / Verified")
                                  }
                                  className="min-h-[44px] rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleUpdateRecordStatus(rec, "Rejected")}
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
                                onClick={() =>
                                  handleUpdateRecordStatus(rec, "Paid / Verified")
                                }
                                className="min-h-[44px] rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 cursor-pointer"
                              >
                                Mark Paid
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteRecord(rec.id)}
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
        )}

        {/* TAB 2: TENANT MANAGEMENT (CRUD & DEDICATED TENANT PROFILE) */}
        {activeTab === "tenants" && selectedTenant && (
          <AdminTenantProfile
            tenant={selectedTenant}
            records={selectedTenantRecords}
            actionBusyId={actionBusyId}
            onBack={closeTenantProfile}
            onEditTenant={(t) => openTenantModal(t)}
            onAddDue={() => openDueModal(null)}
            onEditRecord={(rec) => openDueModal(rec)}
            onUpdateStatus={handleUpdateRecordStatus}
            onDeleteRecord={handleDeleteRecord}
            onInspectRecord={openInspectModal}
          />
        )}

        {activeTab === "tenants" && !selectedTenant && (
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Tenant Directory &amp; Rooms
                </h2>
                <p className="text-xs text-slate-500">
                  Tap any tenant to open their full profile and add or manage due amounts.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
                <div className="relative w-full sm:w-56">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter tenants..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-base sm:text-sm focus:border-indigo-600 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => openTenantModal(null)}
                  className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Add Tenant
                </button>
              </div>
            </div>

            {filteredTenants.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No tenants found. Click &ldquo;Add Tenant&rdquo; to register your first room
                occupant.
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="hidden md:table w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-6">Room</th>
                        <th className="py-3.5 px-4">Tenant Name</th>
                        <th className="py-3.5 px-4">Mobile Number</th>
                        <th className="py-3.5 px-4">Monthly Rent</th>
                        <th className="py-3.5 px-4">Current Due</th>
                        <th className="py-3.5 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredTenants.map((t) => {
                        const tenantDue = dueByTenantId.get(t.id) || 0;
                        return (
                          <tr
                            key={t.id}
                            onClick={() => openTenantProfile(t)}
                            className="hover:bg-indigo-50/40 transition-colors cursor-pointer"
                          >
                            <td className="py-4 px-6">
                              <span className="inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                                Room {t.room_number}
                              </span>
                            </td>
                            <td className="py-4 px-4">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 hover:text-indigo-700">
                                {t.name}
                                <ChevronRight className="w-4 h-4 text-slate-400" />
                              </span>
                            </td>
                            <td className="py-4 px-4 font-mono text-xs text-slate-700">
                              {formatMobileDisplay(t.mobile)}
                            </td>
                            <td className="py-4 px-4 font-semibold text-slate-900">
                              {formatINR(t.monthly_rent)}
                            </td>
                            <td className="py-4 px-4">
                              {tenantDue > 0 ? (
                                <span className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 ring-1 ring-rose-600/20">
                                  {formatINR(tenantDue)} Due
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                                  ₹0
                                </span>
                              )}
                            </td>
                            <td
                              className="py-4 px-6 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openTenantProfile(t)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                                >
                                  Profile / Due
                                </button>
                                <Link
                                  href={`/tenant/${t.mobile}`}
                                  target="_blank"
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  Portal
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => openTenantModal(t)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openDeleteModal(t)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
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
                  {filteredTenants.map((t) => {
                    const tenantDue = dueByTenantId.get(t.id) || 0;
                    return (
                      <div
                        key={t.id}
                        onClick={() => openTenantProfile(t)}
                        className="p-4 space-y-3 active:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className="inline-flex rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                                Room {t.room_number}
                              </span>
                              {tenantDue > 0 ? (
                                <span className="inline-flex rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                  {formatINR(tenantDue)} Due
                                </span>
                              ) : (
                                <span className="inline-flex rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  Cleared
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-bold text-slate-900 flex items-center gap-1">
                              {t.name}
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </p>
                            <p className="text-xs text-slate-600">
                              {formatMobileDisplay(t.mobile)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-extrabold text-slate-900">
                              {formatINR(t.monthly_rent)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Joined {formatDateDisplay(t.joining_date)}
                            </p>
                          </div>
                        </div>

                        <div
                          className="flex flex-wrap items-center justify-end gap-2 pt-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openTenantProfile(t)}
                            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                          >
                            Manage Due
                          </button>
                          <Link
                            href={`/tenant/${t.mobile}`}
                            target="_blank"
                            className="min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700"
                          >
                            Portal
                          </Link>
                          <button
                            type="button"
                            onClick={() => openTenantModal(t)}
                            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(t)}
                            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 3: MONTHLY RENT & LEDGER MANAGEMENT */}
        {activeTab === "ledger" && (
          <LedgerForms tenants={tenants} onCreated={refreshAll} showToast={showToast} />
        )}

        {/* TAB 4: QR CODE & PROPERTY SETTINGS */}
        {activeTab === "settings" && (
          <QrSettingsPanel
            settings={settings}
            onUpdated={refreshAll}
            showToast={showToast}
          />
        )}
      </main>

      {/* Modals */}
      {tenantModalOpen && (
        <TenantFormModal
          key={editingTenant?.id || "new-tenant"}
          isOpen={tenantModalOpen}
          editingTenant={editingTenant}
          onClose={closeTenantModal}
          onSaved={refreshAll}
          showToast={showToast}
        />
      )}

      {dueModalOpen && selectedTenant && (
        <DueFormModal
          key={editingDueRecord?.id || "new-due"}
          isOpen={dueModalOpen}
          tenant={selectedTenant}
          editingRecord={editingDueRecord}
          onClose={closeDueModal}
          onSaved={refreshAll}
          showToast={showToast}
        />
      )}

      <DeleteConfirmModal
        tenant={deletingTenant}
        onClose={closeDeleteModal}
        onConfirm={handleConfirmDeleteTenant}
        loading={deleteLoading}
      />

      <ImageModal
        isOpen={Boolean(inspectRecord?.screenshot_url)}
        imageUrl={inspectRecord?.screenshot_url || null}
        title={
          inspectRecord
            ? `${inspectRecord.tenant?.name || "Tenant"} • Room ${
                inspectRecord.tenant?.room_number || "—"
              }`
            : "Payment Screenshot"
        }
        subtitle={
          inspectRecord
            ? `${formatMonthLabel(inspectRecord.month)} • Paid ${formatINR(
                inspectRecord.paid_amount
              )} • ${inspectRecord.status}`
            : undefined
        }
        onClose={closeInspectModal}
        onApprove={
          inspectRecord && inspectRecord.status !== "Paid / Verified"
            ? () => handleUpdateRecordStatus(inspectRecord, "Paid / Verified")
            : undefined
        }
        onReject={
          inspectRecord && inspectRecord.status === "Pending Verification"
            ? () => handleUpdateRecordStatus(inspectRecord, "Rejected")
            : undefined
        }
        actionLoading={Boolean(inspectRecord && actionBusyId === inspectRecord.id)}
      />
    </div>
  );
}
