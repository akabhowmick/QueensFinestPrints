import { z } from "zod";
import {
  calculateOrderTotal,
  centsToDollarString,
  type CaptureSummary,
  type OrderTotal,
  type PaymentStatus,
} from "../../shared/pricing";
import { jsonResponse } from "./_shared/http";
import { markOrderPaid } from "./_shared/orders";
import { paypalRequest, PayPalApiError, type PayPalOrder } from "./_shared/paypal";

const CaptureOrderSchema = z.object({ orderId: z.string().min(1) }).strict();

export default async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." }, { Allow: "POST" });
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse(400, { error: "Invalid request." });
  }

  const parsed = CaptureOrderSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonResponse(400, { error: "Invalid request." });
  }
  const { orderId } = parsed.data;

  let order: PayPalOrder;
  try {
    order = await paypalRequest<PayPalOrder>(`/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
      method: "GET",
    });
  } catch (error) {
    logPaypalError("order lookup", error);
    return jsonResponse(502, { error: "Unable to verify payment. Please try again." });
  }

  // Reconstruct the order's items from PayPal's own stored data (sku +
  // quantity, set at create time) and recompute the authoritative total
  // ourselves -- there is no order database, so PayPal's stored order is the
  // only durable record between create and capture.
  const purchaseUnit = order.purchase_units[0];
  const orderItems = (purchaseUnit?.items ?? []).map((item) => ({
    id: item.sku,
    quantity: Number(item.quantity),
  }));

  let authoritative: OrderTotal;
  try {
    authoritative = calculateOrderTotal(orderItems);
  } catch (error) {
    console.error("capture-paypal-order: could not recompute total for order", orderId, error);
    return jsonResponse(409, { error: "Order could not be verified." });
  }

  const expectedValue = centsToDollarString(authoritative.totalCents);
  const amountMatches =
    purchaseUnit?.amount?.value === expectedValue &&
    purchaseUnit?.amount?.currency_code === authoritative.currency;

  if (!amountMatches) {
    console.error(
      "capture-paypal-order: amount mismatch, refusing to capture.",
      "orderId:",
      orderId,
      "paypalAmount:",
      purchaseUnit?.amount,
      "expected:",
      { value: expectedValue, currency_code: authoritative.currency }
    );
    return jsonResponse(409, { error: "Order could not be verified." });
  }

  if (order.status === "COMPLETED") {
    return await paymentResponse(order, authoritative);
  }

  try {
    const captured = await paypalRequest<PayPalOrder>(
      `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
      {
        method: "POST",
        body: {},
        // Derived deterministically from orderId so a retried or
        // double-submitted capture reuses the same idempotency key instead
        // of charging the customer twice.
        headers: {
          "PayPal-Request-Id": `capture-${orderId}`,
          Prefer: "return=representation",
        },
      }
    );
    return await paymentResponse(captured, authoritative);
  } catch (error) {
    if (hasIssue(error, "ORDER_ALREADY_CAPTURED")) {
      // Our copy of the order predates that capture, so fetch the current one.
      try {
        const current = await paypalRequest<PayPalOrder>(
          `/v2/checkout/orders/${encodeURIComponent(orderId)}`,
          { method: "GET" }
        );
        return await paymentResponse(current, authoritative);
      } catch (lookupError) {
        logPaypalError("order lookup after capture", lookupError);
        return jsonResponse(502, { error: "Unable to verify payment. Please try again." });
      }
    }
    if (hasIssue(error, "INSTRUMENT_DECLINED")) {
      return declinedResponse();
    }
    logPaypalError("capture", error);
    return jsonResponse(502, { error: "Payment could not be completed. Please try again." });
  }
};

function hasIssue(error: unknown, issue: string): boolean {
  if (!(error instanceof PayPalApiError)) return false;
  const body = error.body as { details?: Array<{ issue?: string }> } | null;
  return Boolean(body?.details?.some((detail) => detail.issue === issue));
}

function declinedResponse(): Response {
  return jsonResponse(402, { error: "Payment was declined.", code: "PAYMENT_DECLINED" });
}

// An order can be COMPLETED while the payment inside it was declined or is on
// hold, so the capture's own status decides whether the customer has paid.
async function paymentResponse(
  order: PayPalOrder,
  authoritative: OrderTotal
): Promise<Response> {
  const captureStatus = order.purchase_units?.[0]?.payments?.captures?.[0]?.status;

  let status: PaymentStatus;
  if (captureStatus === "COMPLETED") {
    status = "COMPLETED";
  } else if (captureStatus === "PENDING" || captureStatus === undefined) {
    // No status at all is unexpected. Money may have moved, so report it as
    // unconfirmed instead of telling the customer it failed.
    if (captureStatus === undefined) {
      console.error("capture-paypal-order: no capture status for order", order.id);
    }
    status = "PENDING";
  } else {
    console.error("capture-paypal-order: payment not completed", order.id, captureStatus);
    return declinedResponse();
  }

  await markOrderPaid(order.id, status, authoritative);
  const summary: CaptureSummary = { orderId: order.id, status, ...authoritative };
  return jsonResponse(200, summary);
}

function logPaypalError(context: string, error: unknown) {
  if (error instanceof PayPalApiError) {
    console.error(`capture-paypal-order: ${context} failed`, error.status, error.body);
  } else {
    console.error(`capture-paypal-order: ${context} failed`, error);
  }
}
