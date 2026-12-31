// @vitest-environment jsdom
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppearanceForm } from "../../admin/src/components/forms/AppearanceForm";
import { SettingsForm } from "../../admin/src/components/forms/SettingsForm";

describe("Admin AppearanceForm & SettingsForm controls", () => {
  it("supports reordering sections, toggling visibility, editing promotional banner, and publishing", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AppearanceForm
        initialSettings={{
          brandName: "Yashi Bridal",
          brandTagline: "Handcrafted Couture",
          logoUrl: "/images/logo.png",
          faviconUrl: "",
          primaryColor: "#2C1810",
          accentColor: "#A67C52",
          announcementBarText: "New 2026 Collection",
          announcementBarEnabled: true,
          heroHeadline: "Heirloom Craftsmanship",
          heroDescription: "Handcrafted couture",
          heroImageUrl: "/images/hero.jpg",
          heroModelUrl: "",
          heroCtaLabel: "Explore",
          heroSecondaryCtaLabel: "Enquire",
          aboutContent: "Crafted in India.",
          promotionalBanner: { enabled: false, title: "Promo Title" },
        }}
        initialSections={[
          {
            id: "sec_1",
            sectionType: "HERO",
            title: "Hero",
            subtitle: "",
            isVisible: true,
            displayOrder: 1,
            config: {},
          },
          {
            id: "sec_2",
            sectionType: "SHOP_BY_CATEGORY",
            title: "Explore by Category",
            subtitle: "",
            isVisible: true,
            displayOrder: 2,
            config: {},
          },
        ]}
        productOptions={[{ id: "p1", name: "Crimson Lehenga", slug: "crimson-lehenga" }]}
        collectionOptions={[{ id: "c1", name: "Royal Zardozi", slug: "royal-zardozi" }]}
        mediaOptions={[]}
        storefrontUrl="https://yashibridal-client-57987t.amplify.app"
      />
    );

    // Move section 2 up
    fireEvent.click(screen.getByRole("button", { name: "Move Explore by Category up" }));
    // Toggle visibility of Hero
    fireEvent.click(screen.getByRole("button", { name: "Toggle 1. Cinematic Hero visibility" }));
    // Expand Options on Explore by Category
    const optionButtons = screen.getAllByRole("button", { name: /Options/i });
    fireEvent.click(optionButtons[0]!);
    expect(screen.getByPlaceholderText("e.g. Atelier Signatures")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Publish Appearance/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/settings", expect.any(Object)));
    const [, reqInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = JSON.parse(String(reqInit.body)) as {
      sections: Array<{ id: string; displayOrder: number; isVisible: boolean; config: { customOrdered?: boolean } }>;
    };
    expect(parsed.sections[0]?.id).toBe("sec_2");
    expect(parsed.sections[0]?.displayOrder).toBe(1);
    expect(parsed.sections[1]?.isVisible).toBe(false);
    expect(parsed.sections[0]?.config?.customOrdered).toBe(true);

    vi.unstubAllGlobals();
  });

  it("submits social links, privacy notice, daily budget, and manual cache purge from SettingsForm", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ revalidated: true, skipped: false }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <SettingsForm
        initialSettings={{
          whatsappEnquiryNumber: "+919907004089",
          businessPhone: "+919907004089",
          businessEmail: "atelier@yashibridal.example.com",
          businessAddress: "Jaipur",
          businessHours: "11 AM - 8 PM",
          socialLinks: { instagram: "https://instagram.com/yashi" },
          defaultEnquiryTemplate: "Hello!",
          privacyNoticeContent: "Privacy terms",
          campaignTimezone: "Asia/Kolkata",
          campaignConcurrency: 5,
          campaignDailyBudgetPaise: 1500000,
          campaignMaxBudgetPaise: 1500000,
          campaignMaxRecipients: 25000,
          analyticsRetentionDays: 180,
          messageRetentionDays: 365,
          subscriptionEnabled: true,
        }}
        integrationsStatus={{
          whatsappMode: "mock",
          whatsappConfigured: false,
          graphApiVersion: "v24.0",
          cloudinaryConfigured: true,
        }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Purge Storefront Cache/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/settings/revalidate", { method: "POST" })
    );

    fireEvent.click(screen.getByRole("button", { name: /Save Settings/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/settings", expect.any(Object))
    );

    vi.unstubAllGlobals();
  });
});
