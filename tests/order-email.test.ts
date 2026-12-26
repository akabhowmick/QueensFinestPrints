import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateOrderTotal, type CaptureSummary } from "../shared/pricing";
import type { Product } from "../src/Types/interfaces";
import { addArtworkFiles } from "../src/utils/artwork";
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
const logo = new File(["logo"], "logo.png", { type: "image/png" });
const artwork = { files: [logo], note: " Make it blue " };
const build = (over: Partial<CaptureSummary> = {}) =>
  Object.fromEntries(
    buildOrderEmailFields({ summary: { ...summary, ...over }, items, user, orderNumber: "N1", artwork }).map(
      ({ name, value }) => [name, value]
    )
  );

afterEach(() => vi.unstubAllGlobals());

describe("order email", () => {
  it("includes the address, PayPal id, personalization and the captured total", () => {
    const email = build();
    expect(email["Shipping-Address"]).toBe("1 Main St, Apt 2, Queens, NY 11101, United States");
    expect(email["PayPal-Order-ID"]).toBe("PAYPAL1");
    expect(email["Total-Cost"]).toBe("$26.78");
    expect(email["Payment-Status"]).toBe("Paid");
    expect(email["Item-1"]).toContain("Quantity: 2");
    expect(email["Item-1"]).toContain("Color: Blue");
    expect(email["Customer-Images"]).toBe("logo.png");
    expect(email["Design-Notes"]).toBe("Make it blue");
  });

  it("warns the shop when the payment is on hold", () => {
    expect(build({ status: "PENDING" })["Payment-Status"]).toContain("ON HOLD");
  });

  it.each([
    ["accepted", { success: "true" }, 200, "sent"],
    ["refused", { success: "false" }, 200, "failed"],
    ["a server error", { success: "true" }, 500, "failed"],
  ])("handles %s", async (_name, body, status, expected) => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status }));
    expect(await sendOrderEmail("https://example.test", [], [])).toBe(expected);
  });

  it("reports failure when the network is down", async () => {
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
    expect(await sendOrderEmail("https://example.test", [], [])).toBe("failed");
  });

  it("attaches the images to the order email", async () => {
    const fetched = vi.fn<typeof fetch>(async () => Response.json({ success: "true" }));
    vi.stubGlobal("fetch", fetched);
    expect(await sendOrderEmail("https://example.test", [{ name: "A", value: "1" }], [logo])).toBe("sent");
    const body = fetched.mock.calls[0][1]?.body as FormData;
    expect(body.get("A")).toBe("1");
    expect((body.get("Image-1") as File).name).toBe("logo.png");
    expect(fetched).toHaveBeenCalledTimes(1);
  });

  it("still sends the order when the images are refused", async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      bodies.push(init.body);
      return Response.json({ success: init.body instanceof FormData ? "false" : "true" });
    });
    const fields = [{ name: "Customer-Images", value: "logo.png" }];
    expect(await sendOrderEmail("https://example.test", fields, [logo])).toBe("images-failed");
    expect(bodies[1]).toContain("NOT ATTACHED");
  });
});

describe("choosing images", () => {
  const image = (name: string, size = 10, type = "image/png") =>
    new File([new Uint8Array(size)], name, { type, lastModified: 1 });

  it("adds images and ignores one picked twice", () => {
    const first = addArtworkFiles([], [image("a.png")]).files;
    expect(addArtworkFiles(first, [image("a.png"), image("b.png")]).files).toHaveLength(2);
  });

  it.each([
    ["the wrong type", [image("a.pdf", 10, "application/pdf")]],
    ["too many", Array.from({ length: 6 }, (_, i) => image(`${i}.png`))],
    ["too large", [image("big.png", 9 * 1024 * 1024 + 1)]],
  ])("refuses %s and keeps the earlier images", (_name, chosen) => {
    const kept = [image("kept.png")];
    const result = addArtworkFiles(kept, chosen);
    expect(result.files).toBe(kept);
    expect(result.error).toBeTruthy();
  });
});
