import * as React from "react";
import Typography from "@mui/material/Typography";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Grid from "@mui/material/Grid";
import Button from "@mui/material/Button";
import { Link } from "react-router-dom";
import { useUserContext } from "../../../providers/UserProvider";
import { orderReviewFormId, uploadImagePage } from "../../../utils/ApiKeys";
import { centsToDollarString } from "../../../../shared/pricing";
import type { OrderEmailStatus, PaidOrder } from "../../../utils/orderEmail";

const EMAIL_MESSAGES: Record<OrderEmailStatus, string> = {
  sending: "Sending your order to the shop…",
  sent: "The shop has your order. Next, send us your images and personalizations.",
  failed:
    "Your payment went through, but we couldn't send your order details automatically. Please use the button below to send them.",
};

export default function Review({
  paidOrder,
  emailStatus,
}: {
  paidOrder: PaidOrder | null;
  emailStatus: OrderEmailStatus;
}) {
  const { user, order } = useUserContext();
  if (!paidOrder) return null;

  // Every figure comes from the capture function's response. The cart items are
  // only used for images and descriptions.
  const { summary, items, emailFields } = paidOrder;
  const address = [user.addressLine1, user.city, user.state, user.country, user.zipCode].join(", ");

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
          <Typography gutterBottom>{address}</Typography>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Typography variant="h6" id="order-number">
            Order Number: #{order}
          </Typography>
          <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>
            Please save this number for future reference and for us to use when sending us your
            customizations!!!
          </Typography>
        </Grid>
      </Grid>

      <Typography role="status" sx={{ my: 2 }}>
        {EMAIL_MESSAGES[emailStatus]}
      </Typography>
      {emailStatus === "failed" ? (
        <form action={orderReviewFormId} method="POST">
          <input type="text" name="_honey" style={{ display: "none" }} />
          <input type="hidden" name="_next" value={uploadImagePage} />
          {emailFields.map(({ name, value }) => (
            <input type="hidden" key={name} name={name} value={value} />
          ))}
          <Button fullWidth type="submit" variant="contained" color="primary">
            Send order details
          </Button>
        </form>
      ) : (
        <Button
          fullWidth
          variant="contained"
          color="primary"
          component={Link}
          to="/upload-image"
          disabled={emailStatus === "sending"}
        >
          Upload Images and Personalizations!
        </Button>
      )}
    </React.Fragment>
  );
}
