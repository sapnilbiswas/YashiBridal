"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { formatINR } from "@repo/utils";
import {
  CheckCircle2,
  AlertTriangle,
  Send,
  Rocket,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Input, PageHeader, Select, Textarea } from "../ui";

interface ApprovedTemplate {
  id: string;
  name: string;
  language: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  headerType: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  variables: string[];
}

interface TagOption {
  id: string;
  name: string;
}

interface SegmentOption {
  id: string;
  name: string;
  matchingCount: number;
}

interface ValidationResult {
  summary: {
    totalMatched: number;
    eligibleCount: number;
    duplicateExcluded: number;
    invalidPhoneExcluded: number;
    optedOutExcluded: number;
    suppressedExcluded: number;
    missingConsentExcluded: number;
  };
  costEstimate: {
    eligibleCount: number;
    templateCategory: string;
    estimatedTotalInrPaise: number;
    estimatedDurationMinutes: number;
    disclaimer: string;
  };
}

const WIZARD_STEPS = [
  "1. Details",
  "2. Audience",
  "3. Template",
  "4. Personalize",
  "5. Preview",
  "6. Schedule",
  "7. Confirm",
];

export function CampaignWizard({
  templates,
  tags,
  segments,
  defaultTimezone,
  maxBudgetPaise,
}: {
  templates: ApprovedTemplate[];
  tags: TagOption[];
  segments: SegmentOption[];
  defaultTimezone: string;
  maxBudgetPaise: number;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);

  // Step 1: Details
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [purpose, setPurpose] = useState("COLLECTION_LAUNCH");

  // Step 2: Audience
  const [audienceMode, setAudienceMode] = useState<"ALL_OPTED_IN" | "TAGS" | "SEGMENTS">(
    "ALL_OPTED_IN"
  );
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedSegmentIds, setSelectedSegmentIds] = useState<string[]>([]);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [validating, setValidating] = useState(false);

  // Step 3 & 4: Template & Personalization
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const selectedTemplate = templates.find((t) => t.id === templateId) ?? templates[0];
  const [varMappings, setVarMappings] = useState<
    Record<string, { source: "CONTACT_NAME" | "STATIC" | "OFFER_TEXT"; staticValue: string }>
  >({
    "1": { source: "CONTACT_NAME", staticValue: "Valued Guest" },
    "2": { source: "STATIC", staticValue: "Royal Zardozi 2026" },
  });
  const [headerMediaUrl, setHeaderMediaUrl] = useState("");

  // Step 6: Scheduling
  const [scheduleMode, setScheduleMode] = useState<"NOW" | "LATER">("NOW");
  const [scheduledLocal, setScheduledLocal] = useState("");

  // Step 7: Review, Test Send, Dry Run, Launch
  const [testPhone, setTestPhone] = useState("+919800000000");
  const [testResult, setTestResult] = useState("");
  const [dryRun, setDryRun] = useState(true);
  const [confirmLaunch, setConfirmLaunch] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const buildAudienceConfig = () => ({
    mode: audienceMode,
    ...(audienceMode === "TAGS" ? { tagIds: selectedTagIds } : {}),
    ...(audienceMode === "SEGMENTS" ? { segmentIds: selectedSegmentIds } : {}),
  });

  const runAudienceValidation = async () => {
    setValidating(true);
    setError("");
    try {
      const res = await fetch("/api/campaigns/preview/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audienceConfig: buildAudienceConfig(),
          templateCategory: selectedTemplate?.category ?? "MARKETING",
        }),
      });
      if (res.ok) {
        setValidation(await res.json());
      }
    } finally {
      setValidating(false);
    }
  };

  const renderPreviewBody = () => {
    if (!selectedTemplate) return "";
    let txt = selectedTemplate.bodyText;
    for (const v of selectedTemplate.variables) {
      const map = varMappings[v];
      const sample =
        map?.source === "CONTACT_NAME" ? "Aaradhya Sharma" : map?.staticValue || `{{${v}}}`;
      txt = txt.replaceAll(`{{${v}}}`, sample);
    }
    return txt;
  };

  const createDraftCampaign = async (): Promise<string | null> => {
    if (!selectedTemplate) {
      setError("No approved WhatsApp template selected.");
      return null;
    }
    const mappingsArray = selectedTemplate.variables.map((v) => ({
      variableKey: v,
      source: varMappings[v]?.source ?? "STATIC",
      staticValue: varMappings[v]?.staticValue ?? "",
      fallbackValue: "Guest",
    }));

    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        purpose,
        templateId: selectedTemplate.id,
        audienceConfig: buildAudienceConfig(),
        variableMappings: mappingsArray,
        headerMediaUrl: headerMediaUrl.trim() || null,
        scheduledAt:
          scheduleMode === "LATER" && scheduledLocal
            ? new Date(scheduledLocal).toISOString()
            : null,
        timezone: defaultTimezone,
        dryRun,
      }),
    });

    const json = (await res.json()) as { item?: { id: string }; error?: { message?: string } };
    if (!res.ok || !json.item) {
      setError(json.error?.message || "Failed to create campaign");
      return null;
    }
    return json.item.id;
  };

  const handleTestSend = async () => {
    setError("");
    setTestResult("");
    const id = await createDraftCampaign();
    if (!id) return;
    const res = await fetch(`/api/campaigns/${id}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ testPhone, sampleContactName: "Test Stylist" }),
    });
    const json = (await res.json()) as { ok?: boolean; isMock?: boolean; errorMessage?: string };
    setTestResult(
      json.ok
        ? `Test message dispatched (${json.isMock ? "DEV MOCK MODE" : "LIVE CLOUD API"}). Draft ID: ${id}`
        : `Test send failed: ${json.errorMessage || "Check number"}`
    );
  };

  const handleLaunch = async () => {
    if (!confirmLaunch) {
      setError("Please check the explicit launch confirmation box.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const id = await createDraftCampaign();
      if (!id) return;

      if (scheduleMode === "LATER" && scheduledLocal) {
        router.push(`/campaigns/${id}`);
        return;
      }

      const res = await fetch(`/api/campaigns/${id}/launch`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-idempotency-key": `launch_${id}_${Date.now()}`,
        },
        body: JSON.stringify({ confirmLaunch: true, dryRun }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message || "Launch failed");
        return;
      }
      router.push(`/campaigns/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const WhatsAppBubblePreview = (
    <div className="bg-[#ECE5DD] dark:bg-[#0B141A] border border-slate-200 dark:border-[#232936] rounded-xl p-4 sm:p-5">
      <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-400 mb-2.5">
        WhatsApp Official Business Message Preview
      </p>
      <div className="bg-white dark:bg-[#202C33] rounded-lg p-4 shadow-sm max-w-md space-y-2 text-sm text-slate-900 dark:text-slate-100">
        {selectedTemplate?.headerType === "IMAGE" ? (
          headerMediaUrl ? (
            <img
              src={headerMediaUrl}
              alt="Header preview"
              className="w-full h-36 object-cover rounded"
            />
          ) : (
            <div className="h-28 bg-[#F3EFE9] dark:bg-[#111B21] rounded flex items-center justify-center text-xs text-slate-500">
              [Header Image Preview]
            </div>
          )
        ) : null}
        {selectedTemplate?.headerText ? (
          <p className="font-semibold">{selectedTemplate.headerText}</p>
        ) : null}
        <p className="whitespace-pre-line leading-relaxed">{renderPreviewBody()}</p>
        {selectedTemplate?.footerText ? (
          <p className="text-[11px] text-slate-400 pt-1">{selectedTemplate.footerText}</p>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        eyebrow="Marketing"
        title="Create WhatsApp Campaign"
        description="7-step guided campaign workflow supporting 12,000+ eligible contacts via durable PostgreSQL queue."
      />

      {/* Responsive 7-Step Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 text-xs">
        {WIZARD_STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx + 1)}
            className={`py-2 px-2.5 rounded-lg border font-medium text-center transition-colors ${
              step === idx + 1
                ? "bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] border-transparent"
                : step > idx + 1
                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900"
                : "bg-white dark:bg-[#13161D] text-slate-500 border-slate-200 dark:border-[#232936]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 rounded-xl"
        >
          {error}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-5 sm:p-6 space-y-5">
          {step === 1 ? (
            <div className="space-y-4">
              <h2 className="font-semibold text-base">Step 1 — Campaign Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Campaign Name *</label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Bridal Couture Autumn Launch"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Campaign Purpose</label>
                  <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Internal Description</label>
                <Textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <h2 className="font-semibold text-base">Step 2 — Audience Selection &amp; Consent Filter</h2>
              <div className="flex flex-wrap gap-2">
                {(["ALL_OPTED_IN", "TAGS", "SEGMENTS"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAudienceMode(m)}
                    className={`px-3.5 py-2 text-xs rounded-lg border transition-colors ${
                      audienceMode === m
                        ? "bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] border-transparent font-medium"
                        : "bg-slate-50 dark:bg-[#0F1218] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {m === "ALL_OPTED_IN"
                      ? "All Eligible Opted-In Contacts"
                      : m === "TAGS"
                      ? "Filter by Tags"
                      : "Saved Segments"}
                  </button>
                ))}
              </div>

              {audienceMode === "TAGS" ? (
                <div className="flex flex-wrap gap-2">
                  {tags.map((t) => {
                    const active = selectedTagIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          setSelectedTagIds((prev) =>
                            active ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                          )
                        }
                        className={`px-3 py-1 text-xs rounded-full border ${
                          active
                            ? "bg-[#A67C52] text-white border-transparent"
                            : "bg-white dark:bg-[#0F1218] border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {audienceMode === "SEGMENTS" ? (
                <div className="space-y-2">
                  {segments.map((s) => {
                    const active = selectedSegmentIds.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={(e) =>
                            setSelectedSegmentIds((prev) =>
                              e.target.checked
                                ? [...prev, s.id]
                                : prev.filter((id) => id !== s.id)
                            )
                          }
                        />
                        <span>
                          {s.name} ({s.matchingCount.toLocaleString("en-IN")} contacts)
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : null}

              <Button
                type="button"
                size="sm"
                loading={validating}
                onClick={() => void runAudienceValidation()}
              >
                {validating ? "Validating on Server..." : "Calculate Eligible Audience"}
              </Button>

              {validation ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-[#0F1218] p-4 rounded-xl text-xs border border-slate-200 dark:border-[#232936]">
                  <div>
                    <span className="text-slate-500 block">Total Matched</span>
                    <strong className="text-base">{validation.summary.totalMatched.toLocaleString("en-IN")}</strong>
                  </div>
                  <div>
                    <span className="text-emerald-600 block">Eligible Opted-In</span>
                    <strong className="text-base text-emerald-600">
                      {validation.summary.eligibleCount.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div>
                    <span className="text-red-600 block">Opted-Out Excluded</span>
                    <strong className="text-base text-red-600">
                      {validation.summary.optedOutExcluded.toLocaleString("en-IN")}
                    </strong>
                  </div>
                  <div>
                    <span className="text-red-600 block">Suppressed Excluded</span>
                    <strong>{validation.summary.suppressedExcluded}</strong>
                  </div>
                  <div>
                    <span className="text-amber-600 block">Missing Consent</span>
                    <strong>{validation.summary.missingConsentExcluded}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Duplicates Excluded</span>
                    <strong>{validation.summary.duplicateExcluded}</strong>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <h2 className="font-semibold text-base">Step 3 — Select Approved Meta Template</h2>
              <div className="space-y-2.5">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplateId(t.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                      t.id === templateId
                        ? "border-[#A67C52] bg-[#F5EFE6]/60 dark:bg-[#C8A074]/15"
                        : "border-slate-200 dark:border-[#232936] hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div>
                      <p className="font-mono text-sm font-semibold">{t.name}</p>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{t.bodyText}</p>
                    </div>
                    <Badge variant="gold">{t.category}</Badge>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <h2 className="font-semibold text-base">Step 4 — Message Personalization</h2>
              {selectedTemplate?.variables.length === 0 ? (
                <p className="text-xs text-slate-500">
                  This template has no dynamic {`{{variables}}`} to map.
                </p>
              ) : (
                selectedTemplate?.variables.map((v) => (
                  <div key={v} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                    <span className="text-xs font-mono font-semibold">Variable {`{{${v}}}`}</span>
                    <Select
                      value={varMappings[v]?.source ?? "STATIC"}
                      onChange={(e) =>
                        setVarMappings((prev) => ({
                          ...prev,
                          [v]: {
                            source: e.target.value as "CONTACT_NAME" | "STATIC" | "OFFER_TEXT",
                            staticValue: prev[v]?.staticValue ?? "",
                          },
                        }))
                      }
                    >
                      <option value="CONTACT_NAME">Contact Name</option>
                      <option value="STATIC">Static / Collection Value</option>
                      <option value="OFFER_TEXT">Offer Text</option>
                    </Select>
                    <Input
                      value={varMappings[v]?.staticValue ?? ""}
                      onChange={(e) =>
                        setVarMappings((prev) => ({
                          ...prev,
                          [v]: {
                            source: prev[v]?.source ?? "STATIC",
                            staticValue: e.target.value,
                          },
                        }))
                      }
                      placeholder="Value or fallback"
                    />
                  </div>
                ))
              )}
              {selectedTemplate?.headerType === "IMAGE" ? (
                <div>
                  <label className="block text-xs font-medium mb-1">Header Image HTTPS URL</label>
                  <Input
                    value={headerMediaUrl}
                    onChange={(e) => setHeaderMediaUrl(e.target.value)}
                    placeholder="https://res.cloudinary.com/..."
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 5 ? (
            <div className="space-y-4">
              <h2 className="font-semibold text-base">Step 5 — Message Preview &amp; Test Send</h2>
              {WhatsAppBubblePreview}
              <div className="border-t border-slate-100 dark:border-[#232936] pt-4 space-y-2">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Authorized Test Send
                </p>
                <div className="flex flex-wrap gap-2">
                  <Input
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    className="sm:w-56"
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => void handleTestSend()}>
                    <Send className="w-3.5 h-3.5" /> Send Test
                  </Button>
                </div>
                {testResult ? <p className="text-xs text-emerald-600">{testResult}</p> : null}
              </div>
            </div>
          ) : null}

          {step === 6 ? (
            <div className="space-y-4">
              <h2 className="font-semibold text-base">Step 6 — Scheduling ({defaultTimezone})</h2>
              <div className="flex flex-wrap gap-5 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={scheduleMode === "NOW"}
                    onChange={() => setScheduleMode("NOW")}
                  />
                  Queue Immediately
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={scheduleMode === "LATER"}
                    onChange={() => setScheduleMode("LATER")}
                  />
                  Schedule for Later (Stored in UTC)
                </label>
              </div>
              {scheduleMode === "LATER" ? (
                <div className="max-w-xs">
                  <Input
                    type="datetime-local"
                    value={scheduledLocal}
                    onChange={(e) => setScheduledLocal(e.target.value)}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 7 ? (
            <div className="space-y-5">
              <h2 className="font-semibold text-base">Step 7 — Cost Estimation &amp; Confirmation</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm bg-slate-50 dark:bg-[#0F1218] p-4 rounded-xl border border-slate-200 dark:border-[#232936]">
                <p>
                  <strong>Campaign:</strong> {name || "Untitled"}
                </p>
                <p>
                  <strong>Template:</strong> {selectedTemplate?.name} ({selectedTemplate?.category})
                </p>
                <p>
                  <strong>Eligible Recipients:</strong>{" "}
                  {validation
                    ? validation.summary.eligibleCount.toLocaleString("en-IN")
                    : "Run Step 2 validation"}
                </p>
                <p>
                  <strong>Estimated Cost:</strong>{" "}
                  {validation
                    ? formatINR(validation.costEstimate.estimatedTotalInrPaise)
                    : "Calculated on save"}{" "}
                  (Cap: {formatINR(maxBudgetPaise)})
                </p>
              </div>

              {validation ? (
                <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-3 rounded-xl">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{validation.costEstimate.disclaimer}</span>
                </div>
              ) : null}

              <div className="space-y-3 pt-1">
                <label className="flex items-center gap-2 text-xs sm:text-sm">
                  <input
                    type="checkbox"
                    checked={dryRun}
                    onChange={(e) => setDryRun(e.target.checked)}
                  />
                  <span>
                    <strong>Dry-Run Mode</strong> (validates queue &amp; snapshots audience without
                    sending real WhatsApp messages)
                  </span>
                </label>

                <label className="flex items-start gap-2 text-xs sm:text-sm">
                  <input
                    type="checkbox"
                    checked={confirmLaunch}
                    onChange={(e) => setConfirmLaunch(e.target.checked)}
                  />
                  <span>
                    I confirm the audience consent eligibility, template approval, and estimated
                    campaign budget above.
                  </span>
                </label>
              </div>
            </div>
          ) : null}

          <div className="flex justify-between pt-4 border-t border-slate-100 dark:border-[#232936]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Button>

            {step < 7 ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (step === 1 && !name.trim()) {
                    setError("Enter a campaign name before continuing.");
                    return;
                  }
                  setError("");
                  if (step === 2 && !validation) {
                    void runAudienceValidation();
                  }
                  setStep((s) => Math.min(7, s + 1));
                }}
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            ) : (
              <Button
                type="button"
                loading={submitting}
                onClick={() => void handleLaunch()}
              >
                {dryRun ? <CheckCircle2 className="w-4 h-4" /> : <Rocket className="w-4 h-4" />}
                {submitting
                  ? "Launching..."
                  : dryRun
                  ? "Launch Dry-Run Campaign"
                  : scheduleMode === "LATER"
                  ? "Schedule Campaign"
                  : "Launch Campaign"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
