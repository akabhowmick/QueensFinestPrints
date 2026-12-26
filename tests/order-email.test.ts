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
    expect(email["Customer-Images"]).toMatch(/NOT ATTACHED.*\nlogo\.png/);
    expect(email["Design-Notes"]).toBe("Make it blue");
  });

  it("warns the shop when the payment is on hold", () => {
    expect(build({ status: "PENDING" })["Payment-Status"]).toContain("ON HOLD");
  });

  const order = { orderId: "PAYPAL1", fields: [{ name: "A", value: "1" }] };
  const answer = (server: Response | Error, backup: Response | Error) => {
    const calls: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, body: init.body });
      const reply = url.startsWith("/.netlify/") ? server : backup;
      if (reply instanceof Error) throw reply;
      return reply;
    });
    return calls;
  };
  const refused = () => new Response("{}", { status: 503 });

  it("sends the photos to our server and skips the backup", async () => {
    const calls = answer(Response.json({ sent: true }), refused());
    expect(await sendOrderEmail("https://backup.test", { ...order, images: [logo] })).toBe("sent");
    expect(calls).toHaveLength(1);
    const body = calls[0].body as FormData;
    expect(body.get("orderId")).toBe("PAYPAL1");
    expect((body.get("image") as File).name).toBe("logo.png");
  });

  it.each([
    ["no photos", [], "sent"],
    ["photos", [logo], "images-failed"],
  ])("uses the backup when our server can't send, with %s", async (_name, images, expected) => {
    const calls = answer(refused(), Response.json({ success: "true" }));
    expect(await sendOrderEmail("https://backup.test", { ...order, images })).toBe(expected);
    expect(calls[1]).toEqual({ url: "https://backup.test", body: '{"A":"1"}' });
  });

  it.each([
    ["the backup refuses", Response.json({ success: "false" })],
    ["the network is down", new TypeError("offline")],
  ])("reports failure when %s", async (_name, backup) => {
    answer(new TypeError("offline"), backup);
    expect(await sendOrderEmail("https://backup.test", { ...order, images: [] })).toBe("failed");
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
