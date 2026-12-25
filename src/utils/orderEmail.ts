import type { Product, User } from "../Types/interfaces";
import { centsToDollarString, type CaptureSummary } from "../../shared/pricing";

export interface EmailField {
  name: string;
  value: string;
}

export interface PaidOrder {
  summary: CaptureSummary;
  items: Product[];
  emailFields: EmailField[];
}

export type OrderEmailStatus = "sending" | "sent" | "failed";

const describeChoices = (product: Product | undefined): string => {
  const lines = [
    ...(product?.requiredCustomizations ?? []),
    ...(product?.customerChoices ?? []),
  ].map(({ name, value }) => `${name}: ${value || "(blank)"}`);
  return lines.length > 0 ? `\n${lines.join("\n")}` : "";
};

export const formatAddress = (user: User): string =>
  [user.addressLine1, user.addressLine2, user.city, `${user.state} ${user.zipCode}`, user.country]
    .filter(Boolean)
    .join(", ");

// What was bought and paid comes from the server's capture response. The cart
// only supplies the personalization text, which the server never sees.
export function buildOrderEmailFields({
  summary,
  items,
  user,
  orderNumber,
}: {
  summary: CaptureSummary;
  items: Product[];
  user: User;
  orderNumber: string;
}): EmailField[] {
  return [
    { name: "_template", value: "table" },
    { name: "_subject", value: `Order Summary for Queens Finest Prints Order N. - ${orderNumber}!` },
    { name: "_cc", value: user.email },
    { name: "Order-Number", value: orderNumber },
    { name: "PayPal-Order-ID", value: summary.orderId },
    {
      name: "Payment-Status",
      value:
        summary.status === "COMPLETED"
          ? "Paid"
          : "ON HOLD at PayPal. Check that it has cleared before making or shipping this order.",
    },
    { name: "Total-Cost", value: `$${centsToDollarString(summary.totalCents)}` },
    { name: "Customer-Name", value: `${user.firstName} ${user.lastName}`.trim() },
    { name: "Email-Address", value: user.email },
    { name: "Phone-Number", value: user.phone },
    {
      name: "Shipping-Address",
      value: formatAddress(user),
    },
    ...summary.items.map((line, index) => ({
      name: `Item-${index + 1}`,
      value:
        `${line.name}\nQuantity: ${line.quantity}\nPrice: $${centsToDollarString(line.unitPriceCents)} each` +
        describeChoices(items.find((item) => item.skuId === line.id)),
    })),
  ];
}

// True only when FormSubmit says it accepted the email. Anything else returns
// false so the review step can offer the customer a way to send it by hand.
export async function sendOrderEmail(endpoint: string, fields: EmailField[]): Promise<boolean> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(Object.fromEntries(fields.map(({ name, value }) => [name, value]))),
      // Lets the request finish if the customer closes the tab right after paying.
      keepalive: true,
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: boolean | string };
    return String(result.success) === "true";
  } catch {
    return false;
  }
}
