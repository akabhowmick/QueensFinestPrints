import { getStore } from "@netlify/blobs";
import type { OrderTotal, PaymentStatus } from "../../../shared/pricing";
import { PAYPAL_ENV } from "./paypal";
import type { CreateOrderRequest } from "./schemas";

// Order records live in Netlify Blobs (Netlify > Data & Storage > Blobs).
// "unpaid/<PayPal order id>" is written when checkout starts, and becomes
// "paid/<PayPal order id>" once PayPal takes the payment.
export interface OrderRecord {
  paypalOrderId: string;
  createdAt: string;
  paidAt?: string;
  emailedAt?: string;
  paymentStatus: "UNPAID" | PaymentStatus;
  totals: OrderTotal;
  // Missing only if the unpaid record couldn't be saved or found.
  orderNumber?: string;
  customer?: CreateOrderRequest["customer"];
  designNote?: string;
  customizations?: Array<{ id: string; customizations: Array<{ name: string; value: string }> }>;
}

const UNPAID_DAYS_KEPT = 7;
const STORAGE_TIMEOUT_MS = 3000;

// Sandbox and live orders are kept apart, because every deploy shares one store.
const orderStore = () => getStore({ name: `orders-${PAYPAL_ENV}`, consistency: "strong" });

// Saving a record must never fail or stall a payment: the shop also gets an
// email, and PayPal has its own copy.
async function safely(label: string, work: () => Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      work(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timed out")), STORAGE_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error(`orders: ${label} failed`, error);
  } finally {
    clearTimeout(timer);
  }
}

export const saveUnpaidOrder = (
  paypalOrderId: string,
  request: CreateOrderRequest,
  totals: OrderTotal
) =>
  safely(`saving ${paypalOrderId}`, async () => {
    const record: OrderRecord = {
      paypalOrderId,
      createdAt: new Date().toISOString(),
      paymentStatus: "UNPAID",
      totals,
      orderNumber: request.orderNumber,
      customer: request.customer,
      designNote: request.designNote,
      customizations: request.items.map(({ id, customizations }) => ({ id, customizations })),
    };
    await orderStore().setJSON(`unpaid/${paypalOrderId}`, record);
  });

export const markOrderPaid = (
  paypalOrderId: string,
  paymentStatus: PaymentStatus,
  totals: OrderTotal
) =>
  safely(`marking ${paypalOrderId} paid`, async () => {
    const store = orderStore();
    const now = new Date().toISOString();
    const existing = ((await store.get(`paid/${paypalOrderId}`, { type: "json" })) ??
      (await store.get(`unpaid/${paypalOrderId}`, { type: "json" }))) as OrderRecord | null;
    const record: OrderRecord = {
      ...(existing ?? { paypalOrderId, createdAt: now }),
      paidAt: existing?.paidAt ?? now,
      paymentStatus,
      totals,
    };
    await store.setJSON(`paid/${paypalOrderId}`, record);
    await store.delete(`unpaid/${paypalOrderId}`);
  });

export const getPaidOrder = async (paypalOrderId: string) =>
  (await orderStore().get(`paid/${paypalOrderId}`, { type: "json" })) as OrderRecord | null;

export const markOrderEmailed = (paypalOrderId: string) =>
  safely(`marking ${paypalOrderId} emailed`, async () => {
    const order = await getPaidOrder(paypalOrderId);
    if (!order) return;
    await orderStore().setJSON(`paid/${paypalOrderId}`, {
      ...order,
      emailedAt: new Date().toISOString(),
    });
  });

// Abandoned checkouts hold a name and address nobody needs, so they don't stay.
export async function deleteOldUnpaidOrders(now = Date.now()): Promise<number> {
  const store = orderStore();
  const cutoff = now - UNPAID_DAYS_KEPT * 24 * 60 * 60 * 1000;
  const { blobs } = await store.list({ prefix: "unpaid/" });
  let deleted = 0;
  for (const { key } of blobs) {
    const record = (await store.get(key, { type: "json" })) as OrderRecord | null;
    if (record && Date.parse(record.createdAt) < cutoff) {
      await store.delete(key);
      deleted += 1;
    }
  }
  return deleted;
}
