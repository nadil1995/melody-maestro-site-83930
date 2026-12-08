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
  description = "If the zones were created here, set these name servers at each domain's registrar."
  value       = { for k, z in aws_route53_zone.site : k => z.name_servers }
}
