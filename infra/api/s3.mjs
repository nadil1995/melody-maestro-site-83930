// Minimal S3 access for the API Lambda: SigV4 presigned URLs, built with
// node:crypto only, so the function has no dependencies to bundle.

import { createHash, createHmac } from "node:crypto";

const sha256Hex = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const hmac = (key, s) => createHmac("sha256", key).update(s, "utf8").digest();

// RFC 3986 encoding, as SigV4 requires.
const enc = (s) =>
  encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());

export const encodeKey = (key) => key.split("/").map(enc).join("/");

/**
 * Presigned S3 URL (query-string auth, unsigned payload).
 * creds: { accessKeyId, secretAccessKey, sessionToken? }
 */
export function presign({ method, bucket, region, key, expires = 300, creds, now = new Date(), host }) {
  const h = host ?? `${bucket}.s3.${region}.amazonaws.com`;
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const path = "/" + encodeKey(key);

  const params = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${creds.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": "host",
  };
  if (creds.sessionToken) params["X-Amz-Security-Token"] = creds.sessionToken;

  const query = Object.keys(params)
    .sort()
    .map((k) => `${enc(k)}=${enc(params[k])}`)
    .join("&");

  const canonical = [method, path, query, `host:${h}`, "", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonical)].join("\n");

  let k = hmac(`AWS4${creds.secretAccessKey}`, day);
  k = hmac(k, region);
  k = hmac(k, "s3");
  k = hmac(k, "aws4_request");
  const signature = createHmac("sha256", k).update(toSign, "utf8").digest("hex");

  return `https://${h}${path}?${query}&X-Amz-Signature=${signature}`;
}

export const lambdaCreds = () => ({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  sessionToken: process.env.AWS_SESSION_TOKEN,
});

/** Read a JSON array from S3; a missing object reads as []. */
export async function getJsonArray(bucket, region, key) {
  const url = presign({ method: "GET", bucket, region, key, creds: lambdaCreds() });
  const res = await fetch(url);
  if (res.status === 404 || res.status === 403) return [];
  if (!res.ok) throw new Error(`S3 GET ${key}: ${res.status}`);
  try {
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function putJson(bucket, region, key, data) {
  const url = presign({ method: "PUT", bucket, region, key, creds: lambdaCreds() });
  const res = await fetch(url, {
    method: "PUT",
    body: JSON.stringify(data),
    headers: { "Content-Type": "application/json", "Cache-Control": "no-cache" },
  });
  if (!res.ok) throw new Error(`S3 PUT ${key}: ${res.status}`);
}
