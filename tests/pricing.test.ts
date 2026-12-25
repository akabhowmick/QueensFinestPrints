import { describe, expect, it } from "vitest";
import {
  calculateOrderTotal,
  catalog,
  MAX_DISTINCT_ITEMS,
  MAX_QUANTITY_PER_ITEM,
} from "../shared/pricing";

describe("calculateOrderTotal", () => {
  it("adds 8.875% tax and $5 shipping to the catalog price", () => {
    expect(calculateOrderTotal([{ id: "5", quantity: 2 }])).toMatchObject({
      subtotalCents: 2000,
      taxCents: 178,
      shippingCents: 500,
      totalCents: 2678,
    });
  });

  it("has a unique id and a positive whole-cent price for every sku", () => {
    expect(new Set(catalog.map((item) => item.id)).size).toBe(catalog.length);
    for (const item of catalog) {
      expect(Number.isInteger(item.unitPriceCents) && item.unitPriceCents > 0).toBe(true);
    }
  });

  it.each([0, -1, 0.5, NaN, MAX_QUANTITY_PER_ITEM + 1])("rejects quantity %s", (quantity) => {
    expect(() => calculateOrderTotal([{ id: "5", quantity }])).toThrow();
  });

  it("applies the quantity cap across duplicate lines", () => {
    expect(() =>
      calculateOrderTotal([
        { id: "5", quantity: 13 },
        { id: "5", quantity: 13 },
      ])
    ).toThrow();
  });

  it("charges 1 cent for the test item alone, but never waives shipping on real items", () => {
    expect(calculateOrderTotal([{ id: "99", quantity: 1 }]).totalCents).toBe(1);
    const mixed = calculateOrderTotal([
      { id: "99", quantity: 1 },
      { id: "5", quantity: 1 },
    ]);
    expect(mixed.shippingCents).toBe(500);
  });

  it("rejects unknown products and oversized orders", () => {
    expect(() => calculateOrderTotal([{ id: "nope", quantity: 1 }])).toThrow();
    const lines = Array.from({ length: MAX_DISTINCT_ITEMS + 1 }, () => ({ id: "5", quantity: 1 }));
    expect(() => calculateOrderTotal(lines)).toThrow();
  });
});
