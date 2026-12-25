import { PayPalScriptProvider } from "@paypal/react-paypal-js";
import ButtonWrapper from "./ButtonWrapper.js";
import { useCartContext } from "../../../providers/CartProvider.js";
import { paypalClientId } from "../../../utils/ApiKeys.js";
import "../Checkout/Checkout.css";
import type { CaptureSummary } from "../../../../shared/pricing";

export const Payment = ({
  onCaptureSuccess,
}: {
  onCaptureSuccess: (summary: CaptureSummary) => void;
}) => {
  const { cartItems, finalTotal } = useCartContext();
  const currency = "USD";

  return (
    <div>
      <div className="payment-info">
        <h2 className="page-title">Payment</h2>
        <p className="payment-estimated-total">Estimated total: ${finalTotal.toFixed(2)}</p>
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
            />
          </PayPalScriptProvider>
        </div>
      </div>
    </div>
  );
};
