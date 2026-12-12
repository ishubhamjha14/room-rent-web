# PARAS MARKET — Room Rent & Tenant Management Web App

A complete, responsive, mobile-first full-stack **Room Rent Management** application built with **Next.js (App Router)**, **React**, **Tailwind CSS**, and **Supabase** (with an automatic persistent local fallback mode for zero-config testing).

## Key Features

- **Landing Page (`/`):**
  - **Tenant Quick Lookup:** Enter a 10-digit Indian mobile number (`+91`) to view rent status and pay—no passwords or OTP friction.
  - **Owner / Admin Login:** Protected login via Owner PIN or Email & Password.
- **Tenant Portal (`/tenant/[mobile]`):**
  - Displays Tenant Name, Room Number, `+91` Mobile Number, Monthly Rent (`₹`), Joining Date, and Current Due.
  - Prominent **Owner UPI QR Code** with **Download QR** and **Copy UPI ID** actions (plus mobile deep-link).
  - **Submit Rent Payment Form:** Select Month & Year, Amount Paid (`₹`), Payment Date, and upload Payment Screenshot with live preview (`Pending Verification`).
  - **Payment History:** Responsive table (desktop) / cards (mobile) with clickable receipt thumbnails and status badges (`Paid / Verified`, `Pending Verification`, `Due`, `Rejected`).
- **Owner / Admin Dashboard (`/admin`):**
  - **KPI Cards:** Total Rooms/Tenants, Collected This Month (`₹`), Pending Verifications Count, and Total Due Amount (`₹`).
  - **Master Payment Verification & History:** Filter by Month, Room Number, Status, or search query; inspect payment screenshots in a modal; one-click **Approve / Mark as Paid** or **Reject**.
  - **Tenant Management (CRUD):** Add, edit, and delete tenants with unique 10-digit mobile numbers.
  - **Monthly Rent & Ledger:** Generate monthly rent bills (single tenant or bulk for all tenants) with optional electricity/extra charges, or record payments on behalf of tenants with screenshot attachment.
  - **UPI QR & Property Settings:** Upload a custom Master UPI QR image and update UPI ID, owner name, and property name—propagates dynamically to all tenant portals.

---

## Quick Start (Zero-Config Local Persistent Mode)

Without any `.env.local` configuration, the app automatically runs in **Local Persistent Mode**, storing data in `.local-db/db.json` and uploaded images in `.local-db/uploads/` with pre-seeded sample tenants and receipts.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- **Demo Tenant Mobiles:** `9876543210`, `9123456789`, `9988776655`, `9811223344`, `9765432109`
- **Demo Owner PIN:** `11225544`
- **Demo Owner Email / Login ID & Password:** `TBA` / `admin123`

---

## Connecting to Supabase (Production)

1. Create a new Supabase project.
2. Open the **SQL Editor** in your Supabase Dashboard and execute the contents of [`supabase/schema.sql`](supabase/schema.sql). This creates:
   - `tenants` table
   - `rent_records` table
   - `settings` table
   - `rent-uploads` public Storage bucket for UPI QR codes and payment screenshots
   - Row Level Security policies and `updated_at` triggers
3. Copy `.env.example` to `.env.local` and fill in your credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ADMIN_EMAIL=owner@yourdomain.com
   ADMIN_PASSWORD=your-strong-password
   ADMIN_PIN=your-secret-pin
   ADMIN_SESSION_SECRET=a-long-random-secret-string
   ```
4. Restart the Next.js server (`npm run dev` or `npm run build && npm run start`). The status badge automatically switches to **Supabase Live**.
