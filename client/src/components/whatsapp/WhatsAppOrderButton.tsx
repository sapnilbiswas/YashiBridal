"use client";

import React, { useState } from "react";
import { Check, Download, MessageCircle, Share2 } from "lucide-react";
import {
  buildCloudinaryShareJpgUrl,
  buildProductEnquiryMessage,
  safeCreateWhatsAppLink,
} from "@repo/utils";
import { trackAnalyticsClient } from "@/lib/analytics-client";
import {
  copyProductPhotoToClipboard,
  downloadProductPhotoFile,
  shareProductPhotoAndMessage,
} from "@/lib/product-photo-share";

interface WhatsAppOrderButtonProps {
  whatsappNumber: string;
  productId: string;
  productName: string;
  productSlug: string;
  productCode?: string | null;
  variantId?: string | null;
  variantLabel?: string | null;
  quantity: number;
  unitPricePaise: number;
  productImageUrl?: string | null;
  introTemplate?: string;
  mode?: "order" | "question";
  showPhotoActions?: boolean;
  onlyPhotoActions?: boolean;
  className?: string;
}

function isLocalHostname(urlStr: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:|\/|$)/i.test(urlStr);
}

export function WhatsAppOrderButton({
  whatsappNumber,
  productId,
  productName,
  productSlug,
  productCode,
  variantId,
  variantLabel,
  quantity,
  unitPricePaise,
  productImageUrl,
  introTemplate,
  mode = "order",
  showPhotoActions = false,
  onlyPhotoActions = false,
  className = "",
}: WhatsAppOrderButtonProps) {
  const [photoFeedback, setPhotoFeedback] = useState<string>("");

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const productPageUrl = variantId
    ? `${baseUrl}/products/${productSlug}?variant=${encodeURIComponent(variantId)}`
    : `${baseUrl}/products/${productSlug}`;

  const trimmedPhoto = productImageUrl?.trim();
  const absoluteRawPhoto = trimmedPhoto
    ? trimmedPhoto.startsWith("http")
      ? trimmedPhoto
      : `${baseUrl}${trimmedPhoto.startsWith("/") ? "" : "/"}${trimmedPhoto}`
    : null;
  const sharePhotoUrl = absoluteRawPhoto
    ? buildCloudinaryShareJpgUrl(absoluteRawPhoto, 800)
    : null;

  // Strictly emit ONE clean link:
  // On public domains, link to the product URL (whose OG metadata serves the option's JPEG preview).
  // On localhost (unreachable by WhatsApp crawlers), point to the public Cloudinary photo URL when present.
  const usePhotoAsPrimaryLink =
    Boolean(sharePhotoUrl && !isLocalHostname(sharePhotoUrl)) &&
    isLocalHostname(baseUrl);
  const singleLinkUrl = usePhotoAsPrimaryLink ? sharePhotoUrl! : productPageUrl;
  const singleLinkLabel = usePhotoAsPrimaryLink ? "Product Photo" : "Product Link";

  const message =
    mode === "question"
      ? `Hello! I have a question about ${productName}${variantLabel ? ` (${variantLabel})` : ""}.\n\n${singleLinkLabel}:\n${singleLinkUrl}`
      : buildProductEnquiryMessage({
          intro: introTemplate,
          productName,
          productCode,
          variantLabel,
          quantity,
          unitPricePaise,
          productUrl: singleLinkUrl,
          linkLabel: singleLinkLabel,
        });

  const href = safeCreateWhatsAppLink(whatsappNumber, message);
  const photoFilename = `${productSlug}.jpg`;

  if (!href) {
    return (
      <span className="inline-flex items-center justify-center px-5 py-3.5 text-sm bg-[#E7E1D8] text-[#57534E]">
        WhatsApp number pending configuration
      </span>
    );
  }

  const handleOrderOrQuestionClick = () => {
    trackAnalyticsClient({
      eventType:
        mode === "order" ? "WHATSAPP_ORDER_CLICK" : "WHATSAPP_SUPPORT_CLICK",
      productId,
    });
    if (showPhotoActions && sharePhotoUrl) {
      void copyProductPhotoToClipboard(sharePhotoUrl).then((copied) => {
        if (copied) {
          setPhotoFeedback("Photo copied — press ⌘V / Ctrl+V in WhatsApp to attach");
          setTimeout(() => setPhotoFeedback(""), 5000);
        }
      });
    }
  };

  const handleSendWithPhoto = async () => {
    if (!sharePhotoUrl) return;
    trackAnalyticsClient({
      eventType: "WHATSAPP_ORDER_CLICK",
      productId,
    });
    const shared = await shareProductPhotoAndMessage({
      imageUrl: sharePhotoUrl,
      filename: photoFilename,
      title: productName,
      text: message,
    });
    if (shared) {
      setPhotoFeedback("Shared product photo & details");
      setTimeout(() => setPhotoFeedback(""), 4000);
      return;
    }
    const downloaded = await downloadProductPhotoFile(sharePhotoUrl, photoFilename);
    setPhotoFeedback(
      downloaded
        ? "Photo saved to Downloads — attach & send in WhatsApp"
        : "Open Order on WhatsApp to continue"
    );
    setTimeout(() => setPhotoFeedback(""), 5000);
  };

  return (
    <div className="space-y-2">
      {!onlyPhotoActions ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleOrderOrQuestionClick}
          className={`inline-flex items-center justify-center gap-2.5 font-medium transition-[transform,opacity,background-color] duration-150 ease-out active:scale-[0.98] ${className}`}
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>{mode === "order" ? "Order on WhatsApp" : "Ask a Question"}</span>
        </a>
      ) : null}

      {showPhotoActions && sharePhotoUrl ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSendWithPhoto}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs uppercase tracking-[0.12em] font-medium border border-[#E7E1D8] bg-[#FAF8F5] text-[#2C1810] hover:border-[#A67C52] transition-[transform,border-color] duration-150 active:scale-[0.98]"
          >
            <Share2 className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
            <span>Share / Save Photo for WhatsApp</span>
            <Download className="w-3 h-3 text-[#78716C]" />
          </button>
        </div>
      ) : null}

      {photoFeedback ? (
        <p
          role="status"
          className="text-xs text-[#1F6F50] inline-flex items-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5 shrink-0" />
          <span>{photoFeedback}</span>
        </p>
      ) : null}
    </div>
  );
}
