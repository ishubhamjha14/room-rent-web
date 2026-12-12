export type RentStatus =
  | "Due"
  | "Pending Verification"
  | "Paid / Verified"
  | "Rejected";

export interface Tenant {
  id: string;
  name: string;
  mobile: string; // 10-digit Indian mobile number
  room_number: string;
  monthly_rent: number;
  joining_date: string; // YYYY-MM-DD
  created_at: string;
  updated_at?: string;
}

export interface RentRecord {
  id: string;
  tenant_id: string;
  month: string; // YYYY-MM e.g. '2026-12'
  rent_amount: number;
  extra_charges: number;
  extra_notes?: string | null;
  paid_amount: number;
  payment_date?: string | null; // YYYY-MM-DD
  screenshot_url?: string | null;
  status: RentStatus;
  notes?: string | null;
  submitted_by: "tenant" | "admin";
  created_at: string;
  updated_at?: string;
}

export interface RentRecordWithTenant extends RentRecord {
  tenant?: Tenant;
}

export interface AppSettings {
  id: number;
  property_name: string;
  owner_name: string;
  upi_id: string;
  qr_code_url?: string | null;
  updated_at?: string;
}

export interface DatabaseSnapshot {
  tenants: Tenant[];
  rent_records: RentRecord[];
  settings: AppSettings;
}

export interface DashboardSummary {
  totalTenants: number;
  collectedThisMonth: number;
  pendingCount: number;
  totalDueAmount: number;
  currentMonth: string;
}
