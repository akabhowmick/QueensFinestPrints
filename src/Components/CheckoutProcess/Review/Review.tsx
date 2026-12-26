import * as React from "react";
import Typography from "@mui/material/Typography";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import { Link } from "react-router-dom";
import { useUserContext } from "../../../providers/UserProvider";
import type { UploadPrefill } from "../../../utils/artwork";
import { orderReviewFormId, thankYouPage, uploadPageFor } from "../../../utils/ApiKeys";
import { centsToDollarString } from "../../../../shared/pricing";
import { formatAddress, type OrderEmailStatus, type PaidOrder } from "../../../utils/orderEmail";

const EMAIL_MESSAGES: Record<OrderEmailStatus, string> = {
  sending: "Sending your order to the shop. Please keep this page open…",
  sent: "The shop has your order. We'll send you a design to approve before we print.",
  "images-failed":
    "The shop has your order, but your images didn't go through. Please send them again below.",
  failed:
    "Your payment went through, but we couldn't send your order details automatically. Please use the button below to send them.",
};

export default function Review({
  paidOrder,
  emailStatus,
  hasArtwork,
}: {
  paidOrder: PaidOrder | null;
  emailStatus: OrderEmailStatus;
  hasArtwork: boolean;
}) {
  const { user, order } = useUserContext();
  if (!paidOrder) return null;

  // Every figure comes from the capture function's response. The cart items are
  // only used for images and descriptions.
  const { summary, items, emailFields } = paidOrder;
  // Only once the shop has the order. Before that, leaving the page would lose it.
  const delivered = emailStatus === "sent" || emailStatus === "images-failed";
  const uploadPrefill: UploadPrefill = {
    orderNumber: order,
    name: `${user.firstName} ${user.lastName}`,
    email: user.email,
    phone: user.phone,
  };

  return (
    <React.Fragment>
      <Typography variant="h6" gutterBottom>
        Order summary
      </Typography>
      {summary.status === "PENDING" && (
        <Typography gutterBottom>
          PayPal is still processing your payment. We'll start on your order once it clears, so
          please don't pay again.
        </Typography>
      )}
      <List disablePadding>
        {summary.items.map((line) => {
          const product = items.find((item) => item.skuId === line.id);
          return (
            <ListItem key={line.id} sx={{ py: 1, px: 0 }}>
              <img
                src={product?.images[0] ?? ""}
                alt={line.name}
                style={{
                  maxWidth: "60px",
                  margin: "0.5rem",
                  borderRadius: "10px",
                }}
              />
              <ListItemText primary={line.name} secondary={`Quantity: ${line.quantity}`} />
              <Typography variant="body2">${centsToDollarString(line.lineTotalCents)}</Typography>
            </ListItem>
          );
        })}

        <ListItem sx={{ py: 1, px: 0 }}>
          <ListItemText primary="Total (including shipping and taxes)" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            ${centsToDollarString(summary.totalCents)}
          </Typography>
        </ListItem>
      </List>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
            Shipping
          </Typography>
          <Typography gutterBottom>{`${user.firstName} ${user.lastName}`}</Typography>
          <Typography gutterBottom>{formatAddress(user)}</Typography>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Typography variant="h6" id="order-number">
            Order Number: #{order}
          </Typography>
          <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>
            Keep this number in case you need to contact us about your order.
          </Typography>
        </Grid>
      </Grid>

      <Typography role="status" sx={{ my: 2 }}>
        {EMAIL_MESSAGES[emailStatus]}
      </Typography>
      {emailStatus === "failed" ? (
        <form action={orderReviewFormId} method="POST">
          <input type="text" name="_honey" style={{ display: "none" }} />
          <input type="hidden" name="_next" value={hasArtwork ? uploadPageFor(order) : thankYouPage} />
          {emailFields.map(({ name, value }) => (
            <input type="hidden" key={name} name={name} value={value} />
          ))}
          <Button fullWidth type="submit" variant="contained" color="primary">
            Send order details
          </Button>
        </form>
      ) : (
        emailStatus !== "sending" && (
          <Button
            fullWidth
            variant={emailStatus === "images-failed" ? "contained" : "outlined"}
            component={Link}
            to="/upload-image"
            state={uploadPrefill}
          >
            {emailStatus === "images-failed"
              ? "Send my images again"
              : hasArtwork
                ? "Send more images"
                : "Send a logo or photo"}
          </Button>
        )
      )}

      {delivered && (
        <>
          <Typography variant="h6" component="h2" sx={{ mt: 3 }}>
            What happens next
          </Typography>
          <ol>
            <li>We send you a design to approve.</li>
            <li>
              Once you approve it, we print your piece and check it by hand in Queens. This usually
              takes 7 to 10 days.
            </li>
            <li>We ship it to you.</li>
          </ol>
          <Button fullWidth variant="text" color="primary" component={Link} to="/all">
            Back to shop
          </Button>
        </>
      )}
    </React.Fragment>
  );
}
