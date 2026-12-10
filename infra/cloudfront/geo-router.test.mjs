// Run with: npm run test:edge
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const code = readFileSync(new URL("./geo-router.js", import.meta.url), "utf8");
const ctx = {};
vm.createContext(ctx);
vm.runInContext(code, ctx);
const handler = ctx.handler;

const req = ({ host = "www.lflauto.co.uk", uri = "/", country, ua = "Mozilla/5.0", query = {}, cookies = {} } = {}) => ({
  request: {
    uri,
    querystring: query,
    cookies,
    headers: {
      host: { value: host },
      "user-agent": { value: ua },
      ...(country ? { "cloudfront-viewer-country": { value: country } } : {}),
    },
  },
});

const location = (r) => r.headers.location.value;

test("UK visitor on .co.uk is served the prerendered page file", () => {
  const r = handler(req({ uri: "/about", country: "GB" }));
  assert.equal(r.uri, "/about.html");
});

test("Nested routes and trailing slashes map to .html files", () => {
  assert.equal(handler(req({ uri: "/blog/my-post", country: "GB" })).uri, "/blog/my-post.html");
  assert.equal(handler(req({ uri: "/blog/", country: "GB" })).uri, "/blog.html");
});

test("Sri Lankan visitor on .co.uk goes to .com, keeping path and query", () => {
  const r = handler(req({ uri: "/gallery", country: "LK", query: { a: { value: "1" } } }));
  assert.equal(r.statusCode, 302);
  assert.equal(location(r), "https://www.lflauto.com/gallery?a=1");
});

test("UK visitor on .com goes to .co.uk", () => {
  const r = handler(req({ host: "www.lflauto.com", uri: "/contact", country: "GB" }));
  assert.equal(r.statusCode, 302);
  assert.equal(location(r), "https://www.lflauto.co.uk/contact");
});

test("US visitor on .com goes to .co.uk", () => {
  const r = handler(req({ host: "www.lflauto.com", country: "US" }));
  assert.equal(r.statusCode, 302);
  assert.equal(location(r), "https://www.lflauto.co.uk/");
});

test("US visitor on .co.uk is served", () => {
  const r = handler(req({ uri: "/", country: "US" }));
  assert.equal(r.uri, "/index.html");
});

test("Sri Lankan visitor on .com is served", () => {
  const r = handler(req({ host: "www.lflauto.com", uri: "/about", country: "LK" }));
  assert.equal(r.uri, "/about.html");
});

test("Crawlers are never geo-redirected", () => {
  const ua = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  const r = handler(req({ country: "LK", ua }));
  assert.equal(r.uri, "/index.html");
});

test("?lf_site=stay sets the cookie and strips the parameter", () => {
  const r = handler(req({ uri: "/", country: "LK", query: { lf_site: { value: "stay" }, b: { value: "2" } } }));
  assert.equal(r.statusCode, 302);
  assert.equal(location(r), "https://www.lflauto.co.uk/?b=2");
  assert.equal(r.cookies.lf_site.value, "stay");
});

test("A visitor with the stay cookie is not redirected", () => {
  const r = handler(req({ country: "LK", cookies: { lf_site: { value: "stay" } } }));
  assert.equal(r.uri, "/index.html");
});

test("No country header means no redirect", () => {
  const r = handler(req({}));
  assert.equal(r.uri, "/index.html");
});

test("Apex domain goes to www with a 301", () => {
  const r = handler(req({ host: "lflauto.com", uri: "/about", country: "LK" }));
  assert.equal(r.statusCode, 301);
  assert.equal(location(r), "https://www.lflauto.com/about");
});

test("Static files are passed through untouched", () => {
  const r = handler(req({ uri: "/assets/index-abc.js", country: "GB" }));
  assert.equal(r.uri, "/assets/index-abc.js");
});
