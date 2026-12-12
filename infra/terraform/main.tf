locals {
  route53_sites  = { for k, s in var.sites : k => s if s.dns != "external" }
  external_sites = { for k, s in var.sites : k => s if s.dns == "external" }

  # Every Route 53 hostname, mapped to its site key: apex and www.
  hostnames = merge([
    for key, site in local.route53_sites : {
      (site.domain)          = key
      ("www.${site.domain}") = key
    }
  ]...)
}

# ---------------------------------------------------------------- S3 -------

resource "aws_s3_bucket" "site" {
  bucket = var.bucket_name
}

resource "aws_s3_bucket_public_access_block" "site" {
  bucket                  = aws_s3_bucket.site.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_ownership_controls" "site" {
  bucket = aws_s3_bucket.site.id
  rule {
    object_ownership = "BucketOwnerEnforced"
  }
}

# Versioning gives a rollback path; old versions expire after 30 days to keep storage tiny.
resource "aws_s3_bucket_versioning" "site" {
  bucket = aws_s3_bucket.site.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "site" {
  bucket = aws_s3_bucket.site.id
  rule {
    id     = "expire-old-versions"
    status = "Enabled"
    filter {}
    noncurrent_version_expiration {
      noncurrent_days = 30
    }
  }
  depends_on = [aws_s3_bucket_versioning.site]
}

data "aws_iam_policy_document" "bucket" {
  statement {
    sid     = "CloudFrontRead"
    actions = ["s3:GetObject"]
    # The site builds and content/ (articles, gallery, images). private/
    # (analytics, form submissions) stays private.
    resources = concat(
      [for k in keys(var.sites) : "${aws_s3_bucket.site.arn}/${k}/*"],
      ["${aws_s3_bucket.site.arn}/content/*"],
    )
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [for d in aws_cloudfront_distribution.site : d.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "site" {
  bucket     = aws_s3_bucket.site.id
  policy     = data.aws_iam_policy_document.bucket.json
  depends_on = [aws_s3_bucket_public_access_block.site]
}

# Admin uploads go straight from the browser to S3 with a short-lived signed
# URL from the API, so the bucket must accept PUTs from the site domains.
resource "aws_s3_bucket_cors_configuration" "site" {
  bucket = aws_s3_bucket.site.id
  cors_rule {
    allowed_methods = ["PUT"]
    allowed_headers = ["*"]
    allowed_origins = flatten([
      for s in var.sites : ["https://${s.domain}", "https://www.${s.domain}"]
    ])
    max_age_seconds = 3600
  }
}

# ------------------------------------------------------------ Route 53 -----

resource "aws_route53_zone" "site" {
  for_each = { for k, s in var.sites : k => s if s.dns == "route53-new" }
  name     = each.value.domain
}

data "aws_route53_zone" "site" {
  for_each     = { for k, s in var.sites : k => s if s.dns == "route53" }
  name         = each.value.domain
  private_zone = false
}

locals {
  zone_id = {
    for key, s in local.route53_sites :
    key => s.dns == "route53-new" ? aws_route53_zone.site[key].zone_id : data.aws_route53_zone.site[key].zone_id
  }
}

# ---------------------------------------------------------------- ACM ------

resource "aws_acm_certificate" "site" {
  for_each                  = var.sites
  provider                  = aws.us_east_1
  domain_name               = each.value.domain
  subject_alternative_names = ["www.${each.value.domain}"]
  validation_method         = "DNS"
  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "cert_validation" {
  for_each = {
    for item in flatten([
      for key, cert in aws_acm_certificate.site : [
        for dvo in cert.domain_validation_options : {
          id     = "${key}-${dvo.domain_name}"
          site   = key
          name   = dvo.resource_record_name
          type   = dvo.resource_record_type
          record = dvo.resource_record_value
        }
      ]
    ]) : item.id => item if contains(keys(local.route53_sites), item.site)
  }
  zone_id         = local.zone_id[each.value.site]
  name            = each.value.name
  type            = each.value.type
  records         = [each.value.record]
  ttl             = 300
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "site" {
  for_each        = var.sites
  provider        = aws.us_east_1
  certificate_arn = aws_acm_certificate.site[each.key].arn
  # External DNS: no FQDNs to hand over; this waits until the records added at the provider validate.
  validation_record_fqdns = each.value.dns == "external" ? null : [
    for id, r in aws_route53_record.cert_validation : r.fqdn if startswith(id, "${each.key}-")
  ]
  timeouts {
    create = "2h"
  }
}

# ---------------------------------------------------------- CloudFront -----

resource "aws_cloudfront_origin_access_control" "site" {
  name                              = "lflauto-s3"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# One function for both sites; it reads the Host header to know which site it's on.
resource "aws_cloudfront_function" "geo_router" {
  name    = "lflauto-geo-router"
  runtime = "cloudfront-js-2.0"
  comment = "Geo redirect between lflauto.co.uk and lflauto.com, apex to www, SPA routing"
  publish = true
  code    = file("${path.module}/../cloudfront/geo-router.js")
}

# Makes the CloudFront-Viewer-Country header available to the function.
resource "aws_cloudfront_origin_request_policy" "viewer_country" {
  name = "lflauto-viewer-country"
  cookies_config {
    cookie_behavior = "none"
  }
  headers_config {
    header_behavior = "whitelist"
    headers {
      items = ["CloudFront-Viewer-Country"]
    }
  }
  query_strings_config {
    query_string_behavior = "none"
  }
}

data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

# Site content at /content/*. Cached for 5 minutes so admin edits show up
# quickly; the query string is part of the cache key, so the site's ?t=…
# requests always get the latest copy.
resource "aws_cloudfront_cache_policy" "content" {
  name        = "lflauto-content"
  min_ttl     = 0
  default_ttl = 300
  max_ttl     = 86400
  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true
    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "all"
    }
  }
}

resource "aws_cloudfront_distribution" "site" {
  for_each            = var.sites
  enabled             = true
  is_ipv6_enabled     = true
  comment             = "lflauto ${each.key} (${each.value.domain})"
  aliases             = [each.value.domain, "www.${each.value.domain}"]
  default_root_object = "index.html"
  http_version        = "http2and3"
  price_class         = "PriceClass_All"

  origin {
    origin_id                = "s3"
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_path              = "/${each.key}"
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  origin {
    origin_id                = "api"
    domain_name              = local.api_origin_domain
    origin_access_control_id = aws_cloudfront_origin_access_control.api.id
    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }
  }

  # Same bucket, no origin path: /content/x is the S3 object content/x.
  origin {
    origin_id                = "content"
    domain_name              = aws_s3_bucket.site.bucket_regional_domain_name
    origin_access_control_id = aws_cloudfront_origin_access_control.site.id
  }

  ordered_cache_behavior {
    path_pattern           = "/content/*"
    target_origin_id       = "content"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = aws_cloudfront_cache_policy.content.id
  }

  ordered_cache_behavior {
    path_pattern             = "/api/*"
    target_origin_id         = "api"
    viewer_protocol_policy   = "https-only"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_viewer_except_host.id
  }

  default_cache_behavior {
    target_origin_id         = "s3"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.caching_optimized.id
    origin_request_policy_id = aws_cloudfront_origin_request_policy.viewer_country.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.geo_router.arn
    }
  }

  # Routes without a prerendered .html file (and any missing object, which a
  # private S3 bucket reports as 403) get the app shell; React shows the page
  # or its own not-found screen.
  dynamic "custom_error_response" {
    for_each = [403, 404]
    content {
      error_code            = custom_error_response.value
      response_code         = 200
      response_page_path    = "/index.html"
      error_caching_min_ttl = 60
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site[each.key].certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

  lifecycle {
    # Choosing the flat-rate Free plan in the console attaches a WAF web ACL.
    ignore_changes = [web_acl_id]
  }
}

resource "aws_route53_record" "alias" {
  for_each = var.point_dns_to_cloudfront ? {
    for pair in setproduct(keys(local.hostnames), ["A", "AAAA"]) : "${pair[0]}-${pair[1]}" => {
      host = pair[0]
      type = pair[1]
    }
  } : {}
  allow_overwrite = true # replaces the old EC2 records at cut-over
  zone_id         = local.zone_id[local.hostnames[each.value.host]]
  name            = each.value.host
  type            = each.value.type
  alias {
    name                   = aws_cloudfront_distribution.site[local.hostnames[each.value.host]].domain_name
    zone_id                = aws_cloudfront_distribution.site[local.hostnames[each.value.host]].hosted_zone_id
    evaluate_target_health = false
  }
}

# ----------------------------------------------- GitHub Actions deploy role --

resource "aws_iam_openid_connect_provider" "github" {
  count           = var.create_github_oidc_provider ? 1 : 0
  url             = "https://token.actions.githubusercontent.com"
  client_id_list  = ["sts.amazonaws.com"]
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1"]
}

data "aws_caller_identity" "current" {}

locals {
  github_oidc_arn = var.create_github_oidc_provider ? aws_iam_openid_connect_provider.github[0].arn : "arn:aws:iam::${data.aws_caller_identity.current.account_id}:oidc-provider/token.actions.githubusercontent.com"
}

data "aws_iam_policy_document" "deploy_trust" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [local.github_oidc_arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    # Only the main branch of this repository can deploy.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.github_repository}:ref:refs/heads/main"]
    }
  }
}

resource "aws_iam_role" "deploy" {
  name               = "lflauto-github-deploy"
  assume_role_policy = data.aws_iam_policy_document.deploy_trust.json
}

data "aws_iam_policy_document" "deploy" {
  statement {
    actions   = ["s3:ListBucket"]
    resources = [aws_s3_bucket.site.arn]
  }
  statement {
    actions   = ["s3:PutObject", "s3:DeleteObject", "s3:GetObject"]
    resources = ["${aws_s3_bucket.site.arn}/*"]
  }
  statement {
    actions   = ["cloudfront:CreateInvalidation"]
    resources = [for d in aws_cloudfront_distribution.site : d.arn]
  }
}

resource "aws_iam_role_policy" "deploy" {
  name   = "deploy-site"
  role   = aws_iam_role.deploy.id
  policy = data.aws_iam_policy_document.deploy.json
}

# --------------------------------------------------------------- Budget ----

# Budgets can only filter by a tag once it is an active cost allocation tag.
# AWS only offers a tag for activation after it has appeared on a bill, which can
# take up to 24 hours after the first apply. Then set activate_cost_allocation_tag = true.
resource "aws_ce_cost_allocation_tag" "project" {
  count   = var.activate_cost_allocation_tag ? 1 : 0
  tag_key = "Project"
  status  = "Active"
}

resource "aws_budgets_budget" "monthly" {
  name         = "lflauto-monthly"
  budget_type  = "COST"
  limit_amount = var.budget_limit_usd
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  # Count only resources tagged Project=lflauto (set by default_tags), so other
  # sites in the same AWS account don't trigger this alert.
  cost_filter {
    name   = "TagKeyValue"
    values = ["user:Project$lflauto"]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = [var.budget_email]
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = [var.budget_email]
  }
}
