// @vitest-environment jsdom
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProductCard, type ProductCardData } from "@/components/products/ProductCard";
import { ProductDetailView, type ProductDetailData } from "@/components/products/ProductDetailView";
import { WhatsAppOrderButton } from "@/components/whatsapp/WhatsAppOrderButton";
import { SubscribeForm } from "@/components/whatsapp/SubscribeForm";
import { HeroSection } from "@/components/home/HeroSection";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CategoryNavCarousel } from "@/components/categories/CategoryNavCarousel";
import { VisualColorFilter } from "@/components/products/VisualColorFilter";
import { GlobalSearchOverlay } from "@/components/search/GlobalSearchOverlay";
import { CatalogueBrowser } from "@/components/products/CatalogueBrowser";
import { EditorialCarousel } from "@/components/ui/EditorialCarousel";
import { InfiniteCarousel } from "@/components/ui/InfiniteCarousel";
import RootTemplate from "@/app/template";
import { HomepageEntrance } from "@/components/home/HomepageEntrance";
import {
  ENTRANCE_DURATION_MS,
  ENTRANCE_INLINE_SCRIPT,
  HOMEPAGE_ENTRANCE_KEY,
  markHomepageEntranceSeen,
  shouldPlayHomepageEntrance,
} from "@/lib/entrance-gate";
import {
  CatalogueGridSkeleton,
  CataloguePageSkeleton,
  IndexShowcaseSkeleton,
  ProductDetailSkeleton,
} from "@/components/ui/StorefrontSkeletons";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [k: string]: unknown;
  }) => React.createElement("a", { href, ...rest }, children),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/analytics-client", () => ({
  trackAnalyticsClient: vi.fn(),
}));

const sampleCardProduct: ProductCardData = {
  id: "prod_1",
  slug: "maharani-crimson-zardozi-lehenga",
  name: "Maharani Crimson Zardozi Lehenga",
  shortDescription: "Handcrafted bridal silk lehenga with zardozi embroidery.",
  basePricePaise: 14500000,
  originalPricePaise: 16500000,
  category: { name: "Bridal Lehengas", slug: "bridal-lehengas" },
  images: [
    {
      secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/bridal/front.jpg",
      altText: "Front view",
      format: "jpg",
    },
    {
      secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/bridal/back.jpg",
      altText: "Back detail",
      format: "jpg",
    },
    {
      secureUrl: "https://res.cloudinary.com/demo/video/upload/v1/bridal/runway.mp4",
      altText: "Runway clip",
      format: "mp4",
    },
  ],
  variants: [
    { id: "v1", name: "Sindoori Crimson" },
    { id: "v2", name: "Deep Maroon" },
  ],
};

describe("Client UI Components: ProductCard", () => {
  it("renders smart 4:5 crop URL, option count, video badge, and switches photos on gallery arrow click", () => {
    render(<ProductCard product={sampleCardProduct} eager />);

    expect(screen.getByText("Maharani Crimson Zardozi Lehenga")).toBeInTheDocument();
    expect(screen.getByText("₹1,45,000")).toBeInTheDocument();
    expect(screen.getByText("₹1,65,000")).toBeInTheDocument();
    expect(screen.getByText("2 options")).toBeInTheDocument();
    expect(screen.getByText("Video")).toBeInTheDocument();

    const img = screen.getByRole("img", { name: "Front view" }) as HTMLImageElement;
    expect(img).toHaveAttribute("loading", "eager");
    expect(img.src).toContain("w_800,h_1000,c_fill,g_auto");

    fireEvent.click(
      screen.getByRole("button", { name: "Next photo of Maharani Crimson Zardozi Lehenga" })
    );
    const nextImg = screen.getByRole("img", { name: "Back detail" });
    expect(nextImg).toBeInTheDocument();
    fireEvent.load(nextImg);
    expect(nextImg.className).toContain("opacity-100");
  });

  it("applies bounded GPU stagger delays (<= 30ms step per card)", () => {
    const { container } = render(
      <>
        <ProductCard product={sampleCardProduct} staggerIndex={0} />
        <ProductCard product={sampleCardProduct} staggerIndex={2} />
        <ProductCard product={sampleCardProduct} staggerIndex={20} />
      </>
    );

    const cards = Array.from(container.querySelectorAll("article"));
    expect(cards[0]!.className).toContain("animate-card-enter");
    expect(cards[0]!.style.animationDelay).toBe("");
    expect(cards[1]!.style.animationDelay).toBe("48ms");
    expect(cards[2]!.style.animationDelay).toBe("240ms");
  });
});

describe("Client UI Components: Route Transitions & Skeleton Loaders", () => {
  it("renders lightweight CSS route transition wrapper without blocking children", () => {
    const { container } = render(
      <RootTemplate>
        <main>Loaded Page</main>
      </RootTemplate>
    );
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.className).toContain("animate-route-enter");
    expect(screen.getByText("Loaded Page")).toBeInTheDocument();
  });

  it("renders accessible matching skeleton states for catalogue, detail, and index routes", () => {
    const { rerender } = render(<CataloguePageSkeleton />);
    expect(screen.getByRole("status", { name: /Loading curated pieces/i })).toBeInTheDocument();

    rerender(<CatalogueGridSkeleton count={3} />);
    expect(screen.getByRole("status", { name: /Loading curated pieces/i })).toBeInTheDocument();

    rerender(<ProductDetailSkeleton />);
    expect(screen.getByRole("status", { name: /Loading product details/i })).toBeInTheDocument();

    rerender(<IndexShowcaseSkeleton darkHeader />);
    expect(screen.getByRole("status", { name: /Loading curated overview/i })).toBeInTheDocument();
  });
});

describe("Client UI Components: First-Visit Homepage Entrance (0-1200ms)", () => {
  it("plays once per browser session on `/`, skips inner navigation, stays <= 1.5s, and respects reduced motion", () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    expect(ENTRANCE_DURATION_MS).toBeGreaterThanOrEqual(1000);
    expect(ENTRANCE_DURATION_MS).toBeLessThanOrEqual(1500);
    expect(ENTRANCE_INLINE_SCRIPT).toContain(HOMEPAGE_ENTRANCE_KEY);
    expect(ENTRANCE_INLINE_SCRIPT).toContain("prefers-reduced-motion: reduce");

    expect(
      shouldPlayHomepageEntrance({ pathname: "/products", reducedMotion: false, storage: fakeStorage })
    ).toBe(false);
    expect(
      shouldPlayHomepageEntrance({ pathname: "/", reducedMotion: true, storage: fakeStorage })
    ).toBe(false);
    expect(
      shouldPlayHomepageEntrance({ pathname: "/", reducedMotion: false, storage: fakeStorage })
    ).toBe(true);

    markHomepageEntranceSeen(fakeStorage);
    expect(
      shouldPlayHomepageEntrance({ pathname: "/", reducedMotion: false, storage: fakeStorage })
    ).toBe(false);
  });

  it("renders non-blocking bespoke HomepageEntrance SVG layers, circular portal mask, and handwritten signature", () => {
    const { container } = render(
      <HomepageEntrance
        brandName="Yashi Bridal"
        logoUrl="https://res.cloudinary.com/demo/image/upload/v1/logo.jpg"
      />
    );
    const curtain = container.firstElementChild as HTMLElement;
    expect(curtain).toHaveAttribute("aria-hidden", "true");
    expect(curtain.className).toContain("pointer-events-none");
    expect(curtain.className).toContain("yb-entrance-curtain");
    expect(screen.getByText("Yashi Bridal")).toBeInTheDocument();
    expect(screen.getByText("by New Prem Nagar")).toBeInTheDocument();
    expect(container.querySelector(".yb-portal-hole")).toBeInTheDocument();
    expect(container.querySelector(".yb-ring-outer")).toBeInTheDocument();
    expect(container.querySelector(".yb-ring-mid")).toBeInTheDocument();
    expect(container.querySelector(".yb-underline-stroke")).toBeInTheDocument();
  });

  it("SiteHeader closes Categories when Collections is hovered/focused so dropdowns never overlap", () => {
    render(
      <SiteHeader
        brandName="Yashi Bridal"
        announcementEnabled={false}
        announcementText=""
        whatsappNumber="+919907004089"
        categories={[{ id: "c1", name: "Bridal Lehengas", slug: "bridal-lehengas" }]}
        collections={[{ id: "col1", name: "Royal Zardozi", slug: "royal-zardozi" }]}
      />
    );

    const catBtn = screen.getByRole("button", { name: /Categories/i });
    const colBtn = screen.getByRole("button", { name: /Collections/i });

    fireEvent.click(catBtn);
    expect(catBtn).toHaveAttribute("aria-expanded", "true");
    expect(colBtn).toHaveAttribute("aria-expanded", "false");

    fireEvent.mouseEnter(colBtn.parentElement!);
    expect(catBtn).toHaveAttribute("aria-expanded", "false");
    expect(colBtn).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(screen.getByRole("link", { name: "Royal Zardozi" }));
    expect(colBtn).toHaveAttribute("aria-expanded", "false");
  });

  it("SiteHeader portals mobile drawer to document.body outside header backdrop-blur clipping", () => {
    render(
      <SiteHeader
        brandName="Yashi Bridal"
        announcementEnabled
        announcementText="New Collection"
        whatsappNumber="+919907004089"
        categories={[{ id: "c1", name: "Bridal Lehengas", slug: "bridal-lehengas" }]}
        collections={[{ id: "col1", name: "Royal Zardozi", slug: "royal-zardozi" }]}
      />
    );

    const openBtn = screen.getByRole("button", { name: /Open navigation menu/i });
    expect(screen.getByText("by New Prem Nagar")).toBeInTheDocument();
    fireEvent.click(openBtn);

    const dialog = screen.getByRole("dialog", { name: /Mobile Navigation/i });
    expect(dialog.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe("hidden");
    expect(screen.getByRole("link", { name: /Explore All Pieces/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /Mobile Navigation/i })).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });
});

describe("Client UI Components: WhatsAppOrderButton", () => {
  it("emits strictly one link using Cloudinary JPG photo when on localhost, and renders Share/Save photo action", () => {
    const { rerender } = render(
      <WhatsAppOrderButton
        whatsappNumber="+919907004089"
        productId="prod_1"
        productName="Maharani Lehenga"
        productSlug="maharani-lehenga"
        productCode="YB-001"
        variantLabel="Deep Maroon"
        quantity={2}
        unitPricePaise={14900000}
        productImageUrl="https://res.cloudinary.com/demo/image/upload/v1/maroon.jpg"
        showPhotoActions
      />
    );

    const anchor = screen.getByRole("link", { name: /Order on WhatsApp/i }) as HTMLAnchorElement;
    expect(anchor.href).toContain("https://wa.me/919907004089?text=");
    const decoded = decodeURIComponent(anchor.href.split("?text=")[1]!);
    expect(decoded).toContain("Deep Maroon");
    expect(decoded).toContain("Quantity: 2");
    expect(decoded).toContain("Indicative Total: ₹2,98,000");
    expect(decoded).toContain(
      "Product Photo:\nhttps://res.cloudinary.com/demo/image/upload/f_jpg,q_auto,w_800,h_1000,c_fill,g_auto/v1/maroon.jpg"
    );
    expect(decoded).not.toContain("Product Link:");
    expect(
      screen.getByRole("button", { name: /Share \/ Save Photo for WhatsApp/i })
    ).toBeInTheDocument();

    rerender(
      <WhatsAppOrderButton
        whatsappNumber="+919907004089"
        productId="prod_1"
        productName="Maharani Lehenga"
        productSlug="maharani-lehenga"
        variantLabel="Deep Maroon"
        quantity={1}
        unitPricePaise={14900000}
        productImageUrl="/images/maroon.jpg"
        mode="question"
      />
    );
    const questionAnchor = screen.getByRole("link", { name: /Ask a Question/i }) as HTMLAnchorElement;
    const questionDecoded = decodeURIComponent(questionAnchor.href.split("?text=")[1]!);
    expect(questionDecoded).toContain("Product Link:\n");
    expect(questionDecoded).not.toContain("Product Photo:");

    rerender(
      <WhatsAppOrderButton
        whatsappNumber="invalid"
        productId="prod_1"
        productName="Maharani Lehenga"
        productSlug="maharani-lehenga"
        quantity={1}
        unitPricePaise={14900000}
      />
    );
    expect(screen.getByText(/WhatsApp number pending configuration/i)).toBeInTheDocument();
  });
});

describe("Client UI Components: ProductDetailView option pricing & photo sync", () => {
  const detailProduct: ProductDetailData = {
    id: "prod_1",
    slug: "maharani-crimson-zardozi-lehenga",
    name: "Maharani Crimson Zardozi Lehenga",
    shortDescription: "Handcrafted raw silk lehenga",
    fullDescription: "Architectural motifs in antique gold dabka and resham.",
    basePricePaise: 14500000,
    originalPricePaise: 16500000,
    category: { id: "c1", name: "Bridal Lehengas", slug: "bridal-lehengas" },
    attributes: { Color: "Crimson", Fabric: "Raw Silk" },
    specifications: { Embroidery: "Dabka Zardozi" },
    images: [
      {
        id: "img1",
        secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/bridal/crimson.jpg",
        altText: "Crimson Lehenga",
        format: "jpg",
      },
      {
        id: "img2",
        secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/bridal/maroon.jpg",
        altText: "Deep Maroon Lehenga",
        format: "jpg",
      },
    ],
    variants: [
      {
        id: "v_crimson",
        sku: "YB-BL-001-CRIMSON",
        name: "Sindoori Crimson — Bespoke Sizing",
        attributes: {
          imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/bridal/crimson.jpg",
        },
        priceOverridePaise: null,
      },
      {
        id: "v_maroon",
        sku: "YB-BL-001-MAROON",
        name: "Deep Maroon — Bespoke Sizing",
        attributes: {
          imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/bridal/maroon.jpg",
          Color: "Deep Maroon",
          colorHex: "#5B0E1A",
        },
        priceOverridePaise: 14900000,
      },
    ],
    model3d: null,
  };

  it("displays prices on every option, updates price, photo, and wa.me enquiry when selecting options and quantity", () => {
    render(
      <ProductDetailView
        product={detailProduct}
        related={[sampleCardProduct]}
        whatsappNumber="+919800000000"
        defaultEnquiryTemplate="Hello! I am interested."
      />
    );

    // Every option visibly shows its individual formatted price
    expect(screen.getAllByText("₹1,45,000").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("₹1,49,000")).toBeInTheDocument();

    // Select option 2 (Deep Maroon)
    fireEvent.click(screen.getByRole("button", { name: /Deep Maroon — Bespoke Sizing/i }));

    // Gallery main image preserves aspect ratio via w_800,c_limit (uncropped object-contain) & switches photo + SKU + shade indicator
    const maroonImg = screen.getByRole("img", { name: "Deep Maroon Lehenga" }) as HTMLImageElement;
    expect(maroonImg.src).toContain("w_800,c_limit");
    expect(maroonImg.src).toContain("maroon.jpg");
    expect(maroonImg.className).toContain("object-contain");
    expect(screen.getByText(/YB-BL-001-MAROON/)).toBeInTheDocument();
    expect(screen.getByText("Deep Maroon")).toBeInTheDocument();

    // Increment requested quantity -> 2 -> indicative total ₹2,98,000
    fireEvent.click(screen.getByRole("button", { name: "Increase requested quantity" }));
    expect(screen.getByText("₹2,98,000")).toBeInTheDocument();

    const orderLink = screen.getByRole("link", { name: /Order on WhatsApp/i }) as HTMLAnchorElement;
    const msg = decodeURIComponent(orderLink.href.split("?text=")[1]!);
    expect(msg).toContain("Deep Maroon — Bespoke Sizing");
    expect(msg).toContain("Quantity: 2");
    expect(msg).toContain("Indicative Total: ₹2,98,000");
    expect(msg).toContain("Product Photo:");
    expect(msg).toContain("maroon.jpg");
  });

  it("opens fullscreen lightbox with on-demand w_1200 image, 1x-4x zoom controls, keyboard navigation, and Esc close, plus factual accordions", async () => {
    render(
      <ProductDetailView
        product={{
          ...detailProduct,
          specifications: { Embroidery: "Dabka Zardozi", Fabric: "Raw Silk", Origin: "Jaipur" },
          primaryShade: "Sindoori Crimson",
          primaryColorHex: "#9E1B32",
          secondaryShade: "Antique Gold",
          secondaryColorHex: "#D4A373",
          isDualTone: true,
          fabrics: ["Raw Silk", "Organza"],
          embroideryTechniques: ["Zardozi", "Resham"],
          occasions: ["Wedding"],
        }}
        related={[]}
        whatsappNumber="+919800000000"
        defaultEnquiryTemplate="Hello! I am interested."
      />
    );

    // Factual accordions open cleanly and fabric specifications are not duplicated in Additional Specifications
    const fabricToggle = screen.getByRole("button", { name: /Fabric & Materials/i });
    fireEvent.click(fabricToggle);
    expect(screen.getByText("Raw Silk")).toBeInTheDocument();
    expect(screen.getByText("Organza")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Additional Specifications/i }));
    expect(screen.getByText("Jaipur")).toBeInTheDocument();
    expect(screen.queryByText("Fabric: Raw Silk")).toBeInTheDocument();
    expect(screen.getAllByText("Raw Silk")).toHaveLength(1);

    // Initial stage does not preload w_1200 lightbox images
    expect(document.body.innerHTML).not.toContain("w_1200,c_limit");

    // Open Fullscreen Viewer
    fireEvent.click(screen.getByRole("button", { name: /Open fullscreen image viewer/i }));

    const dialog = await screen.findByRole("dialog", {
      name: /Maharani Crimson Zardozi Lehenga fullscreen gallery viewer/i,
    });
    expect(dialog).toBeInTheDocument();
    expect(dialog.querySelector("img")!.getAttribute("src")).toContain("w_1200,c_limit");

    // Zoom in retains focus on Zoom in button (never steals focus back to Close button)
    const zoomInBtn = screen.getByRole("button", { name: "Zoom in" });
    zoomInBtn.focus();
    fireEvent.click(zoomInBtn);
    expect(screen.getByText("1.5x")).toBeInTheDocument();
    expect(document.activeElement).toBe(zoomInBtn);

    // Rapid double-click on Next button advances without triggering stage zoom
    const nextBtn = screen.getByRole("button", { name: "Next fullscreen image" });
    fireEvent.click(nextBtn);
    fireEvent.dblClick(nextBtn);
    expect(screen.getByText("1.0x")).toBeInTheDocument();
    expect(dialog.querySelector("img")!.getAttribute("src")).toContain("maroon.jpg");

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("Client UI Components: HeroSection, EditorialCarousel & SubscribeForm", () => {
  it("renders HeroSection slides preloaded cleanly and cycles slides on controls", () => {
    render(
      <HeroSection
        brandName="Yashi Bridal"
        headline="Heirloom Craftsmanship"
        description="Handcrafted couture pieces."
        ctaLabel="Explore Catalogue"
        secondaryCtaLabel="Enquire on WhatsApp"
        whatsappNumber="+919800000000"
        slides={[
          {
            imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/hero1.jpg",
            eyebrow: "Yashi Bridal",
            title: "Jaipur Bridal Atelier",
            href: "/products",
          },
          {
            imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/hero2.jpg",
            eyebrow: "Featured Collection",
            title: "Royal Zardozi 2026",
            href: "/collections/royal-zardozi-2026",
          },
        ]}
      />
    );

    expect(screen.getByRole("heading", { name: "Heirloom Craftsmanship" })).toBeInTheDocument();
    expect(screen.getByText("Jaipur Bridal Atelier")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next hero slide" }));
    expect(screen.getByText("Royal Zardozi 2026")).toBeInTheDocument();
  });

  it("InfiniteCarousel supports marquee/snap infinite loops without length dots, hides clones from a11y/tab, and toggles pause", () => {
    const { container } = render(
      <InfiniteCarousel label="Test Carousel" mode="marquee" direction="right">
        <a href="/a">Slide One</a>
        <a href="/b">Slide Two</a>
      </InfiniteCarousel>
    );

    const region = screen.getByRole("region", { name: "Test Carousel" });
    expect(region).toHaveAttribute("data-carousel-mode", "marquee");
    expect(region).toHaveAttribute("data-carousel-direction", "right");

    // Primary links are accessible once; duplicated loop clones are aria-hidden & non-tabbable
    expect(screen.getAllByRole("link", { name: "Slide One" })).toHaveLength(1);
    const clones = container.querySelectorAll("[data-yb-carousel-clone='true']");
    expect(clones.length).toBeGreaterThanOrEqual(2);
    clones.forEach((clone) => {
      expect(clone).toHaveAttribute("aria-hidden", "true");
      clone.querySelectorAll("a").forEach((a) => expect(a).toHaveAttribute("tabindex", "-1"));
    });

    // Zero carousel pagination/length notification dots
    expect(container.querySelectorAll("button[aria-label*='Go to']").length).toBe(0);

    // Accessible pause/resume & infinite prev/next controls
    const pauseBtn = screen.getByRole("button", { name: /Pause Test Carousel auto-play/i });
    fireEvent.click(pauseBtn);
    expect(
      screen.getByRole("button", { name: /Resume Test Carousel auto-play/i })
    ).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Previous Test Carousel" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next Test Carousel" })).toBeInTheDocument();

    // Backward-compatible EditorialCarousel still renders cleanly
    const { container: edContainer } = render(
      <EditorialCarousel label="Legacy Alias">
        <div>Only One Slide</div>
      </EditorialCarousel>
    );
    expect(screen.getByText("Only One Slide")).toBeInTheDocument();
    expect(edContainer.querySelectorAll("[data-yb-carousel-clone='true']").length).toBe(0);
  });

  it("CategoryNavCarousel renders crawlable category links, All Pieces link, and highlights active category", () => {
    render(
      <CategoryNavCarousel
        activeSlug="banarasi-sarees"
        categories={[
          {
            id: "c1",
            name: "Bridal Lehengas",
            slug: "bridal-lehengas",
            imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/lehenga.jpg",
          },
          {
            id: "c2",
            name: "Banarasi Sarees",
            slug: "banarasi-sarees",
            imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/saree.jpg",
          },
        ]}
      />
    );

    const nav = screen.getByRole("navigation", { name: "Category switcher" });
    expect(nav).toBeInTheDocument();

    const allPieces = screen.getByRole("link", { name: "All Pieces" });
    expect(allPieces).toHaveAttribute("href", "/products");

    const activeCat = screen.getByRole("link", { name: /Banarasi Sarees/i });
    expect(activeCat).toHaveAttribute("href", "/categories/banarasi-sarees");
    expect(activeCat).toHaveAttribute("aria-current", "page");
    expect(activeCat).toHaveAttribute("data-active-category", "true");

    const inactiveCat = screen.getByRole("link", { name: /Bridal Lehengas/i });
    expect(inactiveCat).toHaveAttribute("href", "/categories/bridal-lehengas");
    expect(inactiveCat).not.toHaveAttribute("aria-current");
  });

  it("SubscribeForm starts unchecked and submits explicit consent payload cleanly", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 201 })
    );

    render(<SubscribeForm brandName="Yashi Bridal" />);

    const checkbox = screen.getByRole("checkbox") as HTMLInputElement;
    expect(checkbox.checked).toBe(false);

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: "Ananya" } });
    fireEvent.change(screen.getByLabelText(/WhatsApp Number/i), {
      target: { value: "+919876543210" },
    });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: /Subscribe on WhatsApp/i }));

    await waitFor(() => {
      expect(screen.getByText(/Your WhatsApp updates preference for Yashi Bridal/)).toBeInTheDocument();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockRestore();
  });

  it("VisualColorFilter renders accessible swatches, dual-tone indicators, and multi-select toggle", () => {
    const onToggleFamily = vi.fn();
    const onToggleShade = vi.fn();

    render(
      <VisualColorFilter
        colorFamilies={[{ value: "Crimson & Maroon", label: "Crimson & Maroon", count: 8 }]}
        shades={[
          {
            shadeName: "Sindoori Crimson",
            slug: "sindoori-crimson",
            colorFamily: "Crimson & Maroon",
            hexPrimary: "#B21F28",
            hexSecondary: null,
            isDualTone: false,
            isMetallic: false,
            isMulticolour: false,
            paletteTone: "Jewel-Tone",
            count: 5,
          },
          {
            shadeName: "Vermilion Red & Gold",
            slug: "vermilion-red-gold",
            colorFamily: "Crimson & Maroon",
            hexPrimary: "#B82924",
            hexSecondary: "#C7A35B",
            isDualTone: true,
            isMetallic: true,
            isMulticolour: false,
            paletteTone: "Jewel-Tone",
            count: 3,
          },
        ]}
        selectedFamilies={["Crimson & Maroon"]}
        selectedShades={["Sindoori Crimson"]}
        onToggleFamily={onToggleFamily}
        onToggleShade={onToggleShade}
      />
    );

    const crimsonBtn = screen.getByRole("button", { name: /Sindoori Crimson/i });
    expect(crimsonBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /Vermilion Red & Gold/i }));
    expect(onToggleShade).toHaveBeenCalledWith("Vermilion Red & Gold");
  });

  it("GlobalSearchOverlay debounces autocomplete requests, displays parsed highlights, and handles Escape", async () => {
    const onClose = vi.fn();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          query: "emerald silk",
          engine: "postgres_fallback",
          latencyMs: 12,
          didYouMean: null,
          parsedIntent: {
            rawQuery: "emerald silk",
            normalizedQuery: "emerald silk",
            expandedTerms: ["emerald", "silk"],
            residualTokens: [],
            extractedColorFamilies: ["Emerald & Sage"],
            extractedShades: ["Emerald"],
            extractedFabrics: ["Silk"],
            extractedEmbroidery: [],
            extractedOccasions: [],
            extractedStyles: [],
            extractedMotifs: [],
            extractedEmbellishmentLevels: [],
            extractedPaletteTones: [],
            extractedCategorySlugs: [],
            highlights: [{ type: "shade", value: "Emerald", label: "Emerald", hex: "#196146" }],
          },
          categories: [{ id: "c1", name: "Banarasi Sarees", slug: "banarasi-sarees", productCount: 10 }],
          collections: [],
          attributes: [],
          suggestedShades: [],
          suggestedFabrics: [{ value: "Raw Silk", label: "Raw Silk", count: 4 }],
          suggestedCrafts: [],
          popularSearches: [],
          products: [
            {
              id: "p1",
              slug: "emerald-saree",
              name: "Emerald Silk Saree",
              categoryName: "Banarasi Sarees",
              basePricePaise: 4200000,
              originalPricePaise: null,
              primaryShade: "Emerald",
              primaryColorHex: "#196146",
              secondaryColorHex: null,
              isDualTone: false,
              isMulticolour: false,
              imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/emerald.jpg",
            },
          ],
        }),
        { status: 200 }
      )
    );

    render(<GlobalSearchOverlay open={true} onClose={onClose} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "emerald silk" } });

    await waitFor(() => {
      expect(screen.getByText("Emerald Silk Saree")).toBeInTheDocument();
    });
    expect(screen.getByText("Understood")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fetchMock.mockRestore();
  });

  it("CatalogueBrowser displays didYouMean spelling suggestion and related categories on empty results", () => {
    render(
      <CatalogueBrowser
        products={[]}
        total={0}
        page={1}
        totalPages={1}
        categories={[{ id: "c1", name: "Bridal Lehengas", slug: "bridal-lehengas" }]}
        collections={[]}
        facets={{ minPricePaise: 0, maxPricePaise: 0 }}
        didYouMean="zardozi"
        relatedCategories={[
          { id: "c1", name: "Bridal Lehengas", slug: "bridal-lehengas", productCount: 10 },
        ]}
      />
    );

    expect(screen.getByText("Did you mean:")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "zardozi" })).toBeInTheDocument();
    expect(screen.getByText("No matching pieces found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Bridal Lehengas \(10\)/i })).toBeInTheDocument();
  });
});
