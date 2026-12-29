import React from "react";
import { buildCloudinaryUrl } from "@repo/utils";

interface HomepageEntranceProps {
  brandName: string;
  logoUrl?: string | null;
}

/**
 * Bespoke, lightweight SVG + CSS luxury brand film entrance (0-1200ms).
 * Renders purely above the simultaneously SSR'd homepage inside RootLayout (`z-[60]`),
 * remaining `display: none` unless `html[data-yb-entrance="active"]` is set synchronously
 * on the first homepage visit per browser session without `prefers-reduced-motion`.
 *
 * Layer choreography:
 * 1. 0-240ms: Atmospheric espresso studio canvas + centered concentric SVG stroke-dashoffset rings
 * 2. 150-640ms: Real-time handwritten calligraphic brand reveal + animated flourish underline
 * 3. 340-840ms: Asymmetrical overlapping curved geometric compositions masked inside the canvas
 * 4. 710-1200ms: Expanding central circular mask portal + luminous rim unveiling the live homepage
 */
export function HomepageEntrance({ brandName, logoUrl }: HomepageEntranceProps) {
  return (
    <div
      className="yb-entrance-curtain fixed inset-0 z-[60] pointer-events-none select-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Layer 1, 3 & 4 Masked Backdrop Stage: Everything inside <g mask="url(#yb-portal-mask)">
          gets cleanly sliced away by the expanding circular aperture at 710-1200ms */}
      <svg
        className="yb-portal-backdrop absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="yb-atelier-glow" cx="50%" cy="48%" r="68%">
            <stop offset="0%" stopColor="#351E14" />
            <stop offset="52%" stopColor="#1E110B" />
            <stop offset="100%" stopColor="#120905" />
          </radialGradient>
          <radialGradient id="yb-crescent-warm" cx="35%" cy="65%" r="70%">
            <stop offset="0%" stopColor="#5C3824" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#26140D" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="yb-crescent-silk" cx="65%" cy="35%" r="72%">
            <stop offset="0%" stopColor="#FAF8F5" stopOpacity="0.09" />
            <stop offset="100%" stopColor="#FAF8F5" stopOpacity="0" />
          </radialGradient>
          <mask id="yb-portal-mask">
            <rect width="100%" height="100%" fill="white" />
            <circle
              cx="50%"
              cy="50%"
              r="120"
              fill="black"
              className="yb-portal-hole"
            />
          </mask>
        </defs>

        <g mask="url(#yb-portal-mask)">
          {/* Espresso studio backdrop */}
          <rect width="100%" height="100%" fill="url(#yb-atelier-glow)" />

          {/* Layer 3: Asymmetrical curved tonal shapes positioned from corners (masked smoothly by portal) */}
          <circle
            cx="88%"
            cy="14%"
            r="38vmax"
            fill="url(#yb-crescent-warm)"
            stroke="#D4B483"
            strokeOpacity="0.22"
            strokeWidth="1"
            className="yb-geo-arc-tr"
          />
          <circle
            cx="12%"
            cy="88%"
            r="42vmax"
            fill="url(#yb-crescent-silk)"
            stroke="#FAF8F5"
            strokeOpacity="0.14"
            strokeWidth="1"
            className="yb-geo-arc-bl"
          />
        </g>

        {/* Layer 4 Luminous Gold Rim: rides the exact edge of the expanding circular portal */}
        <circle
          cx="50%"
          cy="50%"
          r="120"
          fill="none"
          stroke="#D4B483"
          strokeOpacity="0.85"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          className="yb-portal-rim"
        />
      </svg>

      {/* Layer 1 Centered Concentric SVG Rings Stage (centered cleanly via CSS translate3d(-50%, -50%, 0) only) */}
      <svg
        viewBox="0 0 1000 1000"
        className="yb-rings-stage absolute left-1/2 top-1/2 w-[136vmin] h-[136vmin] md:w-[114vmin] md:h-[114vmin]"
        fill="none"
        aria-hidden="true"
      >
        {/* Outer architectural monument ring */}
        <circle
          cx="500"
          cy="500"
          r="445"
          stroke="#A67C52"
          strokeOpacity="0.38"
          strokeWidth="1.1"
          pathLength="100"
          className="yb-ring-outer"
        />
        {/* Counter-rotating asymmetric broken couture arc */}
        <g className="yb-ring-mid-rotator">
          <circle
            cx="500"
            cy="500"
            r="352"
            stroke="#D4B483"
            strokeOpacity="0.58"
            strokeWidth="1.25"
            strokeDasharray="32 9 16 10 24 9"
            pathLength="100"
            className="yb-ring-mid"
          />
          <circle
            cx="852"
            cy="500"
            r="3.4"
            fill="#D4B483"
            fillOpacity="0.85"
          />
        </g>
        {/* Inner meridian ring with fine zardozi rotation */}
        <g className="yb-ring-inner-rotator">
          <circle
            cx="500"
            cy="500"
            r="262"
            stroke="#FAF8F5"
            strokeOpacity="0.28"
            strokeWidth="0.95"
            pathLength="100"
            className="yb-ring-inner"
          />
          <circle
            cx="500"
            cy="238"
            r="3"
            fill="#FAF8F5"
            fillOpacity="0.72"
          />
        </g>
        {/* Framing halo circling the calligraphic wordmark */}
        <circle
          cx="500"
          cy="500"
          r="168"
          stroke="#D4B483"
          strokeOpacity="0.55"
          strokeWidth="1.1"
          pathLength="100"
          className="yb-ring-aperture"
        />
      </svg>

      {/* Layer 2: Handwritten Calligraphic Brand Reveal + Animated Flourish Underline */}
      <div className="yb-entrance-signature relative z-10 flex h-full w-full flex-col items-center justify-center px-6 text-center">
        {logoUrl ? (
          <div className="yb-signature-crest mb-3.5 h-10 w-10 overflow-hidden rounded-full border border-[#D4B483]/50 bg-[#2C1810]/80 p-0.5 shadow-lg">
            <img
              src={buildCloudinaryUrl(logoUrl, 400, "1:1")}
              alt=""
              width={40}
              height={40}
              decoding="sync"
              className="h-full w-full rounded-full object-cover"
            />
          </div>
        ) : (
          <div
            className="yb-signature-crest mb-3 flex h-7 w-7 items-center justify-center rounded-full border border-[#D4B483]/50"
            aria-hidden="true"
          >
            <span className="h-1.5 w-1.5 rotate-45 bg-[#D4B483]" />
          </div>
        )}

        <div className="yb-handwritten-reveal relative inline-block px-3 sm:px-5">
          <span className="font-signature block text-[2.95rem] leading-[1.12] tracking-[0.01em] text-[#FAF8F5] sm:text-[4.5rem] md:text-[5.25rem]">
            {brandName}
          </span>
        </div>

        {/* Animated calligraphic signature flourish underline */}
        <svg
          viewBox="0 0 360 36"
          className="yb-signature-underline mt-1 h-6 w-52 sm:h-7 sm:w-72"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M 18 22 C 92 7, 178 29, 258 14 C 296 7, 326 12, 342 20"
            stroke="#D4B483"
            strokeWidth="1.5"
            strokeLinecap="round"
            pathLength="100"
            className="yb-underline-stroke"
          />
          <circle
            cx="346"
            cy="21"
            r="2"
            fill="#D4B483"
            className="yb-underline-dot"
          />
        </svg>

        <span className="yb-signature-atelier mt-2 text-[11px] font-medium uppercase tracking-[0.3em] text-[#E5C89B] sm:text-xs">
          by New Prem Nagar
        </span>
        <span className="yb-signature-atelier mt-1 text-[10px] font-medium uppercase tracking-[0.36em] text-[#D4B483]/80 sm:text-[10.5px]">
          Bridal Couture Atelier
        </span>
      </div>
    </div>
  );
}
