import Link from "next/link";
import { AlertCircle, ArrowLeft, Building2 } from "lucide-react";
import { TenantPortalClient } from "@/components/TenantPortalClient";
import { getSettings, getTenantByMobile, listRentRecords } from "@/lib/db";
import { isValidIndianMobile, normalizeMobile } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TenantProfilePage(props: {
  params: Promise<{ mobile: string }>;
}) {
  const { mobile: rawMobile } = await props.params;
  const mobile = normalizeMobile(decodeURIComponent(rawMobile));

  const settings = await getSettings();
  const tenant = isValidIndianMobile(mobile) ? await getTenantByMobile(mobile) : null;

  if (!tenant) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-4xl px-4 min-h-16 py-2 flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Building2 className="w-5 h-5" />
            </div>
            <span className="font-bold text-slate-900 truncate">{settings.property_name}</span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 mb-4">
              <AlertCircle className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Mobile Number Not Found</h1>
            <p className="mt-2 text-sm text-slate-600">
              Number not registered. Please contact the room owner.
            </p>
            <Link
              href="/"
              className="mt-6 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const records = await listRentRecords({ tenantId: tenant.id });

  return (
    <TenantPortalClient
      tenant={tenant}
      initialRecords={records}
      settings={settings}
    />
  );
}
