import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import type { DatabaseSnapshot, RentRecord, Tenant, AppSettings } from "@/types";

const LOCAL_DB_DIR = path.join(process.cwd(), ".local-db");
const DB_FILE = path.join(LOCAL_DB_DIR, "db.json");
export const LOCAL_UPLOADS_DIR = path.join(LOCAL_DB_DIR, "uploads");

let writeQueue: Promise<unknown> = Promise.resolve();

function getOffsetMonth(offset: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getOffsetDate(monthOffset: number, day: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + monthOffset, day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function buildSampleReceiptSvg(opts: {
  tenantName: string;
  room: string;
  amount: string;
  date: string;
  upiRef: string;
  app: string;
}): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="580" viewBox="0 0 420 580">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#eef2ff"/>
    </linearGradient>
  </defs>
  <rect width="420" height="580" rx="20" fill="url(#bg)"/>
  <rect x="20" y="20" width="380" height="540" rx="16" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
  <circle cx="210" cy="92" r="32" fill="#10b981"/>
  <path d="M196 92 l10 10 l18 -20" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="210" y="150" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="#0f172a">Payment Successful</text>
  <text x="210" y="192" text-anchor="middle" font-family="system-ui, sans-serif" font-size="34" font-weight="800" fill="#059669">${opts.amount}</text>
  <text x="210" y="220" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">Paid via ${opts.app} • UPI</text>
  <line x1="48" y1="248" x2="372" y2="248" stroke="#e2e8f0" stroke-dasharray="6 4"/>
  <text x="52" y="286" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">Paid To</text>
  <text x="368" y="286" text-anchor="end" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#0f172a">PARAS MARKET (Rajesh Sharma)</text>
  <text x="52" y="324" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">UPI ID</text>
  <text x="368" y="324" text-anchor="end" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#0f172a">shreeresidency@okaxis</text>
  <text x="52" y="362" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">From Tenant</text>
  <text x="368" y="362" text-anchor="end" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#0f172a">${opts.tenantName} (Room ${opts.room})</text>
  <text x="52" y="400" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">Date</text>
  <text x="368" y="400" text-anchor="end" font-family="system-ui, sans-serif" font-size="14" font-weight="600" fill="#0f172a">${opts.date}</text>
  <text x="52" y="438" font-family="system-ui, sans-serif" font-size="13" fill="#64748b">UPI Ref No.</text>
  <text x="368" y="438" text-anchor="end" font-family="monospace" font-size="13" font-weight="600" fill="#334155">${opts.upiRef}</text>
  <rect x="48" y="476" width="324" height="52" rx="10" fill="#f1f5f9"/>
  <text x="210" y="507" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#475569">Sample UPI Payment Screenshot Receipt</text>
</svg>`;
}

async function ensureInitialized(): Promise<void> {
  await fs.mkdir(path.join(LOCAL_UPLOADS_DIR, "screenshots"), { recursive: true });
  await fs.mkdir(path.join(LOCAL_UPLOADS_DIR, "qr"), { recursive: true });

  try {
    await fs.access(DB_FILE);
    return;
  } catch {
    // Seed initial database
  }

  const currMonth = getOffsetMonth(0);
  const prevMonth1 = getOffsetMonth(-1);
  const prevMonth2 = getOffsetMonth(-2);

  const t1Id = crypto.randomUUID();
  const t2Id = crypto.randomUUID();
  const t3Id = crypto.randomUUID();
  const t4Id = crypto.randomUUID();
  const t5Id = crypto.randomUUID();

  const tenants: Tenant[] = [
    {
      id: t1Id,
      name: "Aarav Mehta",
      mobile: "9876543210",
      room_number: "101",
      monthly_rent: 8500,
      joining_date: "2026-03-01",
      created_at: new Date().toISOString(),
    },
    {
      id: t2Id,
      name: "Priya Nair",
      mobile: "9123456789",
      room_number: "102",
      monthly_rent: 9500,
      joining_date: "2026-05-15",
      created_at: new Date().toISOString(),
    },
    {
      id: t3Id,
      name: "Rohan Kulkarni",
      mobile: "9988776655",
      room_number: "103",
      monthly_rent: 8000,
      joining_date: "2026-01-10",
      created_at: new Date().toISOString(),
    },
    {
      id: t4Id,
      name: "Sneha Verma",
      mobile: "9811223344",
      room_number: "201",
      monthly_rent: 11000,
      joining_date: "2026-07-01",
      created_at: new Date().toISOString(),
    },
    {
      id: t5Id,
      name: "Vikram Singh",
      mobile: "9765432109",
      room_number: "202",
      monthly_rent: 10500,
      joining_date: "2026-09-01",
      created_at: new Date().toISOString(),
    },
  ];

  // Write sample receipt SVGs for realistic clickable screenshots
  const receipts = [
    {
      file: "seed-aarav-curr.svg",
      tenantName: "Aarav Mehta",
      room: "101",
      amount: "₹8,950",
      date: getOffsetDate(0, 4),
      upiRef: "634218904512",
      app: "Google Pay",
    },
    {
      file: "seed-priya-curr.svg",
      tenantName: "Priya Nair",
      room: "102",
      amount: "₹9,500",
      date: getOffsetDate(0, 6),
      upiRef: "634981230041",
      app: "PhonePe",
    },
    {
      file: "seed-sneha-curr.svg",
      tenantName: "Sneha Verma",
      room: "201",
      amount: "₹11,450",
      date: getOffsetDate(0, 7),
      upiRef: "635102948123",
      app: "Paytm",
    },
    {
      file: "seed-aarav-prev.svg",
      tenantName: "Aarav Mehta",
      room: "101",
      amount: "₹8,500",
      date: getOffsetDate(-1, 5),
      upiRef: "631098442311",
      app: "Google Pay",
    },
    {
      file: "seed-priya-prev.svg",
      tenantName: "Priya Nair",
      room: "102",
      amount: "₹9,500",
      date: getOffsetDate(-1, 4),
      upiRef: "631022119832",
      app: "PhonePe",
    },
    {
      file: "seed-rohan-prev.svg",
      tenantName: "Rohan Kulkarni",
      room: "103",
      amount: "₹8,350",
      date: getOffsetDate(-1, 8),
      upiRef: "631445882100",
      app: "BHIM UPI",
    },
  ];

  for (const r of receipts) {
    await fs.writeFile(
      path.join(LOCAL_UPLOADS_DIR, "screenshots", r.file),
      buildSampleReceiptSvg(r),
      "utf8"
    );
  }

  const rent_records: RentRecord[] = [
    // Current Month
    {
      id: crypto.randomUUID(),
      tenant_id: t1Id,
      month: currMonth,
      rent_amount: 8500,
      extra_charges: 450,
      extra_notes: "Electricity 45 units",
      paid_amount: 8950,
      payment_date: getOffsetDate(0, 4),
      screenshot_url: "/api/uploads/screenshots/seed-aarav-curr.svg",
      status: "Paid / Verified",
      notes: "Verified against bank statement",
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      tenant_id: t2Id,
      month: currMonth,
      rent_amount: 9500,
      extra_charges: 0,
      paid_amount: 9500,
      payment_date: getOffsetDate(0, 6),
      screenshot_url: "/api/uploads/screenshots/seed-priya-curr.svg",
      status: "Pending Verification",
      notes: "Paid via PhonePe",
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      tenant_id: t3Id,
      month: currMonth,
      rent_amount: 8000,
      extra_charges: 320,
      extra_notes: "Electricity + water",
      paid_amount: 0,
      payment_date: null,
      screenshot_url: null,
      status: "Due",
      submitted_by: "admin",
      created_at: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      tenant_id: t4Id,
      month: currMonth,
      rent_amount: 11000,
      extra_charges: 450,
      extra_notes: "Electricity 45 units",
      paid_amount: 11450,
      payment_date: getOffsetDate(0, 7),
      screenshot_url: "/api/uploads/screenshots/seed-sneha-curr.svg",
      status: "Pending Verification",
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      tenant_id: t5Id,
      month: currMonth,
      rent_amount: 10500,
      extra_charges: 0,
      paid_amount: 0,
      payment_date: null,
      screenshot_url: null,
      status: "Due",
      submitted_by: "admin",
      created_at: new Date().toISOString(),
    },
    // Previous Month 1
    {
      id: crypto.randomUUID(),
      tenant_id: t1Id,
      month: prevMonth1,
      rent_amount: 8500,
      extra_charges: 0,
      paid_amount: 8500,
      payment_date: getOffsetDate(-1, 5),
      screenshot_url: "/api/uploads/screenshots/seed-aarav-prev.svg",
      status: "Paid / Verified",
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      tenant_id: t2Id,
      month: prevMonth1,
      rent_amount: 9500,
      extra_charges: 0,
      paid_amount: 9500,
      payment_date: getOffsetDate(-1, 4),
      screenshot_url: "/api/uploads/screenshots/seed-priya-prev.svg",
      status: "Paid / Verified",
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      tenant_id: t3Id,
      month: prevMonth1,
      rent_amount: 8000,
      extra_charges: 350,
      extra_notes: "Electricity 35 units",
      paid_amount: 8350,
      payment_date: getOffsetDate(-1, 8),
      screenshot_url: "/api/uploads/screenshots/seed-rohan-prev.svg",
      status: "Paid / Verified",
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    },
    {
      id: crypto.randomUUID(),
      tenant_id: t4Id,
      month: prevMonth1,
      rent_amount: 11000,
      extra_charges: 0,
      paid_amount: 11000,
      payment_date: getOffsetDate(-1, 3),
      screenshot_url: null,
      status: "Paid / Verified",
      notes: "Cash collected by owner",
      submitted_by: "admin",
      created_at: new Date().toISOString(),
    },
    // Previous Month 2
    {
      id: crypto.randomUUID(),
      tenant_id: t1Id,
      month: prevMonth2,
      rent_amount: 8500,
      extra_charges: 0,
      paid_amount: 8500,
      payment_date: getOffsetDate(-2, 5),
      screenshot_url: "/api/uploads/screenshots/seed-aarav-prev.svg",
      status: "Paid / Verified",
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    },
  ];

  const settings: AppSettings = {
    id: 1,
    property_name: "PARAS MARKET",
    owner_name: "Rajesh Sharma",
    upi_id: "shreeresidency@okaxis",
    qr_code_url: null,
    updated_at: new Date().toISOString(),
  };

  const snapshot: DatabaseSnapshot = {
    tenants,
    rent_records,
    settings,
  };

  await fs.writeFile(DB_FILE, JSON.stringify(snapshot, null, 2), "utf8");
}

export async function readLocalDb(): Promise<DatabaseSnapshot> {
  await ensureInitialized();
  const raw = await fs.readFile(DB_FILE, "utf8");
  return JSON.parse(raw) as DatabaseSnapshot;
}

export async function mutateLocalDb<T>(
  mutator: (db: DatabaseSnapshot) => Promise<T> | T
): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await readLocalDb();
    const result = await mutator(db);
    await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), "utf8");
    return result;
  });
  writeQueue = run.catch(() => {});
  return run;
}

export async function saveLocalUpload(
  buffer: Buffer,
  folder: "qr" | "screenshots",
  ext: string
): Promise<string> {
  await ensureInitialized();
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
  const filename = `${folder}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${safeExt}`;
  const fullPath = path.join(LOCAL_UPLOADS_DIR, folder, filename);
  await fs.writeFile(fullPath, buffer);
  return `/api/uploads/${folder}/${filename}`;
}
