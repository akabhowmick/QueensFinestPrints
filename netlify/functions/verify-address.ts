import type { AddressCheckResult } from "../../shared/address";
import { jsonResponse } from "./_shared/http";
import { AddressSchema } from "./_shared/schemas";

// Looks an address up in the US Census Bureau's free geocoder. It covers most
// residential streets but misses some new or unusual ones, so "not found" is a
// prompt to double-check, never a reason to refuse an order.
const GEOCODER_URL = "https://geocoding.geo.census.gov/geocoder/locations/address";

interface CensusMatch {
  matchedAddress: string;
  addressComponents: { city: string; state: string; zip: string };
}

const titleCase = (text: string) =>
  text.toLowerCase().replace(/(^|[\s-])[a-z]/g, (letter) => letter.toUpperCase());

export default async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed." }, { Allow: "POST" });
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse(400, { error: "Invalid request." });
  }
  const parsed = AddressSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonResponse(400, { error: "Invalid request." });
  }

  return jsonResponse(200, await checkAddress(parsed.data));
};

async function checkAddress(address: {
  addressLine1: string;
  city: string;
  state: string;
  zipCode: string;
}): Promise<AddressCheckResult> {
  const zip = address.zipCode.slice(0, 5);
  const query = new URLSearchParams({
    street: address.addressLine1,
    city: address.city,
    state: address.state,
    zip,
    benchmark: "Public_AR_Current",
    format: "json",
  });

  try {
    const response = await fetch(`${GEOCODER_URL}?${query}`, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const data = (await response.json()) as { result?: { addressMatches?: CensusMatch[] } };
    const matches = data.result?.addressMatches;
    if (!matches) throw new Error("unexpected response");

    const inState = matches.filter((match) => match.addressComponents.state === address.state);
    if (inState.length === 0) return { status: "not_found" };
    if (inState.some((match) => match.addressComponents.zip === zip)) return { status: "match" };
    const { matchedAddress, addressComponents } = inState[0];
    return {
      status: "suggestion",
      suggestion: {
        display: matchedAddress,
        city: titleCase(addressComponents.city),
        zipCode: addressComponents.zip,
      },
    };
  } catch (error) {
    // The message only: the request URL holds the customer's address.
    console.error("verify-address: lookup failed", error instanceof Error ? error.message : "");
    return { status: "unavailable" };
  }
}
