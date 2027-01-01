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

export const etsyReviewsLink = "https://www.etsy.com/shop/QueensFinestPrints#reviews";

// Real reviews from the shop's Etsy and eBay pages, newest first. Copy them word
// for word. eBay hides buyer names and gives only a rough age, so no exact date.
export const reviewTexts = [
  {
    name: "David",
    date: "Jun 9, 2026",
    source: "Etsy",
    item: "6-card stand",
    review:
      "couldn't have imagined a better card stand, outstanding detail and color. extremely easy to work with seller. packaged and shipped safely",
    id: 1,
  },
  {
    name: "eBay buyer",
    date: "2026",
    source: "eBay",
    item: "Player card stand",
    review: "Love it Expertly packed Great price Ty",
    id: 2,
  },
  {
    name: "John",
    date: "Aug 27, 2025",
    source: "Etsy",
    item: "New York City skyline",
    review:
      "Love the New York sign. High quality and actually looks nicer than the picture. Very Happy, Definitely recommend seller. Thanks John",
    id: 3,
  },
  {
    name: "Jared",
    date: "Apr 11, 2025",
    source: "Etsy",
    item: "Custom logo card stand",
    review: "Amazing quality. Best to do it.",
    id: 4,
  },
  {
    name: "John",
    date: "Apr 3, 2025",
    source: "Etsy",
    item: "Custom logo card stand",
    review:
      "If you want a high end sports card stand, I would HIGHLY recommend buying from this store. The stand is fully customizable in size to hold a top loader, mag case, and any graded card. I honestly was surprised to not only get the exact design that I sent, but the quality far exceeded my expectations. Do yourself a favor and buy from this shop. You will not regret it! 10/10 recommend!!! Thank you for all of the very quick communication responses, as well. I plan on buy again in the future!",
    id: 5,
  },
  {
    name: "Marc",
    date: "Mar 29, 2025",
    source: "Etsy",
    item: "Custom logo card stand",
    review: "Looks great and solid sturdy material",
    id: 6,
  },
  {
    name: "Jed",
    date: "Mar 5, 2025",
    source: "Etsy",
    item: "3-tiered bleachers",
    review: "What an awesome product. Great price! It's awesome!",
    id: 7,
  },
  {
    name: "Julieta",
    date: "Jan 3, 2025",
    source: "Etsy",
    item: "Custom logo card stand",
    review:
      "I ordered two stands and received three! I’m assuming one of them was like a test one and instead of throwing out he sent it to us and I really appreciate it! It is a great size and came fast, customer service was great. He and I contacted back and forth and helped me with the logo, making sure it would print good. Would order again!",
    id: 8,
  },
  {
    name: "RDCC",
    date: "Dec 23, 2024",
    source: "Etsy",
    item: "3-card stand",
    review: "Very helpful and an outstanding job once again! Thank you for your work",
    id: 9,
  },
];
