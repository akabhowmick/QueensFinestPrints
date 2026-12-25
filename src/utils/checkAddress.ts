import type { AddressCheckResult } from "../../shared/address";
import type { User } from "../Types/interfaces";

export async function checkAddress(user: User): Promise<AddressCheckResult> {
  const { addressLine1, city, state, zipCode } = user;
  try {
    const response = await fetch("/.netlify/functions/verify-address", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addressLine1, city, state, zipCode }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { status: "unavailable" };
    return (await response.json()) as AddressCheckResult;
  } catch {
    return { status: "unavailable" };
  }
}
