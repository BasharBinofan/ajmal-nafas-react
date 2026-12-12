import { describe, expect, it } from "vitest";
import {
  applyStockDelta,
  calculateDiscount,
  calculateOrderTotals,
  calculateRiyadhDelivery,
  calculateShippingFee,
  clampQtyByStock,
  extractPuffsInfo,
  getVisibleSpecs,
  resolveVariantImageIndex,
  validateCoupon,
  validateOrderStock,
  VARIANT_IMG_PREFIX,
} from "./commerce";
import { Coupon, Product } from "./types";

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: "1",
  name: "معسل تجريبي",
  category: "molasses",
  brand: "الفاخر",
  price: 50,
  oldPrice: null,
  stock: 10,
  variants: ["250 جم", "500 جم"],
  available: true,
  published: true,
  featured: false,
  description: "",
  specs: {},
  images: [],
  ...overrides,
});

const makeCoupon = (overrides: Partial<Coupon> = {}): Coupon => ({
  id: "c1",
  code: "WELCOME10",
  type: "percent",
  value: 10,
  minOrder: 100,
  active: true,
  ...overrides,
});

describe("validateCoupon & calculateDiscount", () => {
  it("rejects empty, unknown, and inactive coupons", () => {
    const active = makeCoupon();
    const inactive = makeCoupon({ id: "c2", code: "OLD20", active: false });
    expect(validateCoupon("   ", [active], 200)).toEqual({ ok: false, reason: "empty" });
    expect(validateCoupon("NOPE", [active], 200)).toEqual({ ok: false, reason: "invalid" });
    expect(validateCoupon("old20", [inactive], 200)).toEqual({ ok: false, reason: "invalid" });
  });

  it("enforces minimum order requirement", () => {
    const coupon = makeCoupon({ minOrder: 150 });
    expect(validateCoupon("welcome10", [coupon], 120)).toEqual({
      ok: false,
      reason: "min_order",
      minOrder: 150,
    });
    expect(validateCoupon("welcome10", [coupon], 150)).toEqual({ ok: true, coupon });
  });

  it("rejects expired and exhausted coupons", () => {
    const expired = makeCoupon({ expiresAt: "2020-01-01T00:00:00.000Z" });
    const exhausted = makeCoupon({ code: "USED", maxUses: 2, usedCount: 2 });
    expect(validateCoupon("WELCOME10", [expired], 200)).toEqual({ ok: false, reason: "expired" });
    expect(validateCoupon("USED", [exhausted], 200)).toEqual({ ok: false, reason: "exhausted" });
  });

  it("caps fixed and percentage discounts safely", () => {
    expect(calculateDiscount(makeCoupon({ type: "percent", value: 15, minOrder: 0 }), 200)).toBe(30);
    expect(calculateDiscount(makeCoupon({ type: "percent", value: 200, minOrder: 0 }), 200)).toBe(200);
    expect(calculateDiscount(makeCoupon({ type: "fixed", value: 80, minOrder: 0 }), 50)).toBe(50);
  });
});

describe("calculateShippingFee & calculateOrderTotals", () => {
  it("applies shipping fee below threshold and free shipping above", () => {
    expect(calculateShippingFee(0, false, { shippingFee: 25, freeShippingOver: 200 })).toBe(0);
    expect(calculateShippingFee(150, true, { shippingFee: 25, freeShippingOver: 200 })).toBe(25);
    expect(calculateShippingFee(200, true, { shippingFee: 25, freeShippingOver: 200 })).toBe(0);
  });

  it("computes full order totals accurately", () => {
    const res = calculateOrderTotals({
      items: [
        { price: 50, qty: 2 },
        { price: 40, qty: 1 },
      ],
      coupon: makeCoupon({ type: "percent", value: 10, minOrder: 100 }),
      shippingFee: 25,
      freeShippingOver: 200,
    });
    expect(res).toEqual({
      subtotal: 140,
      discount: 14,
      shippingFee: 25,
      total: 151,
    });
  });
});

describe("Riyadh delivery tiers", () => {
  it("charges the near zone and applies the 200 threshold after discount", () => {
    const result = calculateRiyadhDelivery(
      220,
      { id: "al-olaya", name: "العليا", latitude: 24.6877, longitude: 46.6847 },
      24.7136,
      46.6753
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.tier).toBe("near");
      expect(result.fee).toBe(0);
    }
  });

  it("charges 20 in the medium zone below 250", () => {
    const result = calculateRiyadhDelivery(
      180,
      { id: "al-nakheel", name: "النخيل", latitude: 24.7847, longitude: 46.6385 },
      24.7136,
      46.6753
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.tier).toBe("medium");
      expect(result.fee).toBe(20);
    }
  });

  it("rejects neighborhoods outside 25 km", () => {
    const result = calculateRiyadhDelivery(
      500,
      { id: "outside", name: "خارج الرياض", latitude: 25.5, longitude: 47.5 },
      24.7136,
      46.6753
    );
    expect(result).toMatchObject({ ok: false, reason: "outside_coverage" });
  });
});

describe("stock clamping, validation, and atomic delta", () => {
  it("clamps cart quantity across variants without exceeding finite stock", () => {
    const p = makeProduct({ stock: 6 });
    expect(clampQtyByStock(p, 4, 3)).toEqual({ qty: 3, capped: true, maxAllowed: 3 });
    expect(clampQtyByStock(p, 2, 3)).toEqual({ qty: 2, capped: false, maxAllowed: 3 });
    expect(clampQtyByStock(makeProduct({ stock: null }), 99, 0)).toEqual({
      qty: 99,
      capped: false,
      maxAllowed: null,
    });
    expect(
      clampQtyByStock(makeProduct({ stock: 20, variantStock: { تفاح: 3, عنب: 9 } }), 5, 0, "تفاح")
    ).toEqual({ qty: 3, capped: true, maxAllowed: 3 });
  });

  it("validates order stock aggregated by product ID", () => {
    const products = [
      makeProduct({ id: "p1", name: "Item 1", stock: 5, available: true }),
      makeProduct({ id: "p2", name: "Item 2", stock: 0, available: false }),
    ];
    expect(
      validateOrderStock(
        [
          { id: "p1", name: "Item 1", qty: 3 },
          { id: "p1", name: "Item 1", qty: 3 },
        ],
        products
      )
    ).toEqual({
      ok: false,
      reason: "insufficient",
      productId: "p1",
      productName: "Item 1",
      availableQty: 5,
    });

    expect(validateOrderStock([{ id: "p2", name: "Item 2", qty: 1 }], products)).toEqual({
      ok: false,
      reason: "unavailable",
      productId: "p2",
      productName: "Item 2",
      availableQty: 0,
    });

    expect(validateOrderStock([{ id: "p1", name: "Item 1", qty: 5 }], products)).toEqual({
      ok: true,
    });
  });

  it("deducts stock on order and restores stock and availability on cancellation", () => {
    const initial = [
      makeProduct({ id: "p1", stock: 3, available: true }),
      makeProduct({ id: "p2", stock: null, available: true }),
    ];
    const afterOrder = applyStockDelta(
      initial,
      [
        { id: "p1", qty: 2 },
        { id: "p1", qty: 1 },
        { id: "p2", qty: 5 },
      ],
      -1
    );
    expect(afterOrder[0].stock).toBe(0);
    expect(afterOrder[0].available).toBe(false);
    expect(afterOrder[1].stock).toBeNull();

    const afterCancel = applyStockDelta(afterOrder, [{ id: "p1", qty: 3 }], 1);
    expect(afterCancel[0].stock).toBe(3);
    expect(afterCancel[0].available).toBe(true);
  });
});

describe("e-shisha puffs extraction and variant image resolution", () => {
  it("extracts puff count from specs or title formats (50000, 40K, 50 ألف)", () => {
    expect(extractPuffsInfo(makeProduct({ name: "Alex Bar 50,000 سحبة" }))).toEqual({
      count: 50000,
      shortLabel: "50K",
    });
    expect(extractPuffsInfo(makeProduct({ name: "Pod 40K", specs: { "عدد السحبات": "40,000" } }))).toEqual({
      count: 40000,
      shortLabel: "40K",
    });
    expect(extractPuffsInfo(makeProduct({ name: "جهاز 30 ألف سحبة" }))).toEqual({
      count: 30000,
      shortLabel: "30K",
    });
    expect(extractPuffsInfo(makeProduct({ name: "معسل كلاسيك" }))).toBeNull();
  });

  it("hides internal __ specs and resolves linked variant image index", () => {
    const prod = makeProduct({
      variants: ["عنب آيس", "بطيخ بارد"],
      images: ["https://example.com/a.webp", "https://example.com/b.webp"],
      specs: {
        "عدد السحبات": "50,000 سحبة",
        [`${VARIANT_IMG_PREFIX}بطيخ بارد`]: "1",
      },
    });
    expect(getVisibleSpecs(prod.specs)).toEqual([["عدد السحبات", "50,000 سحبة"]]);
    expect(resolveVariantImageIndex(prod, "بطيخ بارد")).toBe(1);
    expect(resolveVariantImageIndex(prod, "عنب آيس")).toBe(0);
  });
});
