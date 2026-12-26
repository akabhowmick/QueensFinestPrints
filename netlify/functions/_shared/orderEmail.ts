import { centsToDollarString } from "../../../shared/pricing";
import type { OrderRecord } from "./orders";

const SHOP_INBOX = "queensfinestprints@gmail.com";
// The domain must be verified in Resend, or it refuses to send.
const FROM = "Queens Finest Prints <orders@queensfinestprints.com>";
const RESEND_TIMEOUT_MS = 8000;

export interface Attachment {
  filename: string;
  content: string; // base64
}

export type CompleteOrder = OrderRecord & Required<Pick<OrderRecord, "customer" | "orderNumber">>;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function orderEmailRows(
  order: CompleteOrder,
  attached: string[],
  missingImages: number
): Array<[string, string]> {
  const { customer, totals } = order;
  const images = [
    ...attached,
    ...(missingImages > 0
      ? [`${missingImages} NOT ATTACHED. We asked the customer to send them again.`]
      : []),
  ];
  return [
    ["Order number", order.orderNumber],
    ["PayPal order ID", order.paypalOrderId],
    [
      "Payment",
      order.paymentStatus === "COMPLETED"
        ? "Paid"
        : "ON HOLD at PayPal. Check that it has cleared before making or shipping this order.",
    ],
    ["Name", `${customer.firstName} ${customer.lastName}`],
    ["Email", customer.email],
    ["Phone", customer.phone],
    [
      "Ship to",
      [
        customer.addressLine1,
        customer.addressLine2,
        `${customer.city}, ${customer.state} ${customer.zipCode}`,
        "United States",
      ]
        .filter(Boolean)
        .join("\n"),
    ],
    ...totals.items.map((line, index): [string, string] => [
      `Item ${index + 1}`,
      [
        line.name,
        `Quantity: ${line.quantity}`,
        `Price: $${centsToDollarString(line.unitPriceCents)} each`,
        ...(order.customizations
          ?.find(({ id }) => id === line.id)
          ?.customizations.map(({ name, value }) => `${name}: ${value || "(blank)"}`) ?? []),
      ].join("\n"),
    ]),
    ["Design notes", order.designNote || "None"],
    ["Images", images.join("\n") || "None added at checkout"],
    ["Shipping", `$${centsToDollarString(totals.shippingCents)}`],
    ["Tax", `$${centsToDollarString(totals.taxCents)}`],
    ["Total", `$${centsToDollarString(totals.totalCents)}`],
  ];
}

// One email to the shop with the customer on cc, photos attached.
export async function sendOrderEmail(
  apiKey: string,
  order: CompleteOrder,
  attachments: Attachment[],
  missingImages: number
): Promise<void> {
  const rows = orderEmailRows(
    order,
    attachments.map(({ filename }) => filename),
    missingImages
  );
  const cell = "padding:8px 12px;border:1px solid #ddd;text-align:left;vertical-align:top";
  const html = `<h1 style="font-size:20px">Queens Finest Prints order</h1>
<p>Thank you for your order. We'll send a design to approve before we print.</p>
<table style="border-collapse:collapse;font-family:sans-serif;font-size:14px">${rows
    .map(
      ([name, value]) =>
        `<tr><th style="${cell}">${escapeHtml(name)}</th><td style="${cell}">${escapeHtml(value).replace(/\n/g, "<br>")}</td></tr>`
    )
    .join("")}</table>`;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // A repeated request for the same order can't send a second email.
      "Idempotency-Key": `order-email/${order.paypalOrderId}`,
    },
    body: JSON.stringify({
      from: FROM,
      to: [SHOP_INBOX],
      cc: [order.customer.email],
      // A reply from either side reaches the other.
      reply_to: [SHOP_INBOX, order.customer.email],
      subject: `Queens Finest Prints order ${order.orderNumber}`,
      html,
      text: rows.map(([name, value]) => `${name}: ${value}`).join("\n"),
      attachments,
    }),
    signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
  });
  if (!response.ok) {
    // Resend's error names say what's wrong without repeating order details.
    const error = (await response.json().catch(() => null)) as { name?: string } | null;
    throw new Error(`Resend returned ${response.status} ${error?.name ?? ""}`);
  }
}
