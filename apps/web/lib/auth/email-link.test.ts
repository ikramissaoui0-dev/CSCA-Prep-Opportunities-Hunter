import { describe, it, expect } from "vitest";
import { deserializeEmailLink, parseEmailLink, serializeEmailLink } from "./email-link";

const TOKEN = "pkce_0123456789abcdef0123456789abcdef";

describe("parseEmailLink", () => {
  it("accepts the link types the site sends", () => {
    for (const type of ["recovery", "email", "signup"]) {
      expect(parseEmailLink(type, TOKEN)).toEqual({ type, tokenHash: TOKEN });
    }
  });

  it("rejects an unknown type or a missing or malformed token", () => {
    expect(parseEmailLink("invite", TOKEN)).toBeNull();
    expect(parseEmailLink(null, TOKEN)).toBeNull();
    expect(parseEmailLink("recovery", null)).toBeNull();
    expect(parseEmailLink("recovery", "short")).toBeNull();
    expect(parseEmailLink("recovery", `${TOKEN}; Path=/`)).toBeNull();
  });
});

describe("serializeEmailLink", () => {
  it("round-trips through the cookie value", () => {
    const link = { type: "recovery" as const, tokenHash: TOKEN };
    expect(deserializeEmailLink(serializeEmailLink(link))).toEqual(link);
  });

  it("returns null for a missing or tampered cookie", () => {
    expect(deserializeEmailLink(undefined)).toBeNull();
    expect(deserializeEmailLink("garbage")).toBeNull();
  });
});
