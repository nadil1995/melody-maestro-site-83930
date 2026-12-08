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

You need the AWS CLI logged in to the account, and Terraform 1.6 or newer.

1. **Configure:** `cd infra/terraform && cp terraform.tfvars.example terraform.tfvars`. Set `budget_email`,
   a unique `bucket_name`, and which Route 53 zones already exist (`sites[*].create_zone`).
2. **Create the new zone (lflauto.com) first:**
   `terraform init && terraform apply -target=aws_route53_zone.site`.
   Then set the `name_servers` output at the lflauto.com registrar. ACM can't validate the
   certificate until that's done. If the domain has email (MX records), copy them into the new zone first.
3. **Create everything else:** `terraform apply`. DNS isn't changed yet, because `point_dns_to_cloudfront = false`.
4. **Pick the Free plan:** in the CloudFront console, open each distribution and choose the
   **Free** flat-rate pricing plan. Terraform ignores the WAF web ACL that the console attaches.
5. **Connect GitHub:** add the `github_variables` output as repository **variables** (Settings → Secrets and
   variables → Actions → Variables). Also add `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `EMAILJS_PUBLIC_KEY`,
   and optionally `GA_MEASUREMENT_ID_UK` and `GA_MEASUREMENT_ID_GLOBAL`. Then re-run the workflow on `main`.
6. **Test** on the `cloudfront_test_urls` output. Those hostnames skip the geo redirect, so you see each build as it is.
7. **Turn on budget filtering, about a day after step 3:** set `activate_cost_allocation_tag = true` and
   run `terraform apply`. Until then, the budget filter matches nothing, so the alert can't fire.
8. **Cut over:** set `point_dns_to_cloudfront = true` and run `terraform apply`. The apex and www records then
   point at CloudFront. To roll back, set it to `false` and restore the old A record.
9. **Clean up after a week:** once traffic looks right, stop and then terminate the old EC2 instance, release its IP,
   and delete the Docker Hub image. Check nothing else (such as `geoapp`) still runs there first.

## Everyday changes

- **Text, prices, contact details:** edit `src/config/regions.ts` (the GitHub web editor is fine). Pushing to `main` redeploys both sites.
- **Add a region:** add an entry to `REGIONS`, add it to `sites` in Terraform and to the workflow matrix, then add its
  hostname to `SITES` in the function. Each account can have 3 Free plans.
- **Roll back a deploy:** revert the commit on `main`. S3 also keeps old file versions for 30 days.
