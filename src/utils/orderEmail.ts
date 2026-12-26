import type { Product, User } from "../Types/interfaces";
import { fitArtworkForUpload, type Artwork } from "./artwork";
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

// The backup email, sent by FormSubmit when our own server can't send one. It
// carries no photos: FormSubmit doesn't say it accepts them this way.
// What was bought and paid comes from the server's capture response.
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
    {
      name: "Customer-Images",
      value:
        artwork.files.length > 0
          ? `NOT ATTACHED. We asked the customer to send them again:\n${artwork.files.map((file) => file.name).join("\n")}`
          : "None added at checkout",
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

// Asks our server to email the order with its photos. If it can't, the order
// still goes out through FormSubmit, so an email problem never loses one.
export async function sendOrderEmail(
  backupEndpoint: string,
  { orderId, fields, images }: { orderId: string; fields: EmailField[]; images: File[] }
): Promise<OrderEmailStatus> {
  let photos: File[] = [];
  try {
    photos = await fitArtworkForUpload(images);
  } catch {
    // An unreadable photo shouldn't hold up the order email.
  }

  const form = new FormData();
  form.append("orderId", orderId);
  form.append("imageCount", String(images.length));
  photos.forEach((file) => form.append("image", file, file.name));
  const emailed = await post("/.netlify/functions/send-order-email", {
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  if (emailed?.sent === true) return photos.length === images.length ? "sent" : "images-failed";

  const backup = await post(backupEndpoint, {
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(Object.fromEntries(fields.map(({ name, value }) => [name, value]))),
    // Lets the request finish if the customer closes the tab right after paying.
    keepalive: true,
    signal: AbortSignal.timeout(15_000),
  });
  // FormSubmit answers with the text "true" or "false".
  if (String(backup?.success) !== "true") return "failed";
  return images.length === 0 ? "sent" : "images-failed";
}

async function post(url: string, init: RequestInit): Promise<Record<string, unknown> | null> {
  try {
    const response = await fetch(url, { ...init, method: "POST" });
    return response.ok ? ((await response.json()) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
