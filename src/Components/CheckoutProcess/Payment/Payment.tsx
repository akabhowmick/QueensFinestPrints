import { PayPalScriptProvider } from "@paypal/react-paypal-js";
import ButtonWrapper from "./ButtonWrapper.js";
import { useCartContext } from "../../../providers/CartProvider.js";
import { useUserContext } from "../../../providers/UserProvider";
import { formatAddress } from "../../../utils/orderEmail";
import Button from "@mui/material/Button";
import { paypalClientId } from "../../../utils/ApiKeys.js";
import "../Checkout/Checkout.css";
import type { CaptureSummary } from "../../../../shared/pricing";

export const Payment = ({
  onCaptureSuccess,
  onEditAddress,
}: {
  onCaptureSuccess: (summary: CaptureSummary) => void;
  onEditAddress: () => void;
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
              onCaptureSuccess={onCaptureSuccess}
              onAddressRejected={onEditAddress}
            />
          </PayPalScriptProvider>
        </div>
      </div>
    </div>
  );
};
