// The struck-through "original" price is derived from the current price for
// display only. The badge is computed from the same number so they always agree.
export const ORIGINAL_PRICE_MULTIPLIER = 1.3;
export const DISCOUNT_PERCENT = Math.round((1 - 1 / ORIGINAL_PRICE_MULTIPLIER) * 100);
