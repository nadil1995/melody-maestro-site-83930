import { test } from "node:test";
import assert from "node:assert/strict";
import { presign } from "./s3.mjs";
import { hashPassword, checkPassword, issueToken, verifyToken } from "./auth.mjs";
import { handler, isAllowedContentKey, cleanTestimonial } from "./index.mjs";

test("presign matches the AWS SigV4 documentation example", () => {
  // https://docs.aws.amazon.com/AmazonS3/latest/API/sigv4-query-string-auth.html
  const url = presign({
    method: "GET",
    bucket: "examplebucket",
    region: "us-east-1",
    host: "examplebucket.s3.amazonaws.com",
    key: "test.txt",
    expires: 86400,
    now: new Date("2013-05-24T00:00:00Z"),
    creds: { accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" },
  });
  assert.match(url, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
});

test("password hash round-trips and rejects wrong passwords", () => {
  const h = hashPassword("correct horse battery");
  assert.ok(checkPassword("correct horse battery", h));
  assert.ok(!checkPassword("wrong", h));
  assert.ok(!checkPassword("anything", ""));
});

test("tokens verify, expire, and die when the password changes", () => {
  const h = hashPassword("password-one-1");
  const { token } = issueToken(h, 1000);
  assert.ok(verifyToken(token, h, 2000));
  assert.ok(!verifyToken(token, h, 1000 + 13 * 3600 * 1000));
  assert.ok(!verifyToken(token, hashPassword("password-two-2"), 2000));
  assert.ok(!verifyToken(token.slice(0, -2) + "xx", h, 2000));
});

test("only site content keys can be uploaded", () => {
  assert.ok(isAllowedContentKey("data/articles/index.json"));
  assert.ok(isAllowedContentKey("Lashis images/photo 1.JPG"));
  assert.ok(isAllowedContentKey("gallery-config.json"));
  assert.ok(!isAllowedContentKey("analytics/live-feed.json"));
  assert.ok(!isAllowedContentKey("data/../secrets"));
  assert.ok(!isAllowedContentKey("data/"));
  assert.ok(!isAllowedContentKey("builds/app.zip"));
});

const ev = (method, rawPath, body, headers = {}) => ({
  requestContext: { http: { method } },
  rawPath,
  headers,
  body: body === undefined ? undefined : JSON.stringify(body),
});

test("login, then sign an upload", async () => {
  process.env.ADMIN_PASSWORD_HASH = hashPassword("a-long-password");
  process.env.CONTENT_BUCKET = "content-bucket";
  process.env.CONTENT_REGION = "eu-west-2";
  process.env.AWS_ACCESS_KEY_ID = "AKIDEXAMPLE";
  process.env.AWS_SECRET_ACCESS_KEY = "secret";

  assert.equal((await handler(ev("POST", "/api/sign", { key: "data/x.json" }))).statusCode, 401);

  const login = await handler(ev("POST", "/api/login", { password: "a-long-password" }));
  assert.equal(login.statusCode, 200);
  const { token } = JSON.parse(login.body);

  const signed = await handler(ev("POST", "/api/sign", { key: "data/x.json" }, { "x-admin-token": token }));
  assert.equal(signed.statusCode, 200);
  const { url, publicUrl } = JSON.parse(signed.body);
  assert.match(url, /^https:\/\/content-bucket\.s3\.eu-west-2\.amazonaws\.com\/content\/data\/x\.json\?X-Amz-Algorithm/);
  assert.equal(publicUrl, "/content/data/x.json");

  const img = JSON.parse((await handler(ev("POST", "/api/sign", { key: "Lashis images/a b.jpg" }, { "x-admin-token": token }))).body);
  assert.equal(img.publicUrl, "/content/Lashis%20images/a%20b.jpg");

  const bad = await handler(ev("POST", "/api/sign", { key: "analytics/history.json" }, { "x-admin-token": token }));
  assert.equal(bad.statusCode, 400);
});

test("wrong password is refused", async () => {
  process.env.ADMIN_PASSWORD_HASH = hashPassword("a-long-password");
  const r = await handler(ev("POST", "/api/login", { password: "nope" }));
  assert.equal(r.statusCode, 401);
});

test("comment honeypot and validation", async () => {
  assert.equal((await handler(ev("POST", "/api/comments", { slug: "a", username: "x", content: "y", website: "spam" }))).body, "[]");
  assert.equal((await handler(ev("POST", "/api/comments", { slug: "../x", username: "x", content: "y" }))).statusCode, 400);
});

test("testimonial validation", () => {
  const ok = cleanTestimonial({ name: " Amaya ", detail: "Bansuri student", rating: 5, review: "Wonderful, patient teacher." }, new Date("2026-12-13T00:00:00Z"));
  assert.equal(ok.item.name, "Amaya");
  assert.equal(ok.item.rating, "5");
  assert.equal(ok.item.date, "December 2026");
  assert.equal(ok.item.status, "published");
  assert.ok(cleanTestimonial({ name: "", rating: 5, review: "Wonderful teacher" }).error);
  assert.ok(cleanTestimonial({ name: "A", rating: 0, review: "Wonderful teacher" }).error);
  assert.ok(cleanTestimonial({ name: "A", rating: 5, review: "short" }).error);
  assert.ok(cleanTestimonial({ name: "A", rating: 5, review: "great, visit https://spam.example" }).error);
  assert.equal(cleanTestimonial({ name: "A", rating: 5, review: "x".repeat(5000) }).item.review.length, 1500);
});

test("testimonial honeypot and too-fast submissions are dropped quietly", async () => {
  const good = { name: "A", rating: 5, review: "Wonderful teacher" };
  const r1 = await handler(ev("POST", "/api/testimonials", { ...good, website: "x", elapsedMs: 9000 }));
  assert.equal(r1.statusCode, 200);
  const r2 = await handler(ev("POST", "/api/testimonials", { ...good, elapsedMs: 500 }));
  assert.equal(r2.statusCode, 200);
  const r3 = await handler(ev("POST", "/api/testimonials", { ...good, review: "hi", elapsedMs: 9000 }));
  assert.equal(r3.statusCode, 400);
});

test("unknown routes are rejected", async () => {
  assert.equal((await handler(ev("GET", "/api/nothing"))).statusCode, 400);
});
