import { calculateOrderTotal, centsToDollarString, type OrderTotal } from "../../shared/pricing";
import { jsonResponse } from "./_shared/http";
import { saveUnpaidOrder } from "./_shared/orders";
import { paypalRequest, PayPalApiError, type PayPalOrderItem } from "./_shared/paypal";
import { CreateOrderSchema } from "./_shared/schemas";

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

  const parsed = CreateOrderSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonResponse(400, { error: "Invalid request." });
  }

  let orderTotal: OrderTotal;
  try {
    orderTotal = calculateOrderTotal(parsed.data.items);
  } catch {
    return jsonResponse(400, { error: "Invalid request." });
  }

  const { customer } = parsed.data;
  const items: PayPalOrderItem[] = orderTotal.items.map((line) => ({
    name: line.name.slice(0, 127),
    sku: line.id,
    quantity: String(line.quantity),
    unit_amount: {
      currency_code: orderTotal.currency,
      value: centsToDollarString(line.unitPriceCents),
    },
    category: "PHYSICAL_GOODS",
  }));

  try {
    const order = await paypalRequest<{ id: string }>("/v2/checkout/orders", {
      method: "POST",
      body: {
        intent: "CAPTURE",
        purchase_units: [
          {
            amount: {
              currency_code: orderTotal.currency,
              value: centsToDollarString(orderTotal.totalCents),
              breakdown: {
                item_total: {
                  currency_code: orderTotal.currency,
                  value: centsToDollarString(orderTotal.subtotalCents),
                },
                tax_total: {
                  currency_code: orderTotal.currency,
                  value: centsToDollarString(orderTotal.taxCents),
                },
                shipping: {
                  currency_code: orderTotal.currency,
                  value: centsToDollarString(orderTotal.shippingCents),
                },
              },
            },
            items,
            shipping: {
              name: { full_name: `${customer.firstName} ${customer.lastName}` },
              address: {
                address_line_1: customer.addressLine1,
                ...(customer.addressLine2 ? { address_line_2: customer.addressLine2 } : {}),
                admin_area_2: customer.city,
                admin_area_1: customer.state,
                postal_code: customer.zipCode,
                country_code: "US",
              },
            },
          },
        ],
        // Ship to the address checked on our own form, not another one saved
        // in the customer's PayPal account.
        application_context: { shipping_preference: "SET_PROVIDED_ADDRESS" },
      },
    });

    await saveUnpaidOrder(order.id, parsed.data, orderTotal);
    return jsonResponse(200, { orderId: order.id });
  } catch (error) {
    if (isAddressRejection(error)) {
      return jsonResponse(422, { error: "Address was not accepted.", code: "ADDRESS_REJECTED" });
    }
    if (error instanceof PayPalApiError) {
      console.error("create-paypal-order: PayPal request failed", error.status, error.body);
    } else {
      console.error("create-paypal-order: unexpected error", error);
    }
    return jsonResponse(502, { error: "Unable to start payment. Please try again." });
  }
};

function isAddressRejection(error: unknown): boolean {
  if (!(error instanceof PayPalApiError)) return false;
  const body = error.body as { details?: Array<{ field?: string; issue?: string }> } | null;
  return Boolean(
    body?.details?.some(
      ({ field, issue }) => field?.includes("/shipping/") || issue?.includes("SHIPPING_ADDRESS")
    )
  );
}
