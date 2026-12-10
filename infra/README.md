# Hosting: S3 + CloudFront, two sites

| Site | Domain | Build | Audience |
| --- | --- | --- | --- |
| UK | www.lflauto.co.uk | `VITE_REGION=uk` → `s3://<bucket>/uk` | UK visitors |
| Global | www.lflauto.com | `VITE_REGION=global` → `s3://<bucket>/global` | Sri Lanka and everyone else |

```
Visitor ─► Route 53 ─► CloudFront (one distribution per domain)
                         │  CloudFront Function: apex→www, geo redirect, SPA routing
                         ▼
                       S3 bucket (private, versioned)  ◄── GitHub Actions (Docker build, sync, invalidate)
```

Target cost: about £0.80 a month on AWS (two Route 53 zones). CloudFront and S3 sit inside the
CloudFront flat-rate **Free** plan (1M requests and 100 GB a month per distribution). There's an AWS
Budgets alert at $4 (about £3). It counts only resources tagged `Project=lflauto`, because the same
account also hosts other sites. The existing lflauto.co.uk zone was made outside Terraform, so it isn't
tagged and its $0.50 a month isn't counted.

## What lives where

| Path | What it is |
| --- | --- |
| `src/config/regions.ts` | Everything that differs between the two sites: text, contact details, SEO |
| `build/region-html.ts` | Vite plugin: per-site `<head>` (title, canonical, hreflang, schema.org), `robots.txt`, `sitemap.xml` |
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
lflauto.co.uk uses its existing Route 53 zone. lflauto.com keeps its DNS at Namecheap (`dns = "external"`),
so Namecheap's email keeps working.

1. **Configure:** `cd infra/terraform && cp terraform.tfvars.example terraform.tfvars`, then set `budget_email`
   and a unique `bucket_name`.
2. **Plan:** run `terraform init && terraform validate && terraform plan`. This only shows the changes; nothing happens yet.
3. **Create the certificates:** `terraform apply -target=aws_acm_certificate.site`, then
   `terraform output external_dns_certificate_records`. In **Namecheap → lflauto.com → Advanced DNS**, add each one
   as a **CNAME**. For the host, use the name without the trailing `.lflauto.com.`. lflauto.co.uk validates by itself in Route 53.
4. **Create everything else:** `terraform apply`. It waits until the Namecheap records validate the certificate,
   which usually takes 5 to 30 minutes. DNS for the live sites isn't changed yet.
5. **Pick the Free plan:** in the CloudFront console, open each distribution and choose the
   **Free** flat-rate pricing plan. Terraform ignores the WAF web ACL that the console attaches.
6. **Connect GitHub:** add the `github_variables` output as repository **variables** (Settings → Secrets and
   variables → Actions → Variables). Also add `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`,
   and optionally `GA_MEASUREMENT_ID_UK` and `GA_MEASUREMENT_ID_GLOBAL`. Then re-run the workflow on `main`.
7. **Test** on the `cloudfront_test_urls` output. Those hostnames skip the geo redirect, so you see each build as it is.
8. **Turn on budget filtering, about a day after step 4:** set `activate_cost_allocation_tag = true` and
   run `terraform apply`. Until then, the budget filter matches nothing, so the alert can't fire.
9. **Cut over:**
   - **lflauto.co.uk (Route 53):** set `point_dns_to_cloudfront = true` and run `terraform apply`. To roll back, set it
     to `false` and restore the old A record.
   - **lflauto.com (Namecheap):** add the records from `terraform output external_dns_site_records`: an **ALIAS**
     record for `@` and a **CNAME** for `www`. Remove any old `@`/`www` A, CNAME or URL-redirect records first.
     Leave the MX, SPF and other email records as they are.
10. **Clean up after a week:** once traffic looks right, stop and then terminate the old EC2 instance, release its IP,
    and delete the Docker Hub image. Check nothing else (such as `geoapp`) still runs there first.

## Everyday changes

- **Text, prices, contact details:** edit `src/config/regions.ts` (the GitHub web editor is fine). Pushing to `main` redeploys both sites.
- **Add a region:** add an entry to `REGIONS`, add it to `sites` in Terraform and to the workflow matrix, then add its
  hostname to `SITES` in the function. Each account can have 3 Free plans.
- **Roll back a deploy:** revert the commit on `main`. S3 also keeps old file versions for 30 days.
