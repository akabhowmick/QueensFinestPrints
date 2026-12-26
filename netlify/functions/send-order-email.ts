import { MAX_ARTWORK_FILES, MAX_ARTWORK_UPLOAD_BYTES } from "../../shared/artwork";
import { jsonResponse } from "./_shared/http";
import { sendOrderEmail, type Attachment, type CompleteOrder } from "./_shared/orderEmail";
import { getPaidOrder, markOrderEmailed } from "./_shared/orders";

// Emails a paid order, with the customer's photos, to the shop and customer.
// Everything except the photos comes from the order we saved, and an order is
// only emailed once, so this can't be used to send anything else.
export default async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." }, { Allow: "POST" });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return jsonResponse(503, { error: "Order email isn't set up." });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonResponse(400, { error: "Invalid request." });
  }
  const orderId = form.get("orderId");
  const imageCount = Number(form.get("imageCount"));
  const files = form.getAll("image");
  if (
    typeof orderId !== "string" ||
    !/^[A-Za-z0-9-]{1,64}$/.test(orderId) ||
    !Number.isInteger(imageCount) ||
    imageCount < files.length ||
    imageCount > MAX_ARTWORK_FILES
  ) {
    return jsonResponse(400, { error: "Invalid request." });
  }

  const attachments: Attachment[] = [];
  let bytes = 0;
  for (const file of files) {
    if (typeof file === "string") return jsonResponse(400, { error: "Invalid request." });
    const content = Buffer.from(await file.arrayBuffer());
    const extension = imageExtension(content);
    bytes += content.length;
    if (!extension || bytes > MAX_ARTWORK_UPLOAD_BYTES) {
      return jsonResponse(400, { error: "Invalid image." });
    }
    attachments.push({
      filename: safeName(file.name, attachments.length + 1, extension),
      content: content.toString("base64"),
    });
  }

  try {
    const order = await getPaidOrder(orderId);
    if (!order?.customer || !order.orderNumber) {
      return jsonResponse(404, { error: "Order not found." });
    }
    if (!order.emailedAt) {
      await sendOrderEmail(
        apiKey,
        order as CompleteOrder,
        attachments,
        imageCount - attachments.length
      );
      await markOrderEmailed(orderId);
    }
    return jsonResponse(200, { sent: true });
  } catch (error) {
    console.error("send-order-email: failed for order", orderId, error);
    return jsonResponse(502, { error: "The order email could not be sent." });
  }
};

// Goes by the file's own first bytes, since its name and type can say anything.
function imageExtension(content: Buffer): "png" | "jpg" | null {
  if (content.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") return "png";
  if (content.subarray(0, 3).toString("hex") === "ffd8ff") return "jpg";
  return null;
}

const safeName = (name: string, position: number, extension: string) => {
  const base = name
    .replace(/\.[^.]*$/, "")
    .replace(/[^\w .-]+/g, "_")
    .slice(0, 80);
  return `${position}-${base || "image"}.${extension}`;
};
