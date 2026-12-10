// Admin password check and session tokens.
//
// ADMIN_PASSWORD_HASH has the form  scrypt$<salt hex>$<hash hex>
// Make one with:  node infra/api/hash-password.mjs
// Tokens are  <payload base64url>.<HMAC base64url>, signed with a key derived
// from the password hash, so changing the password signs everyone out.

import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT = { N: 16384, r: 8, p: 1 };
export const TOKEN_HOURS = 12;

export function hashPassword(password, salt = randomBytes(16)) {
  const hash = scryptSync(password, salt, 32, SCRYPT);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function checkPassword(password, stored) {
  const [kind, saltHex, hashHex] = String(stored || "").split("$");
  if (kind !== "scrypt" || !saltHex || !hashHex || typeof password !== "string") return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length, SCRYPT);
  return timingSafeEqual(actual, expected);
}

const tokenKey = (stored) => createHash("sha256").update(`lflauto-token:${stored}`).digest();
const b64 = (buf) => Buffer.from(buf).toString("base64url");

export function issueToken(stored, now = Date.now()) {
  const exp = now + TOKEN_HOURS * 3600 * 1000;
  const payload = b64(JSON.stringify({ sub: "admin", exp }));
  const sig = b64(createHmac("sha256", tokenKey(stored)).update(payload).digest());
  return { token: `${payload}.${sig}`, expiresAt: exp };
}

export function verifyToken(token, stored, now = Date.now()) {
  if (!stored || typeof token !== "string") return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = createHmac("sha256", tokenKey(stored)).update(payload).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof exp === "number" && exp > now;
  } catch {
    return false;
  }
}
