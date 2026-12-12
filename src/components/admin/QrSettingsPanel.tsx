"use client";

import React, { useRef, useState } from "react";
import { QrCode, Upload, Save, RotateCcw } from "lucide-react";
import { UpiQrCard } from "../UpiQrCard";
import type { AppSettings } from "@/types";

interface QrSettingsPanelProps {
  settings: AppSettings;
  onUpdated: () => Promise<void>;
  showToast: (msg: string, type?: "success" | "error" | "info") => void;
}

export function QrSettingsPanel({
  settings,
  onUpdated,
  showToast,
}: QrSettingsPanelProps) {
  const [propertyName, setPropertyName] = useState(settings.property_name);
  const [ownerName, setOwnerName] = useState(settings.owner_name);
  const [upiId, setUpiId] = useState(settings.upi_id);
  const [qrUrl, setQrUrl] = useState<string | null>(settings.qr_code_url || null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleQrUpload = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please upload a valid image file for your QR code.", "error");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "qr");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "QR upload failed.");

      setQrUrl(data.url);
      // Persist immediately so all tenant portals update right away
      const patchRes = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qr_code_url: data.url }),
      });
      if (!patchRes.ok) throw new Error("Failed to save QR image.");

      showToast("Master UPI QR code updated for all tenants!", "success");
      await onUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed.", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_name: propertyName,
          owner_name: ownerName,
          upi_id: upiId,
          qr_code_url: qrUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update settings.");
      showToast("UPI & property settings saved!", "success");
      await onUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleClearCustomQr = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qr_code_url: null }),
      });
      if (!res.ok) throw new Error("Failed to reset QR.");
      setQrUrl(null);
      showToast("Reverted to auto-generated QR from your UPI ID.", "info");
      await onUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Reset failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  const previewSettings: AppSettings = {
    id: 1,
    property_name: propertyName,
    owner_name: ownerName,
    upi_id: upiId,
    qr_code_url: qrUrl,
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm min-w-0">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <QrCode className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">
              Master UPI QR Code &amp; Property Settings
            </h3>
            <p className="text-xs text-slate-500">
              Changes here dynamically update on every tenant&apos;s portal
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveDetails} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
              Property / Hostel Name
            </label>
            <input
              type="text"
              required
              value={propertyName}
              onChange={(e) => setPropertyName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                Owner / Payee Name
              </label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1">
                UPI ID (VPA)
              </label>
              <input
                type="text"
                required
                placeholder="name@okaxis"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm font-mono focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20"
              />
            </div>
          </div>

          {/* Upload Master QR Image */}
          <div className="pt-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700 mb-1.5">
              Custom UPI QR Code Image
            </label>
            <input
              ref={fileRef}
              id="master-qr-upload"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleQrUpload(e.target.files?.[0] || null)}
            />

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <label
                htmlFor="master-qr-upload"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                {uploading ? "Uploading QR..." : "Upload New QR Image"}
              </label>

              {qrUrl && (
                <button
                  type="button"
                  onClick={handleClearCustomQr}
                  disabled={saving}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Use Auto-Generated QR
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {qrUrl
                ? "Using your custom uploaded UPI QR image."
                : "No custom image uploaded — automatically generating a live scannable UPI QR from your UPI ID."}
            </p>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>
      </div>

      <div className="lg:col-span-5 min-w-0">
        <UpiQrCard settings={previewSettings} />
      </div>
    </div>
  );
}
