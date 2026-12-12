"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Check, Download, QrCode, Smartphone } from "lucide-react";
import { buildUpiLink } from "@/lib/format";
import { useToast } from "./ToastProvider";
import type { AppSettings } from "@/types";

interface UpiQrCardProps {
  settings: AppSettings;
  suggestedAmount?: number;
  tenantNote?: string;
}

export function UpiQrCard({ settings, suggestedAmount, tenantNote }: UpiQrCardProps) {
  const { showToast } = useToast();
  const [generatedQr, setGeneratedQr] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const upiUri = buildUpiLink(
    settings.upi_id || "owner@upi",
    settings.owner_name || settings.property_name,
    suggestedAmount,
    tenantNote
  );

  useEffect(() => {
    if (settings.qr_code_url) return;
    let cancelled = false;
    QRCode.toDataURL(upiUri, {
      width: 320,
      margin: 2,
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (!cancelled) setGeneratedQr(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [settings.qr_code_url, upiUri]);

  const activeQrSrc = settings.qr_code_url || generatedQr;

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(settings.upi_id);
      setCopied(true);
      showToast("UPI ID copied to clipboard", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("Could not copy UPI ID", "error");
    }
  };

  const handleDownloadQr = async () => {
    if (!activeQrSrc) return;
    try {
      const response = await fetch(activeQrSrc);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `upi-qr-${settings.upi_id || "rent"}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
      showToast("UPI QR code downloaded", "success");
    } catch {
      const link = document.createElement("a");
      link.href = activeQrSrc;
      link.download = `upi-qr-${settings.upi_id || "rent"}.png`;
      link.click();
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm w-full overflow-hidden">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <QrCode className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900">Pay Rent via UPI</h2>
            <p className="text-xs text-slate-500">
              Scan with GPay, PhonePe, Paytm or any UPI app
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shrink-0">
          <Smartphone className="w-3 h-3" />
          Instant UPI
        </span>
      </div>

      <div className="flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
        {activeQrSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeQrSrc}
            alt="Owner UPI QR Code"
            className="mx-auto h-44 w-44 sm:h-52 sm:w-52 max-w-full rounded-xl bg-white p-2 shadow-sm border border-slate-200 object-contain"
          />
        ) : (
          <div className="mx-auto h-44 w-44 sm:h-52 sm:w-52 rounded-xl bg-slate-200 animate-pulse" />
        )}

        <p className="mt-3 text-xs font-medium text-slate-600 text-center">
          Pay to <span className="font-semibold text-slate-900">{settings.owner_name}</span>
        </p>

        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 w-full max-w-xs justify-between min-w-0">
          <span className="text-xs sm:text-sm font-mono font-semibold text-slate-800 truncate min-w-0">
            {settings.upi_id}
          </span>
          <button
            type="button"
            onClick={handleCopyUpi}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>
        </div>

        <div className="mt-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 w-full max-w-xs">
          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={!activeQrSrc}
            className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download QR
          </button>
          <a
            href={upiUri}
            className="sm:hidden flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors shadow-xs"
          >
            Open UPI App
          </a>
        </div>
      </div>
    </div>
  );
}
