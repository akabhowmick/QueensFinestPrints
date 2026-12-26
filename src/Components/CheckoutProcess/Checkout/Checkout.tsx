import * as React from "react";
import "./Checkout.css";
import { ThemeProvider } from "@mui/material/styles";
import Container from "@mui/material/Container";
import Paper from "@mui/material/Paper";
import Stepper from "@mui/material/Stepper";
import Step from "@mui/material/Step";
import StepLabel from "@mui/material/StepLabel";
import Typography from "@mui/material/Typography";

import { Shipping } from "../Shipping/Shipping";
import { Payment } from "../Payment/Payment";
import Review from "../Review/Review";
import type { CaptureSummary } from "../../../../shared/pricing";
import { muiTheme } from "../../../theme/muiTheme";
import { useCartContext } from "../../../providers/CartProvider";
import { useUserContext } from "../../../providers/UserProvider";
import { NO_ARTWORK, type Artwork } from "../../../utils/artwork";
import { orderEmailEndpoint } from "../../../utils/ApiKeys";
import {
  buildOrderEmailFields,
  sendOrderEmail,
  type OrderEmailStatus,
  type PaidOrder,
} from "../../../utils/orderEmail";

const steps = ["Your details", "Payment", "Order confirmed"];

export default function Checkout() {
  const [activeStep, setActiveStep] = React.useState(0);
  // Totals come from the capture function's response, never from cart state.
  // Set once, when the payment is captured.
  const [paidOrder, setPaidOrder] = React.useState<PaidOrder | null>(null);
  const [emailStatus, setEmailStatus] = React.useState<OrderEmailStatus>("sending");
  const [artwork, setArtwork] = React.useState<Artwork>(NO_ARTWORK);
  const { cartItems, clearCart } = useCartContext();
  const { user, order } = useUserContext();

  // Emails the shop as soon as the payment is captured, so an order never
  // depends on the customer clicking through the last step.
  const handleCaptureSuccess = async (summary: CaptureSummary) => {
    const emailFields = buildOrderEmailFields({
      summary,
      items: cartItems,
      user,
      orderNumber: order,
      artwork,
    });
    setPaidOrder({ summary, items: cartItems, emailFields });
    setActiveStep(2);
    clearCart();
    setEmailStatus(
      await sendOrderEmail(orderEmailEndpoint, {
        orderId: summary.orderId,
        fields: emailFields,
        images: artwork.files,
      })
    );
  };

  // Closing the tab now could stop the order email or its images going out.
  const isSending = paidOrder !== null && emailStatus === "sending";
  React.useEffect(() => {
    if (!isSending) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isSending]);

  // Each step is shorter than the last, so without this "Next" would leave the
  // customer looking at the footer.
  const heading = React.useRef<HTMLHeadingElement>(null);
  const shownStep = React.useRef(activeStep);
  React.useEffect(() => {
    if (shownStep.current === activeStep) return;
    shownStep.current = activeStep;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [activeStep]);

  function getStepContent(step: number) {
    switch (step) {
      case 0:
        return (
          <Shipping handleNext={handleNext} artwork={artwork} onArtworkChange={setArtwork} />
        );
      case 1:
        return (
          <Payment
            onCaptureSuccess={handleCaptureSuccess}
            onEditAddress={() => setActiveStep(0)}
            artwork={artwork}
          />
        );
      case 2:
        return (
          <Review
            paidOrder={paidOrder}
            emailStatus={emailStatus}
            hasArtwork={artwork.files.length > 0}
          />
        );
      default:
        throw new Error("Unknown step");
    }
  }

  const handleNext = () => {
    setActiveStep(activeStep + 1);
  };

  return (
    <ThemeProvider theme={muiTheme}>
      <Container maxWidth="md" id="checkout-container">
        <Paper
          variant="outlined"
          className="checkout-panel"
          sx={{ my: { xs: 3, md: 6 }, p: { xs: 2.5, md: 5 } }}
        >
          <Typography
            component="h1"
            variant="h4"
            align="center"
            className="checkout-title"
            ref={heading}
            tabIndex={-1}
          >
            Checkout
          </Typography>
          <Stepper
            id="check-out-stepper"
            activeStep={activeStep}
            sx={{ pt: 3, pb: 5 }}
          >
            {steps.map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>

          {activeStep === steps.length ? (
            <React.Fragment>
              <Typography variant="h5" gutterBottom>
                Thank you for your order.
              </Typography>
              <Typography variant="subtitle1">
                We have emailed your order confirmation, and will send you an
                update when your order has shipped.
              </Typography>
            </React.Fragment>
          ) : (
            <React.Fragment>{getStepContent(activeStep)}</React.Fragment>
          )}
        </Paper>
      </Container>
    </ThemeProvider>
  );
}
