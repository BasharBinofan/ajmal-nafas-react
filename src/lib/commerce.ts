import { Coupon, Neighborhood, OrderItem, Product, SiteSettings } from "./types";

export type CouponCheckResult =
  | { ok: true; coupon: Coupon }
  | { ok: false; reason: "empty" | "invalid" | "expired" | "exhausted" | "phone_used" | "min_order"; minOrder?: number };

/**
 * Validate a promo code against active coupons and current cart subtotal.
 */
export function validateCoupon(
  rawCode: string,
  coupons: Coupon[],
  subtotal: number,
  phone = ""
): CouponCheckResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false, reason: "empty" };
  const found = coupons.find((c) => c.code.toUpperCase() === code && c.active);
  if (!found) return { ok: false, reason: "invalid" };
  if (found.expiresAt && new Date(found.expiresAt).getTime() <= Date.now()) {
    return { ok: false, reason: "expired" };
  }
  if (found.maxUses !== null && found.maxUses !== undefined && found.usedCount !== undefined && found.usedCount >= found.maxUses) {
    return { ok: false, reason: "exhausted" };
  }
  if (found.oncePerPhone) {
    const normalized = phone.replace(/\D/g, "");
    if (normalized && normalized.length >= 4) {
      const usedKey = `an_coupon_phone_${found.code}_${normalized}`;
      if (typeof localStorage !== "undefined" && localStorage.getItem(usedKey)) {
        return { ok: false, reason: "phone_used" };
      }
    }
  }
  if (subtotal < found.minOrder) {
    return { ok: false, reason: "min_order", minOrder: found.minOrder };
  }
  return { ok: true, coupon: found };
}

/**
 * Compute discount amount for an already-validated coupon and subtotal.
 */
export function calculateDiscount(coupon: Coupon | null, subtotal: number): number {
  if (!coupon || !coupon.active || subtotal <= 0 || subtotal < coupon.minOrder) return 0;
  if (coupon.type === "percent") {
    const pct = Math.max(0, Math.min(100, coupon.value));
    return Math.round((subtotal * pct) / 100);
  }
  return Math.max(0, Math.min(subtotal, coupon.value));
}

/**
 * Compute shipping fee given store settings and cart subtotal.
 */
export function calculateShippingFee(
  subtotal: number,
  hasItems: boolean,
  settings: Pick<SiteSettings, "shippingFee" | "freeShippingOver">
): number {
  if (!hasItems) return 0;
  const threshold = settings.freeShippingOver || 0;
  if (threshold > 0 && subtotal >= threshold) return 0;
  return Math.max(0, settings.shippingFee || 0);
}

/**
 * Aggregate subtotal, discount, shipping fee, and grand total for cart/order items.
 */
export function calculateOrderTotals(params: {
  items: Array<{ price: number | null; qty: number }>;
  coupon: Coupon | null;
  shippingFee: number;
  freeShippingOver: number;
}) {
  const subtotal = params.items.reduce(
    (sum, item) => sum + (item.price ?? 0) * Math.max(0, item.qty),
    0
  );
  const discount = calculateDiscount(params.coupon, subtotal);
  const shipping = calculateShippingFee(subtotal, params.items.length > 0, {
    shippingFee: params.shippingFee,
    freeShippingOver: params.freeShippingOver,
  });
  const total = Math.max(0, subtotal - discount + shipping);
  return { subtotal, discount, shippingFee: shipping, total };
}

export type DeliveryCalculation =
  | { ok: false; reason: "outside_coverage"; distanceKm: number }
  | {
      ok: true;
      distanceKm: number;
      tier: "near" | "medium" | "far";
      fee: number;
      freeThreshold: number;
      freeShipping: boolean;
      window: "today_before_4" | "today_or_tomorrow" | "tomorrow";
    };

export function distanceKm(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): number {
  const radians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const latDistance = radians(toLat - fromLat);
  const lngDistance = radians(toLng - fromLng);
  const a =
    Math.sin(latDistance / 2) ** 2 +
    Math.cos(radians(fromLat)) * Math.cos(radians(toLat)) * Math.sin(lngDistance / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function calculateRiyadhDelivery(
  subtotalAfterDiscount: number,
  neighborhood: Neighborhood,
  storeLatitude: number,
  storeLongitude: number
): DeliveryCalculation {
  const km = distanceKm(storeLatitude, storeLongitude, neighborhood.latitude, neighborhood.longitude);
  if (km > 25) return { ok: false, reason: "outside_coverage", distanceKm: km };
  if (km <= 7) {
    return {
      ok: true,
      distanceKm: km,
      tier: "near",
      fee: subtotalAfterDiscount >= 200 ? 0 : 12,
      freeThreshold: 200,
      freeShipping: subtotalAfterDiscount >= 200,
      window: "today_before_4",
    };
  }
  if (km <= 15) {
    return {
      ok: true,
      distanceKm: km,
      tier: "medium",
      fee: subtotalAfterDiscount >= 250 ? 0 : 20,
      freeThreshold: 250,
      freeShipping: subtotalAfterDiscount >= 250,
      window: "today_or_tomorrow",
    };
  }
  return {
    ok: true,
    distanceKm: km,
    tier: "far",
    fee: subtotalAfterDiscount >= 350 ? 0 : 30,
    freeThreshold: 350,
    freeShipping: subtotalAfterDiscount >= 350,
    window: "tomorrow",
  };
}

/**
 * Clamp requested cart quantity to product stock when finite stock tracking is enabled.
 */
export function clampQtyByStock(
  product: Product | undefined,
  requestedQty: number,
  otherVariantsQty = 0,
  variant?: string
): { qty: number; capped: boolean; maxAllowed: number | null } {
  const safeRequested = Math.max(0, Math.floor(requestedQty));
  if (!product) {
    return { qty: safeRequested, capped: false, maxAllowed: null };
  }
  if (variant && product.variantStock && product.variantStock[variant] !== null && product.variantStock[variant] !== undefined) {
    const variantStock = product.variantStock[variant]!;
    const maxVariant = Math.max(0, variantStock - Math.max(0, otherVariantsQty));
    return {
      qty: Math.min(safeRequested, maxVariant),
      capped: safeRequested > maxVariant,
      maxAllowed: maxVariant,
    };
  }
  if (product.stock === null || product.stock === undefined) {
    return { qty: safeRequested, capped: false, maxAllowed: null };
  }
  const maxAllowed = Math.max(0, product.stock - Math.max(0, otherVariantsQty));
  if (safeRequested > maxAllowed) {
    return { qty: maxAllowed, capped: true, maxAllowed };
  }
  return { qty: safeRequested, capped: false, maxAllowed };
}

export type StockCheckResult =
  | { ok: true }
  | {
      ok: false;
      reason: "unavailable" | "insufficient";
      productId: string;
      productName: string;
      availableQty: number;
    };

/**
 * Verify all ordered items are available and within tracked stock limits.
 * Aggregates quantities per product ID across variants.
 */
export function validateOrderStock(
  items: Pick<OrderItem, "id" | "qty" | "name" | "variant">[],
  products: Product[]
): StockCheckResult {
  const qtyByProduct = new Map<string, { qty: number; name: string }>();
  const qtyByVariant = new Map<string, number>();
  for (const item of items) {
    if (item.qty <= 0) continue;
    const prev = qtyByProduct.get(item.id);
    qtyByProduct.set(item.id, {
      qty: (prev?.qty ?? 0) + item.qty,
      name: prev?.name || item.name,
    });
    if (item.variant) {
      const variantKey = `${item.id}::${item.variant}`;
      qtyByVariant.set(variantKey, (qtyByVariant.get(variantKey) ?? 0) + item.qty);
    }
  }

  for (const [productId, req] of qtyByProduct.entries()) {
    const product = products.find((p) => p.id === productId);
    if (!product || !product.available) {
      return {
        ok: false,
        reason: "unavailable",
        productId,
        productName: product?.name || req.name,
        availableQty: 0,
      };
    }
    if (product.stock !== null && req.qty > product.stock) {
      return {
        ok: false,
        reason: "insufficient",
        productId,
        productName: product.name || req.name,
        availableQty: Math.max(0, product.stock),
      };
    }
    if (product.variantStock) {
      for (const [variantKey, qty] of qtyByVariant.entries()) {
        if (!variantKey.startsWith(`${productId}::`)) continue;
        const variant = variantKey.slice(productId.length + 2);
        const variantQty = product.variantStock[variant];
        if (variantQty !== null && variantQty !== undefined && qty > variantQty) {
          return {
            ok: false,
            reason: "insufficient",
            productId,
            productName: `${product.name || req.name} - ${variant}`,
            availableQty: Math.max(0, variantQty),
          };
        }
      }
    }
  }
  return { ok: true };
}

/**
 * Deduct (direction = -1) or restore (direction = 1) tracked product stock for order items.
 */
export function applyStockDelta(
  products: Product[],
  items: Pick<OrderItem, "id" | "qty" | "variant">[],
  direction: -1 | 1
): Product[] {
  const deltaById = new Map<string, number>();
  const variantDelta = new Map<string, number>();
  for (const item of items) {
    if (item.qty <= 0) continue;
    deltaById.set(item.id, (deltaById.get(item.id) ?? 0) + item.qty);
    if (item.variant) {
      const variantKey = `${item.id}::${item.variant}`;
      variantDelta.set(variantKey, (variantDelta.get(variantKey) ?? 0) + item.qty);
    }
  }
  if (deltaById.size === 0) return products;

  return products.map((product) => {
    const qty = deltaById.get(product.id);
    let next = { ...product };
    if (qty && product.stock !== null) {
      const nextStock = Math.max(0, product.stock + direction * qty);
      let nextAvailable = product.available;
      if (direction === -1 && nextStock <= 0) nextAvailable = false;
      if (direction === 1 && product.stock === 0 && nextStock > 0) nextAvailable = true;
      next = { ...next, stock: nextStock, available: nextAvailable };
    }
    if (product.variantStock) {
      const nextVariantStock = { ...product.variantStock };
      let changed = false;
      for (const [variantKey, variantQty] of variantDelta.entries()) {
        if (!variantKey.startsWith(`${product.id}::`)) continue;
        const variant = variantKey.slice(product.id.length + 2);
        const current = nextVariantStock[variant];
        if (current !== null && current !== undefined) {
          nextVariantStock[variant] = Math.max(0, current + direction * variantQty);
          changed = true;
        }
      }
      if (changed) next = { ...next, variantStock: nextVariantStock };
    }
    return next;
  });
}

export const VARIANT_IMG_PREFIX = "__vimg:";

/**
 * Extract puff count info from specs ("عدد السحبات" / "Puffs") or product name (e.g. 50000 -> "50K").
 */
export function extractPuffsInfo(product: Pick<Product, "name" | "nameEn" | "specs">): { count: number; shortLabel: string } | null {
  const specVal =
    product.specs?.["عدد السحبات"] ||
    product.specs?.["السحبات"] ||
    product.specs?.["Puffs"] ||
    product.specs?.["puffs"] ||
    "";
  const source = `${specVal} ${product.name} ${product.nameEn || ""}`;
  const kMatch = source.match(/(\d+(?:\.\d+)?)\s*[kK]\b/);
  if (kMatch) {
    const count = Math.round(Number(kMatch[1]) * 1000);
    if (count >= 1000) return { count, shortLabel: `${kMatch[1]}K` };
  }
  const arThousandMatch = source.match(/(\d+(?:\.\d+)?)\s*(?:ألف|الف)/);
  if (arThousandMatch) {
    const num = Number(arThousandMatch[1]);
    if (num >= 1 && num <= 200) {
      return { count: Math.round(num * 1000), shortLabel: `${num}K` };
    }
  }
  const rawMatch = source.replace(/[,،]/g, "").match(/\b(\d{4,6})\b/);
  if (rawMatch) {
    const count = Number(rawMatch[1]);
    if (count >= 1000) {
      const k = count % 1000 === 0 ? String(count / 1000) : (count / 1000).toFixed(1);
      return { count, shortLabel: `${k}K` };
    }
  }
  return null;
}

/**
 * Return visible customer-facing specs (excluding internal keys prefixed with "__").
 */
export function getVisibleSpecs(specs: Record<string, string>): Array<[string, string]> {
  return Object.entries(specs || {}).filter(([k]) => !k.startsWith("__"));
}

/**
 * Resolve linked image index for a selected flavor/variant using __vimg:<variant> spec mapping.
 */
export function resolveVariantImageIndex(product: Pick<Product, "specs" | "images">, variant?: string): number {
  if (!variant || !product.images.length) return 0;
  const rawIdx = product.specs?.[`${VARIANT_IMG_PREFIX}${variant}`];
  if (rawIdx !== undefined && rawIdx !== "") {
    const parsed = Number(rawIdx);
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed < product.images.length) {
      return parsed;
    }
  }
  return 0;
}
