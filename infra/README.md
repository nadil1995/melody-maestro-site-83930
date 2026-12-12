# Hosting: S3 + CloudFront, two sites

| Site | Domain | Build | Audience |
| --- | --- | --- | --- |
| UK | www.lflauto.co.uk | `VITE_REGION=uk` → `s3://<bucket>/uk` | UK visitors |
| Global | www.lflauto.com | `VITE_REGION=global` → `s3://<bucket>/global` | Sri Lanka and everyone else |

```
Visitor ─► DNS (Namecheap / Cloudflare) ─► CloudFront (one distribution per domain)
                         │  CloudFront Function: apex→www, geo redirect, /about → /about.html
                         ▼
                       S3 bucket (private, versioned)  ◄── GitHub Actions (Docker build, sync, invalidate)
```

Target cost: close to £0 a month. Both distributions stay on CloudFront pay-as-you-go, which is free
up to 1 TB, 10M requests and 2M function runs a month. (The flat-rate Free plan doesn't fit: it needs a
function per distribution, no custom origin request policy, and a WAF ACL.) S3 storage is a few pence.
There's an AWS Budgets alert at $4 (about £3). It counts only resources tagged `Project=lflauto`,
because the same account also hosts other sites. The unused Route 53 zone for lflauto.co.uk costs
$0.50 a month and can be deleted.

## What lives where

| Path | What it is |
| --- | --- |
| `src/config/regions.ts` | Everything that differs between the two sites: text, contact details, SEO |
| `build/region-html.ts` | Vite plugin: turns the UK `<head>` in `index.html` into each site's head (URLs, title, hreflang) |
| `scripts/prerender.mjs` | After the build: one `.html` file per page with its own title and canonical; points `sitemap.xml`, `robots.txt`, `llms.txt` at the site |
| `src/lib/contentApi.ts` | Where content is read from, and every write (all through `/api`) |
| `infra/api/` | The API Lambda: admin login, upload signing, comments, private analytics |
| `infra/cloudfront/geo-router.js` | The CloudFront Function. Settings (UK country list, on/off switch) are at the top |
| `infra/cloudfront/geo-router.test.mjs` | Tests for the function: `npm run test:edge` |
| `infra/terraform/` | All AWS resources |
| `.github/workflows/deploy.yml` | Lint, test, build both sites with Docker, deploy on `main` |
| `Dockerfile` | Build image (and an nginx image for running locally) |

## Geo redirect rules

- UK visitors (GB, IM, JE, GG) who open lflauto.com get a 302 to the same page on lflauto.co.uk.
- Everyone else who opens lflauto.co.uk gets a 302 to lflauto.com.
- Crawlers (Googlebot, Bingbot, link-preview bots) are never redirected, so both domains stay indexed.
- The footer link "Go to the UK site / International site" adds `?lf_site=stay`. The function then sets a
  90-day cookie, and that visitor is no longer redirected on that domain.
- To turn redirects off, set `GEO_REDIRECTS_ENABLED = false` in `geo-router.js` and run `terraform apply`.

## First-time setup

You need the AWS CLI logged in to the account (profile `lflauto`), and Terraform 1.6 or newer.
Both domains keep their DNS where it is (`dns = "external"` for both): lflauto.co.uk at Namecheap
BasicDNS, lflauto.com at Cloudflare. Email records stay untouched. In Cloudflare, every record that
points at CloudFront must be **DNS only** (grey cloud).

1. **Configure:** `cd infra/terraform && cp terraform.tfvars.example terraform.tfvars`, then set `budget_email`
   and a unique `bucket_name`.
2. **Plan:** run `terraform init && terraform validate && terraform plan`. This only shows the changes; nothing happens yet.
3. **Create the certificates:** `terraform apply -target=aws_acm_certificate.site`, then
   `terraform output external_dns_certificate_records`. Add each one as a **CNAME** at the domain's DNS host
   (Namecheap for .co.uk, Cloudflare for .com, DNS only). Use the host name without the trailing domain.
4. **Create everything else:** `terraform apply`. It waits until the records validate the certificates,
   which usually takes 5 to 30 minutes. DNS for the live sites isn't changed yet.
5. **Keep pay-as-you-go:** don't switch the distributions to a flat-rate plan (see the cost note above).
6. **Connect GitHub:** add the `github_variables` output as repository **variables** (Settings → Secrets and
   variables → Actions → Variables). Also add `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID` and `EMAILJS_PUBLIC_KEY`.
   Then re-run the workflow on `main`. Never add AWS keys to the build: anything with a `VITE_` prefix ends up
   in the public JavaScript.
7. **Test** on the `cloudfront_test_urls` output. Those hostnames skip the geo redirect, so you see each build as it is.
8. **Turn on budget filtering, about a day after step 4:** set `activate_cost_allocation_tag = true` and
   run `terraform apply`. Until then, the budget filter matches nothing, so the alert can't fire.
9. **Cut over:**
   Add the records from `terraform output external_dns_site_records` at each DNS host: `@` (ALIAS at
   Namecheap, CNAME at Cloudflare, which flattens it) and a CNAME for `www`. Remove any old `@`/`www` A,
   CNAME or URL-redirect records first. Leave MX, SPF, DKIM and other email records as they are. To roll
   back, put the old A record back.
10. **Clean up after a week:** once traffic looks right, stop and then terminate the old EC2 instance, release its IP,
    and delete the Docker Hub image and the Jenkins job. Check nothing else (such as `geoapp`) still runs there first.

## Admin, comments and analytics (the API)

`infra/api/` is one small Lambda that CloudFront serves at `/api/*` on both sites. Only CloudFront can
call it (origin access control), and the browser never holds AWS keys.

| Route | Who | What |
| --- | --- | --- |
| `POST /api/login` | admin | Checks the password against `admin_password_hash`, returns a 12-hour session token |
| `POST /api/sign` | admin | Returns a 10-minute upload URL for one file under `data/`, `articles/`, `Lashis images/` or `gallery-config.json` in `content/` of the site bucket |
| `GET/PUT /api/private` | admin | Reads and writes analytics and contact-form logs, kept in `s3://<site bucket>/private/` |
| `POST /api/comments` | anyone | Adds a blog comment (length limits, hidden-field spam trap) |
| `POST /api/track`, `/api/form` | anyone | Logs a page view (without the IP address) or a contact-form submission |

**Set or change the admin password:** run `node infra/api/hash-password.mjs`, put the printed
`admin_password_hash = "..."` line in `terraform.tfvars`, and run `terraform apply`. Changing it signs
everyone out.

**Tests:** `npm run test:edge` (includes the API). The API isn't available on `npm run dev`; test admin
changes on the deployed site.

## Site content (`/content`)

Articles, gallery, service pages, news, comments and images live in `s3://<site bucket>/content/`.
Both sites serve them at `/content/...` (a separate CloudFront behaviour, cached 5 minutes; the site's
`?t=` requests always get the latest copy). The admin writes there through `/api/sign`, and the deploy
never touches it (`aws s3 sync --delete` only runs on `uk/` and `global/`).

**Back up:** `aws s3 sync s3://<site bucket>/content/ ./content-backup/ --profile lflauto`
(versioning also keeps old copies for 30 days).

**Restore:** `aws s3 sync ./content-backup/ s3://<site bucket>/content/ --profile lflauto --exclude "*.DS_Store"`,
then run the deploy workflow again so blog posts are prerendered.

## Everyday changes

- **Text, prices, contact details:** edit `src/config/regions.ts` (the GitHub web editor is fine). Pushing to `main` redeploys both sites.
- **Add a region:** add an entry to `REGIONS`, add it to `sites` in Terraform and to the workflow matrix, then add its
  hostname to `SITES` in the function.
- **New blog post:** published posts get their own prerendered page on the next deploy. Until then the post
  still works, through the app shell.
- **Roll back a deploy:** revert the commit on `main`. S3 also keeps old file versions for 30 days.
