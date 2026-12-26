const orderPlacement = [
  "HOW TO PLACE AN ORDER",
  "1. Select the product variation that you are purchasing.",
  "2. Add your logo or photos at checkout. Please make sure to follow any photo guidelines to ensure the best quality print.",
];

const orderProcessing = [
  "HOW YOUR ORDER IS PROCESSED",
  "1. Your images arrive with your order (see below for the guidelines).",
  "2. We'll review your photos and reach out to you if it's not sufficient for modeling. We may ask for a higher-quality photo or suggest an alternative image/angles that will work better.",
  "3. Once we've received a suitable image, we'll produce a rendering of how the finished product will come out for you to approve.",
  "4. Once the rendering is approved we will begin production of the final product to ship to you. Production usually takes 7-10 days from your approval. Each product page shows its own time.",
];

const photoGuidelines = [
  "1. Choose a high-resolution photo of all important angles.",
  "2. Ensure the subject is centered and in focus.",
  "3. Use JPG or PNG files. You can add up to 5 images at checkout, 9 MB in total.",
];

const howToUploadPhoto = [
  "1. The easiest way is to add it at checkout, before you pay.",
  "2. If you've already ordered, use the upload page at https://queensfinestprints.com/upload-image",
  "3. You can also use our Google form https://forms.gle/YVNVY2w3wCk7m8gD6",
  "4. Or reach out through our Contact Us page and we'll help you get your photo to us.",
];

const returnPolicy = [
  "RETURN POLICY",
  "Our custom products are personalized to your preferences, so unfortunately, we are unable to accept returns or offer refunds. However, if there is a production defect, please contact us and we'll be happy to provide a free replacement.",
];

export const fullDetailedDetails = [
  orderPlacement,
  orderProcessing,
  photoGuidelines,
  howToUploadPhoto,
  returnPolicy,
];

export const initialUserValues = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  country: "United States",
  zipCode: "",
};

export const reviewTexts = [
  {
    name: "Alexa",
    date: "Aug 25, 2022",
    review:
      " #1 Seller communicated very well throughout the entire process and made sure I gave the ok to everything before making it. Turned out just the way I imagined! There was a little bit of product build up at the end of the design, but other than that, I absolutely love it. Can't wait to give it to my boyfriend for his bday!",
    id: 1,
  },
  {
    name: "Eddie",
    date: "Sep 2, 2022",
    review:
      "#2 This is awesome to show off my cards on the page! The detail is amazing! Glad to have found such a great source!",
    id: 2,
  },
  {
    name: "Jaclyn",
    date: "Nov 13, 2023",
    review:
      "#3 Couldn't be happier! I was worried that my idea wouldn't fit, but they were able to work with me to get exactly what I wanted. Thank you for being patient and working hard to make this perfect",
    id: 3,
  },
  {
    name: "Tyler",
    date: "Dec 8, 2023",
    review:
      "#4 The communication and overall customer service experience was outstanding. Christian was incredibly accommodating in helping me with an issue and went above and beyond to get it resolved. Great product very happy. Thank you",
    id: 4,
  },
];
