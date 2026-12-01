import { createHash } from "node:crypto";

/**
 * A change-of-email link carries the new address, and the stored token id covers it: the id is the hash of the token AND the address,
 * so a link whose address has been altered finds nothing, and the link works for that one address only.
 */
export const emailTokenId = (raw: string, email: string) => createHash("sha256").update(`${raw}:${email.trim().toLowerCase()}`).digest("hex");
export const packEmail = (email: string) => Buffer.from(email.trim().toLowerCase(), "utf8").toString("base64url");
export function unpackEmail(packed: string): string | null {
  if (typeof packed !== "string" || packed.length < 4 || packed.length > 400 || !/^[A-Za-z0-9_-]+$/.test(packed)) return null;
  const email = Buffer.from(packed, "base64url").toString("utf8");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200 ? email : null;
}
