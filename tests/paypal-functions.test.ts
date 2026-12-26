import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Runs the real functions against a fake PayPal and fake storage. Nothing here
// reaches the network.
const { stored, storage } = vi.hoisted(() => {
  const stored = new Map<string, string>();
  const storage = { broken: false };
  return { stored, storage };
});
vi.mock("@netlify/blobs", () => ({
  getStore: () => {
    if (storage.broken) throw new Error("storage is down");
    return {
      get: async (key: string) => JSON.parse(stored.get(key) ?? "null"),
      setJSON: async (key: string, value: unknown) => void stored.set(key, JSON.stringify(value)),
      delete: async (key: string) => void stored.delete(key),
      list: async ({ prefix }: { prefix: string }) => ({
        blobs: [...stored.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key })),
      }),
    };
  },
}));

const customer = {
  firstName: "Test",
  lastName: "Buyer",
  email: "buyer@example.com",
  phone: "555-0100",
  addressLine1: "1 Main St",
  addressLine2: "",
  city: "Queens",
  state: "NY",
  zipCode: "11101",
};
const line = { id: "5", quantity: 1, customizations: [{ name: "Color", value: "Blue" }] };
const checkout = { orderNumber: "0cd138eb-00cd-41cf-8cdd-a7c9ea516813", customer, items: [line], designNote: "Navy blue" };

type Handler = (req: Request) => Promise<Response>;
type Reply = { status?: number; body: unknown };
let createOrder: Handler;
let captureOrder: Handler;
let lookups: Reply[];
let captureReply: Reply;
let createReply: Reply;
let requests: Array<{ method: string; path: string; body: string }>;

const paypalOrder = (value: string, status = "APPROVED", captureStatus?: string) => ({
  id: "ORDER1",
  status,
  purchase_units: [
    {
      amount: { currency_code: "USD", value },
      items: [{ sku: "5", quantity: "1" }],
      ...(captureStatus ? { payments: { captures: [{ id: "C1", status: captureStatus }] } } : {}),
    },
  ],
});

const post = (body: unknown) =>
  new Request("http://test", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const captureCalls = () => requests.filter(({ path }) => path.endsWith("/capture")).length;

beforeAll(async () => {
  vi.stubEnv("PAYPAL_CLIENT_ID", "test");
  vi.stubEnv("PAYPAL_SECRET", "test");
  vi.stubEnv("PAYPAL_ENV", "sandbox");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string, init: { method: string; body?: string }) => {
    const path = new URL(url).pathname;
    const reply = ({ status = 200, body }: Reply) => new Response(JSON.stringify(body), { status });
    if (path === "/v1/oauth2/token") return reply({ body: { access_token: "t", expires_in: 999 } });
    requests.push({ method: init.method, path, body: init.body ?? "" });
    if (path.endsWith("/capture")) return reply(captureReply);
    if (init.method === "GET") return reply(lookups.length > 1 ? lookups.shift()! : lookups[0]);
    return reply(createReply);
  });
  createOrder = (await import("../netlify/functions/create-paypal-order")).default;
  captureOrder = (await import("../netlify/functions/capture-paypal-order")).default;
});

beforeEach(() => {
  requests = [];
  stored.clear();
  storage.broken = false;
  createReply = { status: 201, body: { id: "ORDER1" } };
  lookups = [{ body: paypalOrder("15.89") }];
  captureReply = { status: 201, body: paypalOrder("15.89", "COMPLETED", "COMPLETED") };
});

describe("create-paypal-order", () => {
  it("charges the catalog price and ships to the address from our form", async () => {
    const response = await createOrder(post(checkout));
    expect(response.status).toBe(200);
    const sent = JSON.parse(requests[0].body);
    expect(sent.purchase_units[0].amount.value).toBe("15.89");
    expect(sent.purchase_units[0].shipping.address).toEqual({
      address_line_1: "1 Main St",
      admin_area_2: "Queens",
      admin_area_1: "NY",
      postal_code: "11101",
      country_code: "US",
    });
  });

  it.each([
    ["a client-set price", { ...checkout, items: [{ ...line, price: 0.01 }] }],
    ["a client-set total", { ...checkout, total: 0.01 }],
    ["a negative quantity", { ...checkout, items: [{ ...line, quantity: -1 }] }],
    ["an unknown product", { ...checkout, items: [{ ...line, id: "nope" }] }],
    ["an empty cart", { ...checkout, items: [] }],
    ["a missing customer", { orderNumber: checkout.orderNumber, items: [line] }],
    ["a state outside the US", { ...checkout, customer: { ...customer, state: "ON" } }],
    ["a bad ZIP code", { ...checkout, customer: { ...customer, zipCode: "M5V 2T6" } }],
    ["invalid JSON", "{"],
  ])("rejects %s without calling PayPal", async (_name, body) => {
    expect((await createOrder(post(body))).status).toBe(400);
    expect(requests).toHaveLength(0);
    expect(stored.size).toBe(0);
  });

  it("asks for a new address when PayPal rejects it", async () => {
    createReply = {
      status: 422,
      body: { details: [{ field: "/purchase_units/@reference_id=='default'/shipping/address" }] },
    };
    expect((await createOrder(post(checkout))).status).toBe(422);
  });
});

describe("saved orders", () => {
  it("keeps the customer and personalization once an order is paid", async () => {
    await createOrder(post(checkout));
    expect([...stored.keys()]).toEqual(["unpaid/ORDER1"]);
    await captureOrder(post({ orderId: "ORDER1" }));
    expect([...stored.keys()]).toEqual(["paid/ORDER1"]);
    expect(JSON.parse(stored.get("paid/ORDER1")!)).toMatchObject({
      paymentStatus: "COMPLETED",
      orderNumber: checkout.orderNumber,
      customer,
      designNote: "Navy blue",
      customizations: [{ id: "5", customizations: line.customizations }],
      totals: { totalCents: 1589 },
    });
  });

  it("doesn't mark a declined order as paid", async () => {
    await createOrder(post(checkout));
    captureReply = { status: 422, body: { details: [{ issue: "INSTRUMENT_DECLINED" }] } };
    await captureOrder(post({ orderId: "ORDER1" }));
    expect([...stored.keys()]).toEqual(["unpaid/ORDER1"]);
  });

  it("still takes payment when storage is down", async () => {
    storage.broken = true;
    expect((await createOrder(post(checkout))).status).toBe(200);
    expect((await captureOrder(post({ orderId: "ORDER1" }))).status).toBe(200);
  });

  it("deletes only old unpaid orders", async () => {
    const { deleteOldUnpaidOrders } = await import("../netlify/functions/_shared/orders");
    const save = (key: string, daysAgo: number) =>
      stored.set(
        key,
        JSON.stringify({ createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString() })
      );
    save("unpaid/old", 8);
    save("unpaid/recent", 1);
    save("paid/old", 400);
    expect(await deleteOldUnpaidOrders()).toBe(1);
    expect([...stored.keys()].sort()).toEqual(["paid/old", "unpaid/recent"]);
  });
});

describe("capture-paypal-order", () => {
  const capture = () => captureOrder(post({ orderId: "ORDER1" }));

  it("reports a completed payment", async () => {
    const response = await capture();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "COMPLETED", totalCents: 1589 });
  });

  it("refuses to capture when the amount doesn't match the catalog", async () => {
    lookups = [{ body: paypalOrder("0.01") }];
    expect((await capture()).status).toBe(409);
    expect(captureCalls()).toBe(0);
  });

  it.each(["DECLINED", "FAILED"])("doesn't treat a %s payment as paid", async (status) => {
    captureReply = { status: 201, body: paypalOrder("15.89", "COMPLETED", status) };
    expect((await capture()).status).toBe(402);
  });

  it("reports a declined card", async () => {
    captureReply = { status: 422, body: { details: [{ issue: "INSTRUMENT_DECLINED" }] } };
    expect((await capture()).status).toBe(402);
  });

  it.each(["PENDING", undefined])("reports capture status %s as pending", async (status) => {
    captureReply = { status: 201, body: paypalOrder("15.89", "COMPLETED", status) };
    expect(await (await capture()).json()).toMatchObject({ status: "PENDING" });
  });

  it("doesn't capture an already completed order again", async () => {
    lookups = [{ body: paypalOrder("15.89", "COMPLETED", "COMPLETED") }];
    expect((await capture()).status).toBe(200);
    expect(captureCalls()).toBe(0);
  });

  it("looks up the real status when PayPal says it was already captured", async () => {
    lookups = [
      { body: paypalOrder("15.89") },
      { body: paypalOrder("15.89", "COMPLETED", "DECLINED") },
    ];
    captureReply = { status: 422, body: { details: [{ issue: "ORDER_ALREADY_CAPTURED" }] } };
    expect((await capture()).status).toBe(402);
  });
});
