// Framework-free, dependency-free pricing module. Imported by both the Vite
// frontend and the Netlify Functions runtime, so it must stay importable from
// plain Node: no React, no import.meta.env, no asset imports. This is the one
// place order totals get computed -- the browser is never trusted for price.

export type ProductVariantKind = "single" | "option" | "bulk";

export interface CatalogProductVariant {
  skuId: string;
  label: string | number;
  unitPriceCents: number;
}

export interface CatalogProduct {
  productId: string;
  name: string;
  variantKind: ProductVariantKind;
  variants: CatalogProductVariant[];
}

export interface CatalogItem {
  id: string;
  name: string;
  unitPriceCents: number;
  currency: string;
}

export interface OrderItemInput {
  id: string;
  quantity: number;
}

export interface OrderLineItem {
  id: string;
  name: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface OrderTotal {
  currency: string;
  items: OrderLineItem[];
  subtotalCents: number;
  taxCents: number;
  shippingCents: number;
  totalCents: number;
}

// PENDING means PayPal accepted the payment but is holding it (e.g. an eCheck
// or a review), so the shop shouldn't ship until it clears.
export type PaymentStatus = "COMPLETED" | "PENDING";

export interface CaptureSummary extends OrderTotal {
  orderId: string;
  status: PaymentStatus;
}

const CURRENCY = "USD";
// New York City sales tax, 8.875%. Kept as a whole number so half-cents round
// up exactly instead of depending on floating point.
const NYC_SALES_TAX_PER_100K = 8875;
const FLAT_SHIPPING_CENTS = 500;
const TEST_SKU_ID = "99";

// Per-item and per-order caps guard against absurd totals (e.g. an attacker
// submitting the same sku thousands of times to bypass the per-item cap by
// splitting quantity across many line entries -- calculateOrderTotal merges
// duplicate ids before checking the cap, so that split doesn't help).
export const MAX_QUANTITY_PER_ITEM = 25;
export const MAX_DISTINCT_ITEMS = 50;

// Each catalog "product" (matching the frontend's numeric Product.id, as a
// string) explodes into one or more purchasable SKUs. Products with a
// personalization dropdown ("option") or bulk-quantity packs ("bulk") have
// one SKU per variant, since each variant carries its own price; a plain
// product gets a single SKU.
//
// CLStadium and GCStadium ship a base `price` on the frontend that is shown
// before the customer ever touches the options dropdown, and that base price
// does not always equal either listed option (Citi Field's base is $125,
// while its options are $135/$150). A "-default" SKU preserves that existing
// entry price as its own purchasable variant instead of silently discarding
// or renaming it -- flattening the pricing model must not change what a
// customer is quoted.
export const productCatalog: CatalogProduct[] = [
  {
    productId: "1",
    name: "Custom Single Card Stand",
    variantKind: "bulk",
    variants: [
      { skuId: "1-pack-1", label: 1, unitPriceCents: 2500 },
      { skuId: "1-pack-2", label: 2, unitPriceCents: 4500 },
      { skuId: "1-pack-3", label: 3, unitPriceCents: 6000 },
      { skuId: "1-pack-4", label: 4, unitPriceCents: 7500 },
      { skuId: "1-pack-5", label: 5, unitPriceCents: 9000 },
      { skuId: "1-pack-6", label: 6, unitPriceCents: 10500 },
      { skuId: "1-pack-8", label: 8, unitPriceCents: 12800 },
      { skuId: "1-pack-10", label: 10, unitPriceCents: 15000 },
      { skuId: "1-pack-20", label: 20, unitPriceCents: 32000 },
      { skuId: "1-pack-25", label: 25, unitPriceCents: 37500 },
    ],
  },
  {
    productId: "2",
    name: "Game Display Card Holder Stand",
    variantKind: "single",
    variants: [{ skuId: "2", label: "Game Display Card Holder Stand", unitPriceCents: 1500 }],
  },
  {
    productId: "3",
    name: "Custom 6-Card Stand",
    variantKind: "single",
    variants: [{ skuId: "3", label: "Custom 6-Card Stand", unitPriceCents: 8500 }],
  },
  {
    productId: "4",
    name: "Custom 3-Card Stand",
    variantKind: "single",
    variants: [{ skuId: "4", label: "Custom 3-Card Stand", unitPriceCents: 4999 }],
  },
  {
    productId: "5",
    name: "Unique Custom New York City Skyline",
    variantKind: "single",
    variants: [{ skuId: "5", label: "Unique Custom New York City Skyline", unitPriceCents: 1000 }],
  },
  {
    productId: "6",
    name: "Unique Custom Signature Keychain - With your Logo",
    variantKind: "bulk",
    variants: [
      { skuId: "6-pack-10", label: 10, unitPriceCents: 1000 },
      { skuId: "6-pack-25", label: 25, unitPriceCents: 2000 },
      { skuId: "6-pack-50", label: 50, unitPriceCents: 4000 },
      { skuId: "6-pack-100", label: 100, unitPriceCents: 7500 },
      { skuId: "6-pack-150", label: 150, unitPriceCents: 12500 },
      { skuId: "6-pack-200", label: 200, unitPriceCents: 15000 },
      { skuId: "6-pack-500", label: 500, unitPriceCents: 25000 },
    ],
  },
  {
    productId: "7",
    name: "Citi Field Stadium - New York Mets - New York City NYC Edition",
    variantKind: "option",
    variants: [
      { skuId: "7-default", label: "Standard", unitPriceCents: 12500 },
      { skuId: "7-stadium-only", label: "Stadium Only", unitPriceCents: 13500 },
      { skuId: "7-personalizations", label: "Personalizations*", unitPriceCents: 15000 },
    ],
  },
  {
    productId: "8",
    name: "Golden 1 Center - Sacramento Kings 3D Printed Replica Stadium",
    variantKind: "option",
    variants: [
      { skuId: "8-default", label: "Standard", unitPriceCents: 13500 },
      { skuId: "8-stadium-only", label: "Stadium Only", unitPriceCents: 13500 },
      { skuId: "8-personalizations", label: "Personalizations*", unitPriceCents: 15000 },
    ],
  },
  {
    productId: "9",
    name: "3-Tiered Bleachers - Card Display",
    variantKind: "single",
    variants: [{ skuId: "9", label: "3-Tiered Bleachers - Card Display", unitPriceCents: 10000 }],
  },
  // TEMPORARY: a 1-cent item for testing a real payment. Remove after the test.
  {
    productId: "99",
    name: "Checkout Test - Do Not Buy",
    variantKind: "single",
    variants: [{ skuId: "99", label: "Checkout Test - Do Not Buy", unitPriceCents: 1 }],
  },
];

export const catalog: CatalogItem[] = productCatalog.flatMap((product) =>
  product.variants.map((variant) => ({
    id: variant.skuId,
    name: product.variantKind === "single" ? product.name : `${product.name} - ${variant.label}`,
    unitPriceCents: variant.unitPriceCents,
    currency: CURRENCY,
  }))
);

const catalogById = new Map(catalog.map((item) => [item.id, item]));
const productIdBySkuId = new Map(
  productCatalog.flatMap((product) => product.variants.map((v) => [v.skuId, product.productId]))
);

export function getCatalogItem(id: string): CatalogItem | undefined {
  return catalogById.get(id);
}

export function productIdForSkuId(skuId: string): string | undefined {
  return productIdBySkuId.get(skuId);
}

export function defaultSkuIdForProduct(productId: string): string | undefined {
  return productCatalog.find((p) => p.productId === productId)?.variants[0]?.skuId;
}

// Integer-only cents-to-dollar-string conversion so formatting never touches
// floating point, even for display.
export function centsToDollarString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  return `${sign}${dollars}.${remainder.toString().padStart(2, "0")}`;
}

export function calculateOrderTotal(items: OrderItemInput[]): OrderTotal {
  if (!Array.isArray(items)) {
    throw new Error("Order items must be an array.");
  }
  if (items.length > MAX_DISTINCT_ITEMS) {
    throw new Error("Too many line items in order.");
  }

  const quantityBySkuId = new Map<string, number>();
  for (const item of items) {
    if (!item || typeof item.id !== "string" || item.id.length === 0) {
      throw new Error("Invalid item id.");
    }
    if (!Number.isInteger(item.quantity)) {
      throw new Error(`Quantity for item "${item.id}" must be an integer.`);
    }
    if (item.quantity < 1) {
      throw new Error(`Quantity for item "${item.id}" must be at least 1.`);
    }

    const mergedQuantity = (quantityBySkuId.get(item.id) ?? 0) + item.quantity;
    if (mergedQuantity > MAX_QUANTITY_PER_ITEM) {
      throw new Error(`Quantity for item "${item.id}" exceeds the maximum allowed.`);
    }
    quantityBySkuId.set(item.id, mergedQuantity);
  }

  const lineItems: OrderLineItem[] = Array.from(quantityBySkuId.entries()).map(([id, quantity]) => {
    const catalogItem = catalogById.get(id);
    if (!catalogItem) {
      throw new Error(`Unknown product id "${id}".`);
    }
    return {
      id: catalogItem.id,
      name: catalogItem.name,
      unitPriceCents: catalogItem.unitPriceCents,
      quantity,
      lineTotalCents: catalogItem.unitPriceCents * quantity,
    };
  });

  const subtotalCents = lineItems.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const taxCents = Math.round((subtotalCents * NYC_SALES_TAX_PER_100K) / 100_000);
  // Nothing ships when the order is only the test item, so it costs 1 cent.
  const hasRealItem = lineItems.some((item) => item.id !== TEST_SKU_ID);
  const shippingCents = hasRealItem ? FLAT_SHIPPING_CENTS : 0;
  const totalCents = subtotalCents + taxCents + shippingCents;

  return {
    currency: CURRENCY,
    items: lineItems,
    subtotalCents,
    taxCents,
    shippingCents,
    totalCents,
  };
}
