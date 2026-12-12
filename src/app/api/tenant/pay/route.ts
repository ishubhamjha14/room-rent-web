import { NextRequest, NextResponse } from "next/server";
import { submitTenantPayment } from "@/lib/db";
import { isValidIndianMobile, normalizeMobile } from "@/lib/format";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mobile = normalizeMobile(String(body.mobile || ""));

    if (!isValidIndianMobile(mobile)) {
      return NextResponse.json(
        { error: "Valid 10-digit mobile number is required." },
        { status: 400 }
      );
    }

    const month = String(body.month || "").trim();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json(
        { error: "Please select a valid Month and Year." },
        { status: 400 }
      );
    }

    const paidAmount = Number(body.paid_amount);
    if (!Number.isFinite(paidAmount) || paidAmount <= 0) {
      return NextResponse.json(
        { error: "Please enter a valid payment amount greater than ₹0." },
        { status: 400 }
      );
    }

    const paymentDate = String(body.payment_date || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
      return NextResponse.json(
        { error: "Please select a valid payment date." },
        { status: 400 }
      );
    }

    const screenshotUrl = String(body.screenshot_url || "").trim();
    if (!screenshotUrl) {
      return NextResponse.json(
        { error: "Please upload your payment screenshot before submitting." },
        { status: 400 }
      );
    }

    const record = await submitTenantPayment({
      mobile,
      month,
      paid_amount: paidAmount,
      payment_date: paymentDate,
      screenshot_url: screenshotUrl,
      notes: typeof body.notes === "string" ? body.notes.trim() : undefined,
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to submit payment";
    const status = msg.includes("not registered") ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
