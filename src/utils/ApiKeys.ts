// Paypal information
export const paypalClientId = import.meta.env.VITE_PAYPAL_CLIENT_ID;

// Email form
// VITE_FORMSUBMIT_ID is the random-string alias FormSubmit emails back after activation; setting
// it keeps the plain address out of the bundle. Without it the forms go to the shop's inbox
// directly: a missing setting must never silently drop an order.
const SHOP_INBOX = "queensfinestprints@gmail.com";
const formSubmitId = import.meta.env.VITE_FORMSUBMIT_ID || SHOP_INBOX;
export const contactFormId = `https://formsubmit.co/${formSubmitId}`;
export const imageUploadFormId = `https://formsubmit.co/${formSubmitId}`;
export const orderReviewFormId = `https://formsubmit.co/${formSubmitId}`;
export const orderEmailEndpoint = `https://formsubmit.co/ajax/${formSubmitId}`;

// Website Links
export const uploadPageFor = (orderNumber: string) =>
  `https://queensfinestprints.com/upload-image?order=${encodeURIComponent(orderNumber)}`;
export const thankYouPage = "https://www.queensfinestprints.com/thanks";
