import crypto from "crypto";
import { getSupabaseAdmin, isSupabaseConfigured, SUPABASE_BUCKET } from "./supabase";
import { mutateLocalDb, readLocalDb, saveLocalUpload } from "./local-store";
import { normalizeMobile, isValidIndianMobile } from "./format";
import type {
  AppSettings,
  RentRecord,
  RentRecordWithTenant,
  RentStatus,
  Tenant,
} from "@/types";

export function getStorageMode(): "supabase" | "local" {
  return isSupabaseConfigured() ? "supabase" : "local";
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    Boolean(error.message && error.message.includes("schema cache"))
  );
}

export async function checkSupabaseSchemaReady(): Promise<{ ready: boolean; error?: string }> {
  if (!isSupabaseConfigured()) return { ready: true };
  const supabase = getSupabaseAdmin();
  const [tRes, rRes, sRes] = await Promise.all([
    supabase.from("tenants").select("id").limit(1),
    supabase.from("rent_records").select("id").limit(1),
    supabase.from("settings").select("id").limit(1),
  ]);
  const err = tRes.error || rRes.error || sRes.error;
  if (err) {
    return { ready: false, error: err.message };
  }
  return { ready: true };
}

// ---------------------------------------------------------------------------
// SETTINGS
// ---------------------------------------------------------------------------
export async function getSettings(): Promise<AppSettings> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error && !isMissingTableError(error)) throw new Error(error.message);
    if (data) return data as AppSettings;
    return {
      id: 1,
      property_name: "PARAS MARKET",
      owner_name: "Rajesh Sharma",
      upi_id: "shreeresidency@okaxis",
      qr_code_url: null,
    };
  }
  const db = await readLocalDb();
  return db.settings;
}

export async function updateSettings(input: {
  property_name?: string;
  owner_name?: string;
  upi_id?: string;
  qr_code_url?: string | null;
}): Promise<AppSettings> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const existing = await getSettings();
    const payload = {
      id: 1,
      property_name: input.property_name ?? existing.property_name,
      owner_name: input.owner_name ?? existing.owner_name,
      upi_id: input.upi_id ?? existing.upi_id,
      qr_code_url: input.qr_code_url !== undefined ? input.qr_code_url : existing.qr_code_url,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from("settings")
      .upsert(payload, { onConflict: "id" })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as AppSettings;
  }

  return mutateLocalDb((db) => {
    db.settings = {
      ...db.settings,
      ...(input.property_name !== undefined ? { property_name: input.property_name } : {}),
      ...(input.owner_name !== undefined ? { owner_name: input.owner_name } : {}),
      ...(input.upi_id !== undefined ? { upi_id: input.upi_id } : {}),
      ...(input.qr_code_url !== undefined ? { qr_code_url: input.qr_code_url } : {}),
      updated_at: new Date().toISOString(),
    };
    return db.settings;
  });
}

// ---------------------------------------------------------------------------
// TENANTS
// ---------------------------------------------------------------------------
export async function listTenants(): Promise<Tenant[]> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("tenants")
      .select("*")
      .order("room_number", { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).map(coerceTenant);
  }

  const db = await readLocalDb();
  return [...db.tenants].sort((a, b) =>
    a.room_number.localeCompare(b.room_number, undefined, { numeric: true })
  );
}

export async function getTenantByMobile(rawMobile: string): Promise<Tenant | null> {
  const mobile = normalizeMobile(rawMobile);
  if (!isValidIndianMobile(mobile)) return null;

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("tenants")
      .select("*")
      .eq("mobile", mobile)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? coerceTenant(data) : null;
  }

  const db = await readLocalDb();
  return db.tenants.find((t) => t.mobile === mobile) || null;
}

export async function getTenantById(id: string): Promise<Tenant | null> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("tenants")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? coerceTenant(data) : null;
  }

  const db = await readLocalDb();
  return db.tenants.find((t) => t.id === id) || null;
}

export async function createTenant(input: {
  name: string;
  mobile: string;
  room_number: string;
  monthly_rent: number;
  joining_date: string;
}): Promise<Tenant> {
  const mobile = normalizeMobile(input.mobile);
  if (!isValidIndianMobile(mobile)) {
    throw new Error("Mobile number must be exactly 10 digits.");
  }
  const name = input.name.trim();
  const room_number = input.room_number.trim();
  if (!name || !room_number) {
    throw new Error("Tenant name and room number are required.");
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("tenants")
      .insert({
        name,
        mobile,
        room_number,
        monthly_rent: Number(input.monthly_rent),
        joining_date: input.joining_date,
      })
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") {
        throw new Error("A tenant with this 10-digit mobile number already exists.");
      }
      throw new Error(error.message);
    }
    return coerceTenant(data);
  }

  return mutateLocalDb((db) => {
    if (db.tenants.some((t) => t.mobile === mobile)) {
      throw new Error("A tenant with this 10-digit mobile number already exists.");
    }
    const tenant: Tenant = {
      id: crypto.randomUUID(),
      name,
      mobile,
      room_number,
      monthly_rent: Number(input.monthly_rent),
      joining_date: input.joining_date,
      created_at: new Date().toISOString(),
    };
    db.tenants.push(tenant);
    return tenant;
  });
}

export async function updateTenant(
  id: string,
  input: Partial<{
    name: string;
    mobile: string;
    room_number: string;
    monthly_rent: number;
    joining_date: string;
  }>
): Promise<Tenant> {
  const mobile = input.mobile !== undefined ? normalizeMobile(input.mobile) : undefined;
  if (mobile !== undefined && !isValidIndianMobile(mobile)) {
    throw new Error("Mobile number must be exactly 10 digits.");
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (input.name !== undefined) payload.name = input.name.trim();
    if (mobile !== undefined) payload.mobile = mobile;
    if (input.room_number !== undefined) payload.room_number = input.room_number.trim();
    if (input.monthly_rent !== undefined) payload.monthly_rent = Number(input.monthly_rent);
    if (input.joining_date !== undefined) payload.joining_date = input.joining_date;

    const { data, error } = await supabase
      .from("tenants")
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") {
        throw new Error("Another tenant already uses this mobile number.");
      }
      throw new Error(error.message);
    }
    return coerceTenant(data);
  }

  return mutateLocalDb((db) => {
    const idx = db.tenants.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error("Tenant not found.");
    if (mobile && db.tenants.some((t) => t.mobile === mobile && t.id !== id)) {
      throw new Error("Another tenant already uses this mobile number.");
    }
    const updated: Tenant = {
      ...db.tenants[idx],
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(mobile !== undefined ? { mobile } : {}),
      ...(input.room_number !== undefined ? { room_number: input.room_number.trim() } : {}),
      ...(input.monthly_rent !== undefined ? { monthly_rent: Number(input.monthly_rent) } : {}),
      ...(input.joining_date !== undefined ? { joining_date: input.joining_date } : {}),
      updated_at: new Date().toISOString(),
    };
    db.tenants[idx] = updated;
    return updated;
  });
}

export async function deleteTenant(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("tenants").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }

  await mutateLocalDb((db) => {
    db.tenants = db.tenants.filter((t) => t.id !== id);
    db.rent_records = db.rent_records.filter((r) => r.tenant_id !== id);
  });
}

// ---------------------------------------------------------------------------
// RENT RECORDS
// ---------------------------------------------------------------------------
export async function listRentRecords(filters?: {
  tenantId?: string;
  month?: string;
  status?: string;
  roomNumber?: string;
}): Promise<RentRecordWithTenant[]> {
  let records: RentRecord[];
  let tenants: Tenant[];

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    let query = supabase
      .from("rent_records")
      .select("*")
      .order("month", { ascending: false })
      .order("created_at", { ascending: false });

    if (filters?.tenantId) query = query.eq("tenant_id", filters.tenantId);
    if (filters?.month && filters.month !== "ALL") query = query.eq("month", filters.month);
    if (filters?.status && filters.status !== "ALL") query = query.eq("status", filters.status);

    const [recRes, tenRes] = await Promise.all([query, listTenants()]);
    if (recRes.error) throw new Error(recRes.error.message);
    records = (recRes.data || []).map(coerceRentRecord);
    tenants = tenRes;
  } else {
    const db = await readLocalDb();
    tenants = db.tenants;
    records = db.rent_records.filter((r) => {
      if (filters?.tenantId && r.tenant_id !== filters.tenantId) return false;
      if (filters?.month && filters.month !== "ALL" && r.month !== filters.month) return false;
      if (filters?.status && filters.status !== "ALL" && r.status !== filters.status) return false;
      return true;
    });
  }

  const tenantMap = new Map(tenants.map((t) => [t.id, t]));
  let enriched: RentRecordWithTenant[] = records.map((r) => ({
    ...r,
    tenant: tenantMap.get(r.tenant_id),
  }));

  if (filters?.roomNumber && filters.roomNumber !== "ALL") {
    enriched = enriched.filter((r) => r.tenant?.room_number === filters.roomNumber);
  }

  enriched.sort((a, b) => {
    const mCmp = b.month.localeCompare(a.month);
    if (mCmp !== 0) return mCmp;
    return b.created_at.localeCompare(a.created_at);
  });

  return enriched;
}

export async function submitTenantPayment(input: {
  mobile: string;
  month: string;
  paid_amount: number;
  payment_date: string;
  screenshot_url: string;
  notes?: string;
}): Promise<RentRecord> {
  const tenant = await getTenantByMobile(input.mobile);
  if (!tenant) {
    throw new Error("Number not registered. Please contact the room owner.");
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    // Check if a Due or Rejected entry already exists for this tenant + month
    const { data: existingList } = await supabase
      .from("rent_records")
      .select("*")
      .eq("tenant_id", tenant.id)
      .eq("month", input.month)
      .in("status", ["Due", "Rejected"])
      .limit(1);

    const existing = existingList?.[0];
    if (existing) {
      const { data, error } = await supabase
        .from("rent_records")
        .update({
          paid_amount: Number(input.paid_amount),
          payment_date: input.payment_date,
          screenshot_url: input.screenshot_url,
          status: "Pending Verification",
          notes: input.notes ?? existing.notes,
          submitted_by: "tenant",
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return coerceRentRecord(data);
    }

    const { data, error } = await supabase
      .from("rent_records")
      .insert({
        tenant_id: tenant.id,
        month: input.month,
        rent_amount: tenant.monthly_rent,
        extra_charges: 0,
        paid_amount: Number(input.paid_amount),
        payment_date: input.payment_date,
        screenshot_url: input.screenshot_url,
        status: "Pending Verification",
        notes: input.notes || null,
        submitted_by: "tenant",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return coerceRentRecord(data);
  }

  return mutateLocalDb((db) => {
    const existingIdx = db.rent_records.findIndex(
      (r) =>
        r.tenant_id === tenant.id &&
        r.month === input.month &&
        (r.status === "Due" || r.status === "Rejected")
    );

    if (existingIdx !== -1) {
      const updated: RentRecord = {
        ...db.rent_records[existingIdx],
        paid_amount: Number(input.paid_amount),
        payment_date: input.payment_date,
        screenshot_url: input.screenshot_url,
        status: "Pending Verification",
        notes: input.notes ?? db.rent_records[existingIdx].notes,
        submitted_by: "tenant",
        updated_at: new Date().toISOString(),
      };
      db.rent_records[existingIdx] = updated;
      return updated;
    }

    const created: RentRecord = {
      id: crypto.randomUUID(),
      tenant_id: tenant.id,
      month: input.month,
      rent_amount: tenant.monthly_rent,
      extra_charges: 0,
      paid_amount: Number(input.paid_amount),
      payment_date: input.payment_date,
      screenshot_url: input.screenshot_url,
      status: "Pending Verification",
      notes: input.notes || null,
      submitted_by: "tenant",
      created_at: new Date().toISOString(),
    };
    db.rent_records.push(created);
    return created;
  });
}

export async function createAdminRentRecord(input: {
  tenant_id: string;
  month: string;
  rent_amount: number;
  extra_charges?: number;
  extra_notes?: string;
  paid_amount?: number;
  payment_date?: string | null;
  screenshot_url?: string | null;
  status: RentStatus;
  notes?: string;
}): Promise<RentRecord> {
  const tenant = await getTenantById(input.tenant_id);
  if (!tenant) throw new Error("Selected tenant not found.");

  const extra = Number(input.extra_charges || 0);
  const rent = Number(input.rent_amount);
  const paid =
    input.paid_amount !== undefined
      ? Number(input.paid_amount)
      : input.status === "Paid / Verified"
      ? rent + extra
      : 0;

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("rent_records")
      .insert({
        tenant_id: input.tenant_id,
        month: input.month,
        rent_amount: rent,
        extra_charges: extra,
        extra_notes: input.extra_notes || null,
        paid_amount: paid,
        payment_date: input.payment_date || null,
        screenshot_url: input.screenshot_url || null,
        status: input.status,
        notes: input.notes || null,
        submitted_by: "admin",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return coerceRentRecord(data);
  }

  return mutateLocalDb((db) => {
    const record: RentRecord = {
      id: crypto.randomUUID(),
      tenant_id: input.tenant_id,
      month: input.month,
      rent_amount: rent,
      extra_charges: extra,
      extra_notes: input.extra_notes || null,
      paid_amount: paid,
      payment_date: input.payment_date || null,
      screenshot_url: input.screenshot_url || null,
      status: input.status,
      notes: input.notes || null,
      submitted_by: "admin",
      created_at: new Date().toISOString(),
    };
    db.rent_records.push(record);
    return record;
  });
}

export async function generateBulkMonthlyRent(input: {
  month: string;
  extra_charges?: number;
  extra_notes?: string;
}): Promise<{ createdCount: number; skippedCount: number }> {
  const tenants = await listTenants();
  const existing = await listRentRecords({ month: input.month });
  const existingTenantIds = new Set(existing.map((r) => r.tenant_id));

  let createdCount = 0;
  let skippedCount = 0;

  for (const t of tenants) {
    if (existingTenantIds.has(t.id)) {
      skippedCount++;
      continue;
    }
    await createAdminRentRecord({
      tenant_id: t.id,
      month: input.month,
      rent_amount: t.monthly_rent,
      extra_charges: Number(input.extra_charges || 0),
      extra_notes: input.extra_notes || undefined,
      paid_amount: 0,
      status: "Due",
    });
    createdCount++;
  }

  return { createdCount, skippedCount };
}

export async function updateRentRecordStatus(
  id: string,
  status?: RentStatus,
  options?: {
    month?: string;
    rent_amount?: number;
    extra_charges?: number;
    extra_notes?: string | null;
    notes?: string | null;
    paid_amount?: number;
    payment_date?: string | null;
  }
): Promise<RentRecord> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data: current, error: fetchErr } = await supabase
      .from("rent_records")
      .select("*")
      .eq("id", id)
      .single();
    if (fetchErr || !current) throw new Error("Rent record not found.");

    const nextStatus = status ?? (current.status as RentStatus);
    const nextRent =
      options?.rent_amount !== undefined ? Number(options.rent_amount) : Number(current.rent_amount);
    const nextExtra =
      options?.extra_charges !== undefined
        ? Number(options.extra_charges)
        : Number(current.extra_charges || 0);
    const totalExpected = nextRent + nextExtra;

    const nextPaid =
      options?.paid_amount !== undefined
        ? Number(options.paid_amount)
        : nextStatus === "Paid / Verified" && Number(current.paid_amount) === 0
        ? totalExpected
        : Number(current.paid_amount);

    const nextDate =
      options?.payment_date !== undefined
        ? options.payment_date
        : current.payment_date ||
          (nextStatus === "Paid / Verified" ? new Date().toISOString().slice(0, 10) : null);

    const { data, error } = await supabase
      .from("rent_records")
      .update({
        status: nextStatus,
        month: options?.month ?? current.month,
        rent_amount: nextRent,
        extra_charges: nextExtra,
        extra_notes:
          options?.extra_notes !== undefined ? options.extra_notes : current.extra_notes,
        paid_amount: nextPaid,
        payment_date: nextDate,
        notes: options?.notes !== undefined ? options.notes : current.notes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return coerceRentRecord(data);
  }

  return mutateLocalDb((db) => {
    const idx = db.rent_records.findIndex((r) => r.id === id);
    if (idx === -1) throw new Error("Rent record not found.");
    const current = db.rent_records[idx];
    const nextStatus = status ?? current.status;
    const nextRent =
      options?.rent_amount !== undefined ? Number(options.rent_amount) : Number(current.rent_amount);
    const nextExtra =
      options?.extra_charges !== undefined
        ? Number(options.extra_charges)
        : Number(current.extra_charges || 0);
    const totalExpected = nextRent + nextExtra;

    const nextPaid =
      options?.paid_amount !== undefined
        ? Number(options.paid_amount)
        : nextStatus === "Paid / Verified" && Number(current.paid_amount) === 0
        ? totalExpected
        : Number(current.paid_amount);

    const nextDate =
      options?.payment_date !== undefined
        ? options.payment_date
        : current.payment_date ||
          (nextStatus === "Paid / Verified" ? new Date().toISOString().slice(0, 10) : null);

    const updated: RentRecord = {
      ...current,
      status: nextStatus,
      month: options?.month ?? current.month,
      rent_amount: nextRent,
      extra_charges: nextExtra,
      extra_notes:
        options?.extra_notes !== undefined ? options.extra_notes : current.extra_notes,
      paid_amount: nextPaid,
      payment_date: nextDate,
      notes: options?.notes !== undefined ? options.notes : current.notes,
      updated_at: new Date().toISOString(),
    };
    db.rent_records[idx] = updated;
    return updated;
  });
}

export async function deleteRentRecord(id: string): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("rent_records").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  await mutateLocalDb((db) => {
    db.rent_records = db.rent_records.filter((r) => r.id !== id);
  });
}

// ---------------------------------------------------------------------------
// STORAGE UPLOADS (QR Code & Payment Screenshots)
// ---------------------------------------------------------------------------
export async function uploadAssetFile(
  file: File,
  folder: "qr" | "screenshots"
): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const origName = file.name || "upload.png";
  const extFromName = origName.includes(".") ? origName.split(".").pop() : "";
  const extFromType = file.type.split("/").pop()?.replace("svg+xml", "svg");
  const ext = (extFromName || extFromType || "png").toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const objectPath = `${folder}/${folder}-${Date.now()}-${crypto
      .randomBytes(4)
      .toString("hex")}.${ext}`;

    const { error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(objectPath, buffer, {
        contentType: file.type || "image/png",
        upsert: false,
      });

    if (error) throw new Error(`Storage upload failed: ${error.message}`);

    const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(objectPath);
    return data.publicUrl;
  }

  return saveLocalUpload(buffer, folder, ext);
}

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------
function coerceTenant(row: Record<string, unknown>): Tenant {
  return {
    id: String(row.id),
    name: String(row.name),
    mobile: String(row.mobile),
    room_number: String(row.room_number),
    monthly_rent: Number(row.monthly_rent),
    joining_date: String(row.joining_date),
    created_at: String(row.created_at),
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function coerceRentRecord(row: Record<string, unknown>): RentRecord {
  return {
    id: String(row.id),
    tenant_id: String(row.tenant_id),
    month: String(row.month),
    rent_amount: Number(row.rent_amount),
    extra_charges: Number(row.extra_charges || 0),
    extra_notes: row.extra_notes ? String(row.extra_notes) : null,
    paid_amount: Number(row.paid_amount || 0),
    payment_date: row.payment_date ? String(row.payment_date) : null,
    screenshot_url: row.screenshot_url ? String(row.screenshot_url) : null,
    status: row.status as RentStatus,
    notes: row.notes ? String(row.notes) : null,
    submitted_by: (row.submitted_by as "tenant" | "admin") || "tenant",
    created_at: String(row.created_at),
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}
