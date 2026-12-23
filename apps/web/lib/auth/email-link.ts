/**
 * Links sent by email (account confirmation, password reset) carry a
 * one-time `token_hash`. Unlike the PKCE `code` that /auth/callback
 * exchanges, it needs nothing stored in the browser that asked for the
 * email, so the link also works when a mail app opens it elsewhere.
 */

/** Holds the link between /auth/confirm and the button the student presses. */
export const EMAIL_LINK_COOKIE = "email_link";

const EMAIL_LINK_TYPES = ["recovery", "email", "signup"] as const;

export type EmailLink = { type: (typeof EMAIL_LINK_TYPES)[number]; tokenHash: string };

export function parseEmailLink(type: string | null | undefined, tokenHash: string | null | undefined): EmailLink | null {
  const knownType = EMAIL_LINK_TYPES.find((t) => t === type);
  if (!knownType || !tokenHash || !/^[A-Za-z0-9_-]{10,200}$/.test(tokenHash)) return null;
  return { type: knownType, tokenHash };
}

export function serializeEmailLink(link: EmailLink): string {
  return `${link.type}:${link.tokenHash}`;
}

export function deserializeEmailLink(value: string | undefined): EmailLink | null {
  const [type, tokenHash] = value?.split(":") ?? [];
  return parseEmailLink(type, tokenHash);
}
