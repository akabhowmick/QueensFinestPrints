import { deleteOldUnpaidOrders } from "./_shared/orders";

// Runs on Netlify's schedule only; scheduled functions have no public URL.
export default async (): Promise<void> => {
  const deleted = await deleteOldUnpaidOrders();
  console.log(`delete-old-unpaid-orders: removed ${deleted}`);
};

export const config = { schedule: "@daily" };
