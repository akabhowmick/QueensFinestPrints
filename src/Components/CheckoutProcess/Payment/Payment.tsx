import { PayPalScriptProvider } from "@paypal/react-paypal-js";
import ButtonWrapper from "./ButtonWrapper.js";
import { useCartContext } from "../../../providers/CartProvider.js";
import { useUserContext } from "../../../providers/UserProvider";
import { formatAddress } from "../../../utils/orderEmail";
import Button from "@mui/material/Button";
import { paypalClientId } from "../../../utils/ApiKeys.js";
import "../Checkout/Checkout.css";
import type { Artwork } from "../../../utils/artwork";
import type { CaptureSummary } from "../../../../shared/pricing";

export const Payment = ({
  onCaptureSuccess,
  onEditAddress,
  artwork,
}: {
  onCaptureSuccess: (summary: CaptureSummary) => void;
  onEditAddress: () => void;
  artwork: Artwork;
}) => {
  const { cartItems, finalTotal } = useCartContext();
  const { user } = useUserContext();
  const currency = "USD";

  return (
    <div>
      <div className="payment-info">
        <h2 className="page-title">Payment</h2>
        <p className="payment-estimated-total">Estimated total: ${finalTotal.toFixed(2)}</p>
        <p>
          Shipping to {formatAddress(user)}{" "}
          <Button size="small" onClick={onEditAddress}>
            Edit address
          </Button>
        </p>
        <p>
          {artwork.files.length > 0
            ? `Images added: ${artwork.files.map((file) => file.name).join(", ")}`
            : "No logo or photos added."}{" "}
          <Button size="small" onClick={onEditAddress}>
            {artwork.files.length > 0 ? "Change images" : "Add images"}
          </Button>
        </p>
        <div className="paypal-buttons">
          <h3>Complete the payment!</h3>
          <PayPalScriptProvider
            options={{
              clientId: paypalClientId,
              components: "buttons",
              currency: "USD",
            }}
          >
            <ButtonWrapper
              cartItems={cartItems}
              currency={currency}
              showSpinner={true}
              designNote={artwork.note}
              onCaptureSuccess={onCaptureSuccess}
              onAddressRejected={onEditAddress}
            />
          </PayPalScriptProvider>
        </div>
      </div>
    </div>
  );
};
