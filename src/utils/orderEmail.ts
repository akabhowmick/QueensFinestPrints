import type { Product, User } from "../Types/interfaces";
import type { Artwork } from "./artwork";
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

// "images-failed" means the shop has the order but not the pictures.
export type OrderEmailStatus = "sending" | "sent" | "images-failed" | "failed";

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

const IMAGES_FIELD = "Customer-Images";

// What was bought and paid comes from the server's capture response. The cart
// only supplies the personalization text, which the server never sees.
export function buildOrderEmailFields({
  summary,
  items,
  user,
  orderNumber,
  artwork,
}: {
  summary: CaptureSummary;
  items: Product[];
  user: User;
  orderNumber: string;
  artwork: Artwork;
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
    // Lists the file names, so the shop notices if an attachment is missing.
    {
      name: IMAGES_FIELD,
      value: artwork.files.map((file) => file.name).join("\n") || "None added at checkout",
    },
    ...(artwork.note.trim() ? [{ name: "Design-Notes", value: artwork.note.trim() }] : []),
    ...summary.items.map((line, index) => ({
      name: `Item-${index + 1}`,
      value:
        `${line.name}\nQuantity: ${line.quantity}\nPrice: $${centsToDollarString(line.unitPriceCents)} each` +
        describeChoices(items.find((item) => item.skuId === line.id)),
    })),
  ];
}

// Sends the order with its images in one email. If that fails, the order still
// goes out without them, so a bad upload can never lose a paid order.
export async function sendOrderEmail(
  endpoint: string,
  fields: EmailField[],
  images: File[]
): Promise<OrderEmailStatus> {
  if (images.length === 0) {
    return (await sendFields(endpoint, fields)) ? "sent" : "failed";
  }

  const form = new FormData();
  fields.forEach(({ name, value }) => form.append(name, value));
  images.forEach((file, index) => form.append(`Image-${index + 1}`, file, file.name));
  if (await post(endpoint, { body: form, signal: AbortSignal.timeout(90_000) })) return "sent";

  const withoutImages = fields.map((field) =>
    field.name === IMAGES_FIELD
      ? {
          ...field,
          value: `NOT ATTACHED. We asked the customer to send them again:\n${field.value}`,
        }
      : field
  );
  return (await sendFields(endpoint, withoutImages)) ? "images-failed" : "failed";
}

const sendFields = (endpoint: string, fields: EmailField[]) =>
  post(endpoint, {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.fromEntries(fields.map(({ name, value }) => [name, value]))),
    // Lets the request finish if the customer closes the tab right after paying.
    // Browsers only allow this for small requests, so not for images.
    keepalive: true,
    signal: AbortSignal.timeout(15_000),
  });

// True only when FormSubmit says it accepted the email.
async function post(endpoint: string, init: RequestInit): Promise<boolean> {
  try {
    const response = await fetch(endpoint, {
      ...init,
      method: "POST",
      headers: { Accept: "application/json", ...init.headers },
    });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: boolean | string };
    return String(result.success) === "true";
  } catch {
    return false;
  }
}
