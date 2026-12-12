import { CheckCircle2, Clock, AlertTriangle, XCircle } from "lucide-react";
import type { RentStatus } from "@/types";

export function StatusBadge({ status }: { status: RentStatus }) {
  if (status === "Paid / Verified") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        Paid / Verified
      </span>
    );
  }

  if (status === "Pending Verification") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        Pending Verification
      </span>
    );
  }

  if (status === "Rejected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
        <XCircle className="w-3.5 h-3.5 text-rose-600" />
        Rejected
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
      <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
      Due
    </span>
  );
}
