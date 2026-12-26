import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { calculateOrderTotal } from "../shared/pricing";

const stored = vi.hoisted(() => new Map<string, string>());
vi.mock("@netlify/blobs", () => ({
  getStore: () => ({
    get: async (key: string) => JSON.parse(stored.get(key) ?? "null"),
    setJSON: async (key: string, value: unknown) => void stored.set(key, JSON.stringify(value)),
  }),
}));

const png = Buffer.from("89504e470d0a1a0a00", "hex");
const photo = (content: Uint8Array = png, name = "my <logo>.png") =>
  new File([new Uint8Array(content)], name, { type: "image/png" });
const order = {
  paypalOrderId: "ORDER1",
  orderNumber: "N1",
  createdAt: "2026-12-26T00:00:00Z",
  paymentStatus: "COMPLETED",
  totals: calculateOrderTotal([{ id: "5", quantity: 1 }]),
  designNote: "<script>alert(1)</script>",
  customizations: [{ id: "5", customizations: [{ name: "Color", value: "Blue" }] }],
  customer: {
    firstName: "Test",
    lastName: "Buyer",
    email: "buyer@example.com",
    phone: "555-0100",
    addressLine1: "1 Main St",
    addressLine2: "",
    city: "Queens",
    state: "NY",
    zipCode: "11101",
  },
};

let sent: Array<{ headers: Record<string, string>; body: Record<string, unknown> }>;
let resendStatus: number;

const send = async (images: File[] = [], imageCount = images.length, orderId = "ORDER1") => {
  const { default: handler } = await import("../netlify/functions/send-order-email");
  const body = new FormData();
  body.append("orderId", orderId);
  body.append("imageCount", String(imageCount));
  images.forEach((image) => body.append("image", image));
  return (await handler(new Request("http://test", { method: "POST", body }))).status;
};

beforeEach(() => {
  sent = [];
  resendStatus = 200;
  stored.clear();
  stored.set("paid/ORDER1", JSON.stringify(order));
  for (const name of ["PAYPAL_CLIENT_ID", "PAYPAL_SECRET"]) vi.stubEnv(name, "test");
  vi.stubEnv("PAYPAL_ENV", "sandbox");
  vi.stubEnv("RESEND_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (_url: string, init: { headers: Record<string, string>; body: string }) => {
    sent.push({ headers: init.headers, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ id: "1" }), { status: resendStatus });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("emails the saved order with the photo attached", async () => {
  expect(await send([photo()])).toBe(200);
  const { headers, body } = sent[0];
  expect(headers["Idempotency-Key"]).toBe("order-email/ORDER1");
  expect(body).toMatchObject({
    to: ["queensfinestprints@gmail.com"],
    cc: ["buyer@example.com"],
    attachments: [{ filename: "1-my _logo_.png", content: png.toString("base64") }],
  });
  expect(body.text).toContain("Color: Blue");
  expect(body.text).toContain("Total: $15.89");
  expect(body.html).not.toContain("<script>");
});

it("sends each order only once", async () => {
  await send();
  expect(await send()).toBe(200);
  expect(sent).toHaveLength(1);
});

it("tells the shop when a photo is missing", async () => {
  await send([], 2);
  expect(sent[0].body.text).toContain("2 NOT ATTACHED");
});

it("refuses unpaid orders, files that aren't images, and oversized photos", async () => {
  stored.set("unpaid/ORDER2", JSON.stringify(order));
  expect(await send([], 0, "ORDER2")).toBe(404);
  expect(await send([], 0, "../unpaid/ORDER2")).toBe(400);
  expect(await send([photo(Buffer.from("<html>"))])).toBe(400);
  expect(await send([photo(Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]))])).toBe(400);
  expect(await send(Array.from({ length: 6 }, () => photo()))).toBe(400);
  expect(sent).toHaveLength(0);
});

it("reports a failure so checkout can use the backup, and can be retried", async () => {
  resendStatus = 403;
  expect(await send()).toBe(502);
  resendStatus = 200;
  expect(await send()).toBe(200);
});

it("says so when no key is set", async () => {
  vi.stubEnv("RESEND_API_KEY", "");
  expect(await send()).toBe(503);
  expect(sent).toHaveLength(0);
});
