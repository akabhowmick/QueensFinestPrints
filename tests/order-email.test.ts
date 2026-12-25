import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateOrderTotal, type CaptureSummary } from "../shared/pricing";
import type { Product } from "../src/Types/interfaces";
import { buildOrderEmailFields, sendOrderEmail } from "../src/utils/orderEmail";

const summary: CaptureSummary = {
  orderId: "PAYPAL1",
  status: "COMPLETED",
  ...calculateOrderTotal([{ id: "5", quantity: 2 }]),
};
const user = {
  firstName: "Test",
  lastName: "Buyer",
  email: "buyer@example.com",
  phone: "555-0100",
  addressLine1: "1 Main St",
  addressLine2: "Apt 2",
  city: "Queens",
  state: "NY",
  country: "United States",
  zipCode: "11101",
};
const items = [
  { skuId: "5", price: 0.01, requiredCustomizations: [{ name: "Color", value: "Blue" }] },
] as unknown as Product[];
const build = (over: Partial<CaptureSummary> = {}) =>
  Object.fromEntries(
    buildOrderEmailFields({ summary: { ...summary, ...over }, items, user, orderNumber: "N1" }).map(
      ({ name, value }) => [name, value]
    )
  );

afterEach(() => vi.unstubAllGlobals());

describe("order email", () => {
  it("includes the address, PayPal id, personalization and the captured total", () => {
    const email = build();
    expect(email["Shipping-Address"]).toBe("1 Main St, Apt 2, Queens, NY 11101, United States");
    expect(email["PayPal-Order-ID"]).toBe("PAYPAL1");
    expect(email["Total-Cost"]).toBe("$26.75");
    expect(email["Payment-Status"]).toBe("Paid");
    expect(email["Item-1"]).toContain("Quantity: 2");
    expect(email["Item-1"]).toContain("Color: Blue");
  });

  it("warns the shop when the payment is on hold", () => {
    expect(build({ status: "PENDING" })["Payment-Status"]).toContain("ON HOLD");
  });

  it.each([
    ["accepted", { success: "true" }, 200, true],
    ["refused", { success: "false" }, 200, false],
    ["a server error", { success: "true" }, 500, false],
  ])("handles %s", async (_name, body, status, expected) => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status }));
    expect(await sendOrderEmail("https://example.test", [])).toBe(expected);
  });

  it("reports failure when the network is down", async () => {
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
    expect(await sendOrderEmail("https://example.test", [])).toBe(false);
  });
});
