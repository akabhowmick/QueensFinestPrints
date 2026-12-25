import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Runs the real functions against a fake PayPal. Nothing here reaches the network.
type Handler = (req: Request) => Promise<Response>;
type Reply = { status?: number; body: unknown };
let createOrder: Handler;
let captureOrder: Handler;
let lookups: Reply[];
let captureReply: Reply;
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
    return reply({ status: 201, body: { id: "ORDER1" } });
  });
  createOrder = (await import("../netlify/functions/create-paypal-order")).default;
  captureOrder = (await import("../netlify/functions/capture-paypal-order")).default;
});

beforeEach(() => {
  requests = [];
  lookups = [{ body: paypalOrder("15.88") }];
  captureReply = { status: 201, body: paypalOrder("15.88", "COMPLETED", "COMPLETED") };
});

describe("create-paypal-order", () => {
  it("charges the catalog price", async () => {
    const response = await createOrder(post({ items: [{ id: "5", quantity: 1 }] }));
    expect(response.status).toBe(200);
    expect(JSON.parse(requests[0].body).purchase_units[0].amount.value).toBe("15.88");
  });

  it.each([
    ["a client-set price", { items: [{ id: "5", quantity: 1, price: 0.01 }] }],
    ["a client-set total", { items: [{ id: "5", quantity: 1 }], total: 0.01 }],
    ["a negative quantity", { items: [{ id: "5", quantity: -1 }] }],
    ["an unknown product", { items: [{ id: "nope", quantity: 1 }] }],
    ["an empty cart", { items: [] }],
    ["invalid JSON", "{"],
  ])("rejects %s without calling PayPal", async (_name, body) => {
    expect((await createOrder(post(body))).status).toBe(400);
    expect(requests).toHaveLength(0);
  });
});

describe("capture-paypal-order", () => {
  const capture = () => captureOrder(post({ orderId: "ORDER1" }));

  it("reports a completed payment", async () => {
    const response = await capture();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "COMPLETED", totalCents: 1588 });
  });

  it("refuses to capture when the amount doesn't match the catalog", async () => {
    lookups = [{ body: paypalOrder("0.01") }];
    expect((await capture()).status).toBe(409);
    expect(captureCalls()).toBe(0);
  });

  it.each(["DECLINED", "FAILED"])("doesn't treat a %s payment as paid", async (status) => {
    captureReply = { status: 201, body: paypalOrder("15.88", "COMPLETED", status) };
    expect((await capture()).status).toBe(402);
  });

  it("reports a declined card", async () => {
    captureReply = { status: 422, body: { details: [{ issue: "INSTRUMENT_DECLINED" }] } };
    expect((await capture()).status).toBe(402);
  });

  it.each(["PENDING", undefined])("reports capture status %s as pending", async (status) => {
    captureReply = { status: 201, body: paypalOrder("15.88", "COMPLETED", status) };
    expect(await (await capture()).json()).toMatchObject({ status: "PENDING" });
  });

  it("doesn't capture an already completed order again", async () => {
    lookups = [{ body: paypalOrder("15.88", "COMPLETED", "COMPLETED") }];
    expect((await capture()).status).toBe(200);
    expect(captureCalls()).toBe(0);
  });

  it("looks up the real status when PayPal says it was already captured", async () => {
    lookups = [
      { body: paypalOrder("15.88") },
      { body: paypalOrder("15.88", "COMPLETED", "DECLINED") },
    ];
    captureReply = { status: 422, body: { details: [{ issue: "ORDER_ALREADY_CAPTURED" }] } };
    expect((await capture()).status).toBe(402);
  });
});
