// LF Flauto API: one Lambda behind CloudFront at /api/* on both sites.
//
//   POST /api/login           {password}                 -> {token, expiresAt}
//   POST /api/sign            {key}               admin  -> {url, publicUrl}   (browser PUTs the file to url)
//   GET  /api/private?key=…                       admin  -> JSON array         (analytics, form submissions)
//   PUT  /api/private?key=…   JSON array          admin  -> {ok}
//   POST /api/comments        {slug, username, content, website}  -> updated comment list
//   POST /api/track           {event}                    -> {ok}   (visit analytics)
//   POST /api/form            {submission}               -> {ok}   (contact form log)
//   POST /api/testimonials    {name, detail, rating, review, website, elapsedMs}  -> {ok}
//                             (public share link; published straight to data/reviews.json)
//
// Public content (articles, gallery, service pages, comments) lives under the
// content/ prefix of the site bucket, which CloudFront serves at /content. Analytics and contact form
// submissions live in a private bucket and are only readable through this API.

import { checkPassword, issueToken, verifyToken } from "./auth.mjs";
import { getJsonArray, lambdaCreds, presign, putJson, encodeKey } from "./s3.mjs";

const env = (k, d = "") => process.env[k] ?? d;

export const CONTENT_PREFIXES = ["data/", "articles/", "Lashis images/", "gallery-config.json"];
export const PRIVATE_KEYS = [
  "analytics/live-feed.json",
  "analytics/history.json",
  "analytics/form-submissions.json",
];
const MAX_FEED = 500;
const MAX_FORMS = 1000;
const MAX_COMMENTS = 500;
const MAX_BODY = 512 * 1024;
const MAX_TESTIMONIALS = 500;
/** Public testimonial submissions allowed per visitor IP per hour (per warm Lambda). */
const TESTIMONIALS_PER_IP_HOUR = 3;
/** Public testimonial submissions allowed site-wide per 24 hours. */
const TESTIMONIALS_PER_DAY = 20;
const URL_RE = /(https?:\/\/|www\.|\.(com|net|org|ru|xyz|top|info)\b)/i;

const json = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json", "cache-control": "no-store" },
  body: JSON.stringify(body),
});

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function isAllowedContentKey(key) {
  if (typeof key !== "string" || key.length === 0 || key.length > 300) return false;
  if (key.includes("..") || key.startsWith("/") || /[\u0000-\u001f]/.test(key)) return false;
  return CONTENT_PREFIXES.some((p) => (p.endsWith("/") ? key.startsWith(p) && key.length > p.length : key === p));
}

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,150}$/;

function readBody(event) {
  if (!event.body) return null;
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  if (raw.length > MAX_BODY) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

// Not the Authorization header: CloudFront's origin access control replaces it
// with its own signature on the way to the function.
const isAdmin = (event) => verifyToken(event.headers?.["x-admin-token"] || "", env("ADMIN_PASSWORD_HASH"));

const content = () => ({
  bucket: env("CONTENT_BUCKET"),
  region: env("CONTENT_REGION"),
  prefix: env("CONTENT_PREFIX", "content/"),
  publicBase: env("CONTENT_PUBLIC_BASE", "/content").replace(/\/+$/, ""),
});
const priv = () => ({ bucket: env("PRIVATE_BUCKET"), region: env("PRIVATE_REGION"), prefix: env("PRIVATE_PREFIX", "private/") });

function cleanVisit(e) {
  return {
    sessionId: str(e.sessionId, 64),
    visitorId: str(e.visitorId, 64),
    ip: "",
    country: str(e.country, 64),
    city: str(e.city, 64),
    device: ["Mobile", "Tablet", "Desktop"].includes(e.device) ? e.device : "Desktop",
    browser: str(e.browser, 32),
    os: str(e.os, 32),
    source: ["Direct", "Search", "Social", "Referral"].includes(e.source) ? e.source : "Direct",
    referrer: str(e.referrer, 300),
    page: str(e.page, 300),
    timestamp: Date.now(),
    kind: e.kind === "ping" ? "ping" : "view",
  };
}

function cleanForm(f) {
  return {
    name: str(f.name, 200),
    email: str(f.email, 200),
    phone: str(f.phone, 50),
    message: str(f.message, 5000),
    country: str(f.country, 64),
    city: str(f.city, 64),
    device: str(f.device, 16),
    timestamp: Date.now(),
  };
}

const recentByIp = new Map();

/** Client IP: CloudFront puts the viewer first in X-Forwarded-For. */
const clientIp = (event) =>
  (event.headers?.["x-forwarded-for"] || "").split(",")[0].trim() || event.requestContext?.http?.sourceIp || "";

function overIpLimit(ip, now = Date.now()) {
  const hour = 3600 * 1000;
  const times = (recentByIp.get(ip) || []).filter((t) => now - t < hour);
  if (times.length >= TESTIMONIALS_PER_IP_HOUR) return true;
  times.push(now);
  recentByIp.set(ip, times);
  if (recentByIp.size > 5000) recentByIp.clear();
  return false;
}

/** Validate a public testimonial; returns {error} or {item}. */
export function cleanTestimonial(b, now = new Date()) {
  const name = str(b.name, 60);
  const detail = str(b.detail, 80);
  const review = str(b.review, 1500);
  const rating = Math.round(Number(b.rating));
  if (!name) return { error: "Please enter your name." };
  if (review.length < 10) return { error: "Please write a few words about your lessons." };
  if (!(rating >= 1 && rating <= 5)) return { error: "Please choose a star rating." };
  if (URL_RE.test(`${name} ${detail} ${review}`)) return { error: "Please remove any links from your testimonial." };
  return {
    item: {
      name,
      detail,
      rating: String(rating),
      review,
      date: now.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
      image: "",
      site: "both",
      status: "published",
      source: "share-link",
      createdAt: now.toISOString(),
    },
  };
}

async function appendPrivate(key, item, max) {
  const p = priv();
  const list = await getJsonArray(p.bucket, p.region, p.prefix + key);
  await putJson(p.bucket, p.region, p.prefix + key, [item, ...list].slice(0, max));
}

export async function handler(event) {
  const method = event.requestContext?.http?.method ?? "GET";
  const path = (event.rawPath || "/").replace(/\/+$/, "");
  const query = event.queryStringParameters || {};

  try {
    if (method === "POST" && path === "/api/login") {
      const body = readBody(event);
      const stored = env("ADMIN_PASSWORD_HASH");
      if (!stored) return json(503, { error: "Admin login is not set up yet." });
      if (!body || !checkPassword(body.password, stored)) {
        await new Promise((r) => setTimeout(r, 750));
        return json(401, { error: "Incorrect password" });
      }
      return json(200, issueToken(stored));
    }

    if (method === "POST" && path === "/api/sign") {
      if (!isAdmin(event)) return json(401, { error: "Please log in again." });
      const body = readBody(event);
      const key = body?.key;
      if (!isAllowedContentKey(key)) return json(400, { error: `Uploads aren't allowed to "${String(key).slice(0, 80)}".` });
      const c = content();
      const url = presign({ method: "PUT", bucket: c.bucket, region: c.region, key: c.prefix + key, expires: 600, creds: lambdaCreds() });
      const publicUrl = `${c.publicBase}/${encodeKey(key)}`;
      return json(200, { url, publicUrl });
    }

    if (path === "/api/private" && (method === "GET" || method === "PUT")) {
      if (!isAdmin(event)) return json(401, { error: "Please log in again." });
      const key = query.key;
      if (!PRIVATE_KEYS.includes(key)) return json(400, { error: "Unknown data file." });
      const p = priv();
      if (method === "GET") return json(200, await getJsonArray(p.bucket, p.region, p.prefix + key));
      const body = readBody(event);
      if (!Array.isArray(body)) return json(400, { error: "Expected a JSON array." });
      await putJson(p.bucket, p.region, p.prefix + key, body.slice(0, 10000));
      return json(200, { ok: true });
    }

    if (method === "POST" && path === "/api/comments") {
      const body = readBody(event);
      if (!body) return json(400, { error: "Invalid request." });
      if (str(body.website, 10)) return json(200, []); // honeypot: bots fill hidden fields
      const slug = str(body.slug, 160);
      const username = str(body.username, 30);
      const text = str(body.content, 1000);
      if (!SLUG_RE.test(slug) || !username || !text) return json(400, { error: "Name and comment are required." });
      const c = content();
      const key = `data/articles/comments/${slug}.json`;
      const list = await getJsonArray(c.bucket, c.region, c.prefix + key);
      const comment = {
        id: crypto.randomUUID(),
        articleSlug: slug,
        username,
        content: text,
        createdAt: new Date().toISOString(),
      };
      const updated = [...list, comment].slice(-MAX_COMMENTS);
      await putJson(c.bucket, c.region, c.prefix + key, updated);
      return json(200, updated);
    }

    if (method === "POST" && path === "/api/track") {
      const body = readBody(event);
      if (!body?.event || typeof body.event !== "object") return json(400, { error: "Invalid event." });
      await appendPrivate("analytics/live-feed.json", cleanVisit(body.event), MAX_FEED);
      return json(200, { ok: true });
    }

    if (method === "POST" && path === "/api/form") {
      const body = readBody(event);
      if (!body?.submission || typeof body.submission !== "object") return json(400, { error: "Invalid submission." });
      await appendPrivate("analytics/form-submissions.json", cleanForm(body.submission), MAX_FORMS);
      return json(200, { ok: true });
    }

    if (method === "POST" && path === "/api/testimonials") {
      const body = readBody(event);
      if (!body || typeof body !== "object") return json(400, { error: "Invalid request." });
      // Bots fill hidden fields and submit instantly; pretend it worked.
      if (str(body.website, 10) || num(body.elapsedMs) < 3000) return json(200, { ok: true });
      const { error, item } = cleanTestimonial(body);
      if (error) return json(400, { error });
      if (overIpLimit(clientIp(event))) return json(429, { error: "Thank you! We've already received your testimonial." });
      const c = content();
      const key = c.prefix + "data/reviews.json";
      const list = await getJsonArray(c.bucket, c.region, key);
      const dayAgo = Date.now() - 24 * 3600 * 1000;
      const today = list.filter((r) => r?.source === "share-link" && Date.parse(r.createdAt) > dayAgo).length;
      if (today >= TESTIMONIALS_PER_DAY) return json(429, { error: "We're receiving a lot of testimonials right now. Please try again tomorrow." });
      await putJson(c.bucket, c.region, key, [...list, item].slice(-MAX_TESTIMONIALS));
      return json(200, { ok: true });
    }

    // Not 404: CloudFront turns 403/404 into the site's index.html (SPA fallback).
    return json(400, { error: "Unknown API route" });
  } catch (err) {
    console.error(err);
    return json(500, { error: "Something went wrong. Please try again." });
  }
}
