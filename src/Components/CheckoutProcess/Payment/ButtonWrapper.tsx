import { useEffect } from "react";
import { DISPATCH_ACTION, PayPalButtons, usePayPalScriptReducer } from "@paypal/react-paypal-js";
import Swal from "sweetalert2";
import { useUserContext } from "../../../providers/UserProvider";
import { MAX_CUSTOMIZATION_LENGTH } from "../../../../shared/address";
import type { Product } from "../../../Types/interfaces";
import type { CaptureSummary } from "../../../../shared/pricing";
const style = { layout: "vertical" };

const GENERIC_PAYMENT_ERROR =
  "We couldn't process your payment. Please try again, or contact us if the problem continues.";

const showPaymentError = (text: string = GENERIC_PAYMENT_ERROR) => {
  Swal.fire({ icon: "error", title: "Payment failed", text });
};

// Custom component to wrap the PayPalButtons and handle currency changes
const ButtonWrapper = ({
  cartItems,
  currency,
  showSpinner,
  designNote,
  onCaptureSuccess,
  onAddressRejected,
}: {
  cartItems: Product[];
  currency: string;
  showSpinner: boolean;
  designNote: string;
  onCaptureSuccess: (summary: CaptureSummary) => void;
  onAddressRejected: () => void;
}) => {
  const { user, order: orderNumber } = useUserContext();
  const [{ options, isPending }, dispatch] = usePayPalScriptReducer();

  useEffect(() => {
    dispatch({
      type: DISPATCH_ACTION.RESET_OPTIONS,
      value: {
        ...options,
        currency: currency,
      },
    });
    // dispatch is stable; options intentionally excluded — it's re-derived by this
    // same dispatch, so including it would re-trigger the effect in a loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currency, showSpinner]);

  return (
    <>
      {showSpinner && isPending && <div className="spinner" />}
      <PayPalButtons
        style={{ layout: "horizontal" }}
        disabled={false}
        forceReRender={[currency, style]}
        fundingSource={undefined}
        createOrder={async () => {
          const items = cartItems
            .filter((item): item is Product & { skuId: string } => typeof item.skuId === "string")
            .map((item) => ({
              id: item.skuId,
              quantity: item.quantity,
              customizations: (item.requiredCustomizations ?? []).map(({ name, value }) => ({
                name,
                value: value.slice(0, MAX_CUSTOMIZATION_LENGTH),
              })),
            }));
          // The shop ships within the US only, so the server sets the country.
          const customer = { ...user, country: undefined };

          let response: Response;
          try {
            response = await fetch("/.netlify/functions/create-paypal-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderNumber, customer, items, designNote }),
            });
          } catch {
            showPaymentError(
              "We couldn't reach the payment server. Please check your connection and try again."
            );
            throw new Error("create-order-network-error");
          }

          if (response.status === 422) {
            Swal.fire({
              icon: "error",
              title: "Check your address",
              text: "PayPal didn't accept this shipping address. Please check it and try again.",
            });
            onAddressRejected();
            throw new Error("address-rejected");
          }

          if (!response.ok) {
            showPaymentError();
            throw new Error("create-order-failed");
          }

          const data = (await response.json()) as { orderId: string };
          return data.orderId;
        }}
        onApprove={async (data, actions) => {
          let response: Response;
          try {
            response = await fetch("/.netlify/functions/capture-paypal-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: data.orderID }),
            });
          } catch {
            showPaymentError(
              "We couldn't reach the payment server. Please check your connection and try again."
            );
            return;
          }

          if (response.status === 402) {
            showPaymentError(
              "PayPal declined this payment. Please choose another card or payment method."
            );
            // Reopens PayPal so the customer can pick a different method.
            return actions.restart?.();
          }

          if (!response.ok) {
            showPaymentError();
            return;
          }

          const summary = (await response.json()) as CaptureSummary;
          onCaptureSuccess(summary);
        }}
        onCancel={() => {
          Swal.fire({
            icon: "info",
            title: "Payment cancelled",
            text: "Your payment was cancelled. No charge was made.",
          });
        }}
        onError={(error) => {
          // createOrder has already explained this one.
          if (String(error).includes("address-rejected")) return;
          showPaymentError();
        }}
      />
    </>
  );
};

export default ButtonWrapper;
