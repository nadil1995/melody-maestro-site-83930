output "github_variables" {
  description = "Set these as GitHub Actions repository variables (Settings > Secrets and variables > Actions > Variables)."
  value = {
    AWS_ROLE_ARN         = aws_iam_role.deploy.arn
    AWS_REGION           = var.aws_region
    S3_BUCKET            = aws_s3_bucket.site.bucket
    CLOUDFRONT_ID_UK     = try(aws_cloudfront_distribution.site["uk"].id, null)
    CLOUDFRONT_ID_GLOBAL = try(aws_cloudfront_distribution.site["global"].id, null)
  }
}

output "cloudfront_test_urls" {
  description = "Test each site here before changing DNS at the registrar."
  value       = { for k, d in aws_cloudfront_distribution.site : k => "https://${d.domain_name}" }
}

output "name_servers" {
  description = "Zones created here (dns = \"route53-new\"): set these name servers at the registrar."
  value       = { for k, z in aws_route53_zone.site : k => z.name_servers }
}

output "external_dns_certificate_records" {
  description = "dns = \"external\": add these CNAME records at the DNS provider so the certificate validates."
  value = {
    for k, _ in local.external_sites : k => [
      for dvo in aws_acm_certificate.site[k].domain_validation_options : {
        type  = dvo.resource_record_type
        host  = dvo.resource_record_name
        value = dvo.resource_record_value
      }
    ]
  }
}

output "external_dns_site_records" {
  description = "dns = \"external\": the cut-over records to add at the DNS provider (apex ALIAS and www CNAME)."
  value = {
    for k, s in local.external_sites : k => [
      { type = "ALIAS", host = "@", value = aws_cloudfront_distribution.site[k].domain_name },
      { type = "CNAME", host = "www", value = aws_cloudfront_distribution.site[k].domain_name },
    ]
  }
}
