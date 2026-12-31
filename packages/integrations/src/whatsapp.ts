import crypto from "node:crypto";
import { validateWhatsAppSendMode } from "@repo/config/env";
import { createLogger } from "@repo/utils";
import type { TemplateApprovalStatus, TemplateCategory } from "@repo/types";

const logger = createLogger("integrations:whatsapp");

export type WhatsAppErrorCategory =
  | "NONE"
  | "RATE_LIMITED"
  | "TRANSIENT"
  | "PERMANENT"
  | "AMBIGUOUS_TIMEOUT"
  | "ACCOUNT_RESTRICTED";

export interface SendTemplateMessageInput {
  toE164: string;
  templateName: string;
  language: string;
  bodyVariables: string[];
  headerMediaUrl?: string | null;
  headerType?: string;
}

export interface SendMessageResult {
  ok: boolean;
  isMock: boolean;
  providerMessageId?: string;
  httpStatus: number;
  errorCategory: WhatsAppErrorCategory;
  errorCode?: string;
  errorMessage?: string;
  retryAfterSeconds?: number;
}

export interface SyncedMetaTemplate {
  metaTemplateId: string;
  name: string;
  language: string;
  category: TemplateCategory;
  approvalStatus: TemplateApprovalStatus;
  headerType: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  buttons: unknown[];
  variables: string[];
}

export interface WhatsAppConnectionStatus {
  mode: "live" | "mock";
  configured: boolean;
  graphApiVersion: string;
  hasWebhookSecret: boolean;
  hasVerifyToken: boolean;
  phoneNumberIdMasked: string | null;
  wabaIdMasked: string | null;
  warning?: string;
}

function maskId(val?: string): string | null {
  if (!val || val.length < 6) return val ? "***" : null;
  return `${val.slice(0, 3)}***${val.slice(-3)}`;
}

export function getWhatsAppConnectionStatus(): WhatsAppConnectionStatus {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const requestedMode = (process.env.WHATSAPP_SEND_MODE === "live" ? "live" : "mock") as
    | "live"
    | "mock";
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const wabaId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
  const version = process.env.WHATSAPP_GRAPH_API_VERSION?.trim() || "v24.0";

  let mode: "live" | "mock" = requestedMode;
  let configured: boolean;
  let warning: string | undefined;

  try {
    const validated = validateWhatsAppSendMode(nodeEnv, requestedMode, token, phoneId);
    mode = validated.mode;
    configured = validated.configured;
    warning = validated.warning;
  } catch (err) {
    configured = false;
    warning = err instanceof Error ? err.message : "WhatsApp credentials pending configuration.";
  }

  return {
    mode,
    configured,
    graphApiVersion: version,
    hasWebhookSecret: Boolean(process.env.WHATSAPP_APP_SECRET?.trim()),
    hasVerifyToken: Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim()),
    phoneNumberIdMasked: maskId(phoneId),
    wabaIdMasked: maskId(wabaId),
    warning,
  };
}

/**
 * Verifies Meta X-Hub-Signature-256 webhook signature against the raw request body
 * using constant-time comparison.
 */
export function verifyMetaWebhookSignature(
  rawBody: string | Buffer,
  signatureHeader: string | null,
  appSecret = process.env.WHATSAPP_APP_SECRET
): boolean {
  if (!appSecret || !signatureHeader) return false;
  if (!signatureHeader.startsWith("sha256=")) return false;

  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody)
    .digest("hex");
  const actualHex = signatureHeader.slice("sha256=".length);

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const actualBuf = Buffer.from(actualHex, "utf8");

  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function classifyMetaError(
  httpStatus: number,
  metaErrorCode?: number
): WhatsAppErrorCategory {
  if (httpStatus === 429 || metaErrorCode === 130429 || metaErrorCode === 80007) {
    return "RATE_LIMITED";
  }
  if (metaErrorCode === 131031 || metaErrorCode === 131048 || metaErrorCode === 368) {
    return "ACCOUNT_RESTRICTED";
  }
  if (
    httpStatus === 400 ||
    metaErrorCode === 131026 || // message undeliverable
    metaErrorCode === 132000 || // template param mismatch
    metaErrorCode === 132001 || // template does not exist
    metaErrorCode === 132015 // template paused
  ) {
    return "PERMANENT";
  }
  if (httpStatus >= 500 || httpStatus === 408) {
    return "TRANSIENT";
  }
  return "PERMANENT";
}

function extractBodyVariables(bodyText: string): string[] {
  const matches = bodyText.matchAll(/\{\{(\d+)\}\}/g);
  const set = new Set<string>();
  for (const m of matches) {
    if (m[1]) set.add(m[1]);
  }
  return Array.from(set).sort((a, b) => Number(a) - Number(b));
}

export async function sendTemplateViaCloudApi(
  input: SendTemplateMessageInput
): Promise<SendMessageResult> {
  const status = getWhatsAppConnectionStatus();

  if (status.mode === "mock") {
    return simulateMockSend(input);
  }

  const version = status.graphApiVersion;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN!;
  const recipientDigits = input.toE164.replace(/\D/g, "");

  const components: Array<Record<string, unknown>> = [];
  if (
    input.headerMediaUrl &&
    (input.headerType === "IMAGE" || input.headerType === "VIDEO" || input.headerType === "DOCUMENT")
  ) {
    const mediaKey = input.headerType.toLowerCase();
    components.push({
      type: "header",
      parameters: [{ type: mediaKey, [mediaKey]: { link: input.headerMediaUrl } }],
    });
  }
  if (input.bodyVariables.length > 0) {
    components.push({
      type: "body",
      parameters: input.bodyVariables.map((val) => ({ type: "text", text: val })),
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const res = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipientDigits,
          type: "template",
          template: {
            name: input.templateName,
            language: { code: input.language },
            ...(components.length > 0 ? { components } : {}),
          },
        }),
        signal: controller.signal,
      }
    );

    const json = (await res.json()) as {
      messages?: Array<{ id: string }>;
      error?: { code?: number; message?: string };
    };

    if (res.ok && json.messages?.[0]?.id) {
      return {
        ok: true,
        isMock: false,
        providerMessageId: json.messages[0].id,
        httpStatus: res.status,
        errorCategory: "NONE",
      };
    }

    const code = json.error?.code;
    const category = classifyMetaError(res.status, code);
    const retryAfterHeader = res.headers.get("retry-after");

    return {
      ok: false,
      isMock: false,
      httpStatus: res.status,
      errorCategory: category,
      errorCode: code ? String(code) : `HTTP_${res.status}`,
      errorMessage: json.error?.message || "Meta Cloud API request failed",
      retryAfterSeconds: retryAfterHeader ? Number(retryAfterHeader) || 15 : undefined,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    logger.error("WhatsApp Cloud API request error", {
      isAbort,
      message: err instanceof Error ? err.message : "Unknown network error",
    });
    return {
      ok: false,
      isMock: false,
      httpStatus: isAbort ? 504 : 503,
      errorCategory: isAbort ? "AMBIGUOUS_TIMEOUT" : "TRANSIENT",
      errorCode: isAbort ? "TIMEOUT_AMBIGUOUS" : "NETWORK_ERROR",
      errorMessage: isAbort
        ? "Provider timed out; outcome ambiguous, do not blindly resend."
        : "Transient network error contacting Meta Graph API.",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendFreeformTextViaCloudApi(params: {
  toE164: string;
  textBody: string;
}): Promise<SendMessageResult> {
  const status = getWhatsAppConnectionStatus();
  if (status.mode === "mock") {
    return {
      ok: true,
      isMock: true,
      providerMessageId: `mock_wamid_${crypto.randomUUID()}`,
      httpStatus: 200,
      errorCategory: "NONE",
    };
  }

  const version = status.graphApiVersion;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID!;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN!;
  const recipientDigits = params.toE164.replace(/\D/g, "");

  const res = await fetch(
    `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipientDigits,
        type: "text",
        text: { preview_url: false, body: params.textBody },
      }),
    }
  );

  const json = (await res.json()) as {
    messages?: Array<{ id: string }>;
    error?: { code?: number; message?: string };
  };

  if (res.ok && json.messages?.[0]?.id) {
    return {
      ok: true,
      isMock: false,
      providerMessageId: json.messages[0].id,
      httpStatus: res.status,
      errorCategory: "NONE",
    };
  }

  return {
    ok: false,
    isMock: false,
    httpStatus: res.status,
    errorCategory: classifyMetaError(res.status, json.error?.code),
    errorCode: json.error?.code ? String(json.error.code) : `HTTP_${res.status}`,
    errorMessage: json.error?.message || "Failed to send WhatsApp message",
  };
}

export async function syncTemplatesFromCloudApi(): Promise<{
  isMock: boolean;
  templates: SyncedMetaTemplate[];
}> {
  const status = getWhatsAppConnectionStatus();
  const wabaId = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim();
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (status.mode === "mock" || !wabaId || !token) {
    return {
      isMock: true,
      templates: [
        {
          metaTemplateId: "mock_tmpl_royal_zardozi_launch",
          name: "royal_zardozi_launch_2026",
          language: "en",
          category: "MARKETING",
          approvalStatus: "APPROVED",
          headerType: "IMAGE",
          headerText: null,
          bodyText:
            "Namaste {{1}}, our Royal Zardozi 2026 bridal collection is now unveiled. Explore {{2}} and book a private WhatsApp styling session with Yashi Bridal.",
          footerText: "Reply STOP to opt out of updates.",
          buttons: [
            {
              type: "URL",
              text: "View Collection",
              url: "https://example.com/collections/royal-zardozi-2026",
            },
          ],
          variables: ["1", "2"],
        },
        {
          metaTemplateId: "mock_tmpl_festive_trousseau",
          name: "festive_trousseau_edit",
          language: "en",
          category: "MARKETING",
          approvalStatus: "APPROVED",
          headerType: "TEXT",
          headerText: "Festive Trousseau Showcase",
          bodyText:
            "Hello {{1}}, discover our newest Banarasi silks and bridal silhouettes: {{2}}. Tap below or reply to speak with our stylists.",
          footerText: "Reply STOP to unsubscribe.",
          buttons: [{ type: "QUICK_REPLY", text: "Speak with Stylist" }],
          variables: ["1", "2"],
        },
      ],
    };
  }

  const res = await fetch(
    `https://graph.facebook.com/${status.graphApiVersion}/${wabaId}/message_templates?limit=100`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to fetch Meta templates (${res.status}): ${errText}`);
  }

  const json = (await res.json()) as {
    data?: Array<{
      id: string;
      name: string;
      language: string;
      category: TemplateCategory;
      status: TemplateApprovalStatus;
      components?: Array<{
        type: string;
        format?: string;
        text?: string;
        buttons?: unknown[];
      }>;
    }>;
  };

  const templates: SyncedMetaTemplate[] = (json.data ?? []).map((t) => {
    const header = t.components?.find((c) => c.type === "HEADER");
    const body = t.components?.find((c) => c.type === "BODY");
    const footer = t.components?.find((c) => c.type === "FOOTER");
    const buttonsComp = t.components?.find((c) => c.type === "BUTTONS");
    const bodyText = body?.text ?? "";

    return {
      metaTemplateId: t.id,
      name: t.name,
      language: t.language,
      category: t.category,
      approvalStatus: t.status,
      headerType: header?.format ?? (header?.text ? "TEXT" : "NONE"),
      headerText: header?.text ?? null,
      bodyText,
      footerText: footer?.text ?? null,
      buttons: buttonsComp?.buttons ?? [],
      variables: extractBodyVariables(bodyText),
    };
  });

  return { isMock: false, templates };
}

/**
 * Deterministic development-only mock adapter.
 * Simulates transient rate-limits, temporary 503s, and permanent errors for specific
 * synthetic test phone patterns (ending in 9998/9997/9996) so automated tests
 * and 12K load tests can verify retry and failure classification reliably.
 */
async function simulateMockSend(
  input: SendTemplateMessageInput
): Promise<SendMessageResult> {
  //Tiny deterministic delay when not explicitly disabled
  if (process.env.MOCK_WHATSAPP_DELAY_MS) {
    const delay = Number(process.env.MOCK_WHATSAPP_DELAY_MS) || 0;
    if (delay > 0) await new Promise((r) => setTimeout(r, delay));
  }

  if (input.toE164.endsWith("9999")) {
    return {
      ok: false,
      isMock: true,
      httpStatus: 429,
      errorCategory: "RATE_LIMITED",
      errorCode: "130429",
      errorMessage: "Simulated Meta rate limit hit",
      retryAfterSeconds: 1,
    };
  }
  if (input.toE164.endsWith("9998")) {
    return {
      ok: false,
      isMock: true,
      httpStatus: 503,
      errorCategory: "TRANSIENT",
      errorCode: "HTTP_503",
      errorMessage: "Simulated transient upstream failure",
    };
  }
  if (input.toE164.endsWith("9997")) {
    return {
      ok: false,
      isMock: true,
      httpStatus: 400,
      errorCategory: "PERMANENT",
      errorCode: "131026",
      errorMessage: "Simulated undeliverable WhatsApp account",
    };
  }
  if (input.toE164.endsWith("9996")) {
    return {
      ok: false,
      isMock: true,
      httpStatus: 504,
      errorCategory: "AMBIGUOUS_TIMEOUT",
      errorCode: "TIMEOUT_AMBIGUOUS",
      errorMessage: "Simulated ambiguous timeout; held for reconciliation",
    };
  }

  return {
    ok: true,
    isMock: true,
    providerMessageId: `mock_wamid_${crypto.randomUUID()}`,
    httpStatus: 200,
    errorCategory: "NONE",
  };
}
