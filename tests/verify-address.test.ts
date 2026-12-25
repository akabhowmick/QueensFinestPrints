import { afterEach, beforeEach, expect, it, vi } from "vitest";
import verifyAddress from "../netlify/functions/verify-address";

const address = { addressLine1: "350 5th Ave", city: "New York", state: "NY", zipCode: "10118" };
const match = (zip: string, state = "NY") => ({
  matchedAddress: `350 5TH AVE, NEW YORK, ${state}, ${zip}`,
  addressComponents: { city: "NEW YORK", state, zip },
});
const check = async (body: unknown = address) => {
  const response = await verifyAddress(
    new Request("http://test", { method: "POST", body: JSON.stringify(body) })
  );
  return { code: response.status, body: await response.json() };
};
const geocoderReturns = (addressMatches: unknown[]) =>
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ result: { addressMatches } })));

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("accepts an address found in the same ZIP code", async () => {
  geocoderReturns([match("10118")]);
  expect((await check({ ...address, zipCode: "10118-0110" })).body).toEqual({ status: "match" });
});

it("suggests the right ZIP code", async () => {
  geocoderReturns([match("10001")]);
  expect((await check()).body).toMatchObject({
    status: "suggestion",
    suggestion: { city: "New York", zipCode: "10001" },
  });
});

it("reports an address nobody can find", async () => {
  geocoderReturns([]);
  expect((await check()).body).toEqual({ status: "not_found" });
  geocoderReturns([match("90210", "CA")]);
  expect((await check()).body).toEqual({ status: "not_found" });
});

it("says so when the lookup is down, without logging the address", async () => {
  vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("offline")));
  expect((await check()).body).toEqual({ status: "unavailable" });
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("350");
});

it("rejects addresses outside the US", async () => {
  expect((await check({ ...address, state: "ON" })).code).toBe(400);
});
