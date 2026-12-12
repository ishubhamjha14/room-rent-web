import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { isAdminAuthenticated } from "@/lib/auth";
import {
  checkSupabaseSchemaReady,
  getSettings,
  getStorageMode,
  listRentRecords,
  listTenants,
} from "@/lib/db";
import { getCurrentMonth } from "@/lib/format";
import type { DashboardSummary, RentRecordWithTenant, Tenant } from "@/types";

export const dynamic = "force-dynamic";

export default async function AdminPage(props: {
  searchParams: Promise<{ tab?: string; tenant?: string }>;
}) {
  const session = await isAdminAuthenticated();
  if (!session.authenticated) {
    redirect("/");
  }

  const sp = await props.searchParams;
  const rawTab = sp?.tab;
  const initialTab =
    rawTab === "tenants" || rawTab === "ledger" || rawTab === "settings"
      ? rawTab
      : "payments";
  const initialTenantId = sp?.tenant || null;

  const schemaStatus = await checkSupabaseSchemaReady();

  let tenants: Tenant[] = [];
  let records: RentRecordWithTenant[] = [];
  const settings = await getSettings();

  if (schemaStatus.ready) {
    [tenants, records] = await Promise.all([listTenants(), listRentRecords()]);
  }

  const currentMonth = getCurrentMonth();

  const collectedThisMonth = records
    .filter((r) => r.month === currentMonth && r.status === "Paid / Verified")
    .reduce((sum, r) => sum + Number(r.paid_amount || 0), 0);

  const pendingCount = records.filter((r) => r.status === "Pending Verification").length;

  const totalDueAmount = records
    .filter((r) => r.status === "Due" || r.status === "Rejected")
    .reduce((sum, r) => {
      const expected = Number(r.rent_amount) + Number(r.extra_charges || 0);
      const remaining = Math.max(0, expected - Number(r.paid_amount || 0));
      return sum + remaining;
    }, 0);

  const summary: DashboardSummary = {
    totalTenants: tenants.length,
    collectedThisMonth,
    pendingCount,
    totalDueAmount,
    currentMonth,
  };

  return (
    <AdminDashboardClient
      initialSummary={summary}
      initialTenants={tenants}
      initialRecords={records}
      initialSettings={settings}
      mode={getStorageMode()}
      identity={session.identity}
      initialTab={initialTab}
      initialTenantId={initialTenantId}
      schemaError={schemaStatus.ready ? undefined : schemaStatus.error}
    />
  );
}
