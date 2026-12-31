"use client";

import React, { useState } from "react";
import { Check, RefreshCw, Shield } from "lucide-react";
import { paiseToRupees, rupeesToPaise } from "@repo/utils";

interface SettingsData {
  whatsappEnquiryNumber: string;
  businessPhone: string;
  businessEmail: string;
  businessAddress: string;
  businessHours: string;
  socialLinks?: Record<string, string> | unknown;
  defaultEnquiryTemplate: string;
  privacyNoticeContent: string;
  campaignTimezone: string;
  campaignConcurrency: number;
  campaignDailyBudgetPaise: number;
  campaignMaxBudgetPaise: number;
  campaignMaxRecipients: number;
  analyticsRetentionDays: number;
  messageRetentionDays: number;
  subscriptionEnabled: boolean;
}

export function SettingsForm({
  initialSettings,
  integrationsStatus,
}: {
  initialSettings: SettingsData;
  integrationsStatus: {
    whatsappMode: string;
    whatsappConfigured: boolean;
    graphApiVersion: string;
    cloudinaryConfigured: boolean;
  };
}) {
  const initialSocial = (initialSettings.socialLinks ?? {}) as Record<string, string>;
  const [form, setForm] = useState({
    ...initialSettings,
    campaignDailyBudgetRupees: String(
      paiseToRupees(initialSettings.campaignDailyBudgetPaise ?? 1500000)
    ),
    campaignMaxBudgetRupees: String(paiseToRupees(initialSettings.campaignMaxBudgetPaise)),
    instagram: initialSocial.instagram ?? "",
    pinterest: initialSocial.pinterest ?? "",
    facebook: initialSocial.facebook ?? "",
    youtube: initialSocial.youtube ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [revalidating, setRevalidating] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            whatsappEnquiryNumber: form.whatsappEnquiryNumber,
            businessPhone: form.businessPhone,
            businessEmail: form.businessEmail,
            businessAddress: form.businessAddress,
            businessHours: form.businessHours,
            socialLinks: {
              instagram: form.instagram.trim(),
              pinterest: form.pinterest.trim(),
              facebook: form.facebook.trim(),
              youtube: form.youtube.trim(),
            },
            defaultEnquiryTemplate: form.defaultEnquiryTemplate,
            privacyNoticeContent: form.privacyNoticeContent,
            campaignTimezone: form.campaignTimezone,
            campaignConcurrency: Number(form.campaignConcurrency),
            campaignDailyBudgetPaise: rupeesToPaise(Number(form.campaignDailyBudgetRupees)),
            campaignMaxBudgetPaise: rupeesToPaise(Number(form.campaignMaxBudgetRupees)),
            campaignMaxRecipients: Number(form.campaignMaxRecipients),
            analyticsRetentionDays: Number(form.analyticsRetentionDays),
            messageRetentionDays: Number(form.messageRetentionDays),
            subscriptionEnabled: form.subscriptionEnabled,
          },
        }),
      });
      if (res.ok) {
        setNotice({
          type: "ok",
          text: "Settings updated, social & privacy pages synced, and storefront cache refreshed.",
        });
      } else {
        const json = (await res.json()) as { error?: { message?: string } };
        setNotice({ type: "err", text: json.error?.message || "Failed to update settings." });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleForceRevalidate = async () => {
    setRevalidating(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/revalidate", { method: "POST" });
      const json = (await res.json()) as { revalidated?: boolean; skipped?: boolean };
      if (res.ok) {
        setNotice({
          type: "ok",
          text: json.skipped
            ? "Storefront cache purge logged (set STOREFRONT_URL & REVALIDATION_SECRET for remote purge)."
            : "Storefront CDN & Next.js cache purged successfully.",
        });
      } else {
        setNotice({ type: "err", text: "Failed to trigger storefront cache purge." });
      }
    } finally {
      setRevalidating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 [&_h2]:dark:text-slate-100 [&_input]:dark:bg-[#0F1218] [&_input]:dark:border-slate-700 [&_input]:dark:text-slate-100 [&_textarea]:dark:bg-[#0F1218] [&_textarea]:dark:border-slate-700 [&_textarea]:dark:text-slate-100 [&>div.grid>div]:dark:bg-[#13161D] [&>div.grid>div]:dark:border-[#232936]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
            Store &amp; Platform Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Configure WhatsApp enquiry routing, social channels, privacy policy, and campaign safety
            budgets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleForceRevalidate}
            disabled={revalidating}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#13161D] text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${revalidating ? "animate-spin" : ""}`} />
            {revalidating ? "Syncing..." : "Purge Storefront Cache"}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-sm font-medium disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>

      {notice ? (
        <div
          className={`p-3 border text-xs rounded-lg ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap gap-6 items-center">
        <div className="flex items-center gap-2 text-xs">
          <Shield className="w-4 h-4 text-[#A67C52]" />
          <span className="font-semibold">WhatsApp Cloud API:</span>
          <span className="px-2 py-0.5 rounded bg-slate-100 font-mono">
            {integrationsStatus.whatsappMode.toUpperCase()} ({integrationsStatus.graphApiVersion})
          </span>
        </div>
        <div className="text-xs">
          <span className="font-semibold">Cloudinary:</span>{" "}
          <span
            className={`px-2 py-0.5 rounded ${
              integrationsStatus.cloudinaryConfigured
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {integrationsStatus.cloudinaryConfigured ? "Connected" : "Env Credentials Pending"}
          </span>
        </div>
        <span className="text-xs text-slate-500">
          Secrets remain exclusively in server environment variables.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Business &amp; WhatsApp Enquiries</h2>
          <div>
            <label className="block text-xs font-medium mb-1">
              WhatsApp Enquiry Number (with + country code) *
            </label>
            <input
              required
              value={form.whatsappEnquiryNumber}
              onChange={(e) => setForm({ ...form, whatsappEnquiryNumber: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Business Phone</label>
              <input
                value={form.businessPhone}
                onChange={(e) => setForm({ ...form, businessPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Business Email</label>
              <input
                type="email"
                value={form.businessEmail}
                onChange={(e) => setForm({ ...form, businessEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Business Address</label>
            <input
              value={form.businessAddress}
              onChange={(e) => setForm({ ...form, businessAddress: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Business Hours</label>
            <input
              value={form.businessHours}
              onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Default Product Enquiry Intro</label>
            <input
              value={form.defaultEnquiryTemplate}
              onChange={(e) => setForm({ ...form, defaultEnquiryTemplate: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Campaign Guardrails &amp; Retention</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Campaign Display Timezone</label>
              <input
                value={form.campaignTimezone}
                onChange={(e) => setForm({ ...form, campaignTimezone: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Worker Concurrency</label>
              <input
                type="number"
                min={1}
                max={20}
                value={form.campaignConcurrency}
                onChange={(e) =>
                  setForm({ ...form, campaignConcurrency: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Daily Campaign Budget (₹)</label>
              <input
                type="number"
                value={form.campaignDailyBudgetRupees}
                onChange={(e) =>
                  setForm({ ...form, campaignDailyBudgetRupees: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Max Single Campaign Budget (₹)</label>
              <input
                type="number"
                value={form.campaignMaxBudgetRupees}
                onChange={(e) => setForm({ ...form, campaignMaxBudgetRupees: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Max Recipients / Campaign</label>
              <input
                type="number"
                value={form.campaignMaxRecipients}
                onChange={(e) =>
                  setForm({ ...form, campaignMaxRecipients: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Analytics Retention (days)</label>
              <input
                type="number"
                value={form.analyticsRetentionDays}
                onChange={(e) =>
                  setForm({ ...form, analyticsRetentionDays: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Message Retention (days)</label>
              <input
                type="number"
                value={form.messageRetentionDays}
                onChange={(e) =>
                  setForm({ ...form, messageRetentionDays: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm pt-2">
            <input
              type="checkbox"
              checked={form.subscriptionEnabled}
              onChange={(e) => setForm({ ...form, subscriptionEnabled: e.target.checked })}
            />
            Enable Storefront Opt-In WhatsApp Subscription Form (/privacy)
          </label>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Social Media Links</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Instagram URL</label>
              <input
                type="url"
                value={form.instagram}
                onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                placeholder="https://instagram.com/..."
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Pinterest URL</label>
              <input
                type="url"
                value={form.pinterest}
                onChange={(e) => setForm({ ...form, pinterest: e.target.value })}
                placeholder="https://pinterest.com/..."
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Facebook URL</label>
              <input
                type="url"
                value={form.facebook}
                onChange={(e) => setForm({ ...form, facebook: e.target.value })}
                placeholder="https://facebook.com/..."
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">YouTube URL</label>
              <input
                type="url"
                value={form.youtube}
                onChange={(e) => setForm({ ...form, youtube: e.target.value })}
                placeholder="https://youtube.com/..."
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Privacy &amp; WhatsApp Consent Notice (/privacy)
          </h2>
          <textarea
            rows={5}
            value={form.privacyNoticeContent}
            onChange={(e) => setForm({ ...form, privacyNoticeContent: e.target.value })}
            className="w-full px-3 py-2 text-sm border rounded-lg"
          />
        </div>
      </div>
    </form>
  );
}
