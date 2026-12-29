"use client";

import React, { useMemo, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { ColorSwatchFacet, FacetBucket } from "@repo/types";

interface VisualColorFilterProps {
  colorFamilies: FacetBucket[];
  shades: ColorSwatchFacet[];
  selectedFamilies: string[];
  selectedShades: string[];
  onToggleFamily: (family: string) => void;
  onToggleShade: (shade: string) => void;
}

export function SwatchDisc({
  shade,
  size = "md",
}: {
  shade: Pick<
    ColorSwatchFacet,
    "hexPrimary" | "hexSecondary" | "isDualTone" | "isMetallic" | "isMulticolour"
  >;
  size?: "xs" | "sm" | "md";
}) {
  const dim =
    size === "xs"
      ? "w-3 h-3"
      : size === "sm"
        ? "w-4 h-4"
        : "w-6 h-6";

  const background = shade.isMulticolour
    ? `conic-gradient(from 45deg, ${shade.hexPrimary}, #D99B26, #196146, #1E3F8A, #D87A8A, ${shade.hexPrimary})`
    : shade.isDualTone && shade.hexSecondary
      ? `linear-gradient(135deg, ${shade.hexPrimary} 50%, ${shade.hexSecondary} 50%)`
      : shade.isMetallic
        ? `linear-gradient(135deg, ${shade.hexPrimary} 20%, ${shade.hexSecondary || "#F5EEDB"} 55%, ${shade.hexPrimary} 90%)`
        : shade.hexPrimary;

  return (
    <span
      aria-hidden="true"
      className={`${dim} rounded-full inline-block shrink-0 border border-[#1C1917]/20 shadow-inner`}
      style={{ background }}
    />
  );
}

export function VisualColorFilter({
  colorFamilies,
  shades,
  selectedFamilies,
  selectedShades,
  onToggleFamily,
  onToggleShade,
}: VisualColorFilterProps) {
  const [showAllShades, setShowAllShades] = useState(false);

  const groupedShades = useMemo(() => {
    const groups = new Map<string, ColorSwatchFacet[]>();
    for (const s of shades) {
      if (
        selectedFamilies.length > 0 &&
        !selectedFamilies.includes(s.colorFamily)
      ) {
        continue;
      }
      const list = groups.get(s.colorFamily) ?? [];
      list.push(s);
      groups.set(s.colorFamily, list);
    }
    return Array.from(groups.entries());
  }, [shades, selectedFamilies]);

  const visibleGroups = showAllShades ? groupedShades : groupedShades.slice(0, 4);

  return (
    <div className="space-y-4">
      {colorFamilies.length > 0 ? (
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-medium">
            Colour Family
          </p>
          <div className="flex flex-wrap gap-1.5">
            {colorFamilies.map((fam) => {
              const selected = selectedFamilies.includes(fam.value);
              return (
                <button
                  key={fam.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onToggleFamily(fam.value)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs border transition-colors ${
                    selected
                      ? "bg-[#2C1810] text-white border-[#2C1810]"
                      : "bg-white text-[#57534E] border-[#E7E1D8] hover:border-[#A67C52]"
                  }`}
                >
                  <span>{fam.label}</span>
                  <span
                    className={`text-[10px] ${
                      selected ? "text-[#E5C89B]" : "text-[#78716C]"
                    }`}
                  >
                    ({fam.count})
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {shades.length > 0 ? (
        <div className="space-y-3">
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#78716C] font-medium">
            Exotic Shades
          </p>
          <div className="space-y-3">
            {visibleGroups.map(([familyName, familyShades]) => (
              <div key={familyName} className="space-y-1.5">
                <p className="text-[11px] text-[#78716C]">{familyName}</p>
                <div className="flex flex-wrap gap-1.5">
                  {familyShades.map((shade) => {
                    const selected = selectedShades.includes(shade.shadeName);
                    return (
                      <button
                        key={shade.shadeName}
                        type="button"
                        aria-pressed={selected}
                        title={`${shade.shadeName} (${shade.count})`}
                        onClick={() => onToggleShade(shade.shadeName)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-left border transition-colors ${
                          selected
                            ? "border-[#A67C52] bg-[#FAF5EE] ring-1 ring-[#A67C52]"
                            : "border-[#E7E1D8] bg-white hover:border-[#A67C52]/60"
                        }`}
                      >
                        <span className="relative inline-flex items-center justify-center shrink-0">
                          <SwatchDisc shade={shade} size="sm" />
                          {selected ? (
                            <Check
                              className="w-2.5 h-2.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] absolute"
                              aria-hidden="true"
                            />
                          ) : null}
                        </span>
                        <span className="text-[11px] font-medium text-[#1C1917] whitespace-nowrap">
                          {shade.shadeName}
                        </span>
                        <span className="text-[10px] text-[#78716C] shrink-0">
                          ({shade.count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {groupedShades.length > 4 ? (
            <button
              type="button"
              onClick={() => setShowAllShades((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#8E6640] hover:text-[#2C1810]"
            >
              <span>
                {showAllShades
                  ? "Show fewer shade families"
                  : `View all ${groupedShades.length} shade families`}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  showAllShades ? "rotate-180" : ""
                }`}
              />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
