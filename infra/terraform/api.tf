# ---------------------------------------------------------------- API ------
# One small Lambda (infra/api) behind CloudFront at /api/* on both sites.
# It checks the admin password, signs admin uploads to content/ in the site bucket,
# stores comments, and keeps analytics and contact form logs private.
# Free at this traffic: Lambda's free tier is 1M requests a month.

data "archive_file" "api" {
  type        = "zip"
  output_path = "${path.module}/.build/api.zip"
  source {
    content  = file("${path.module}/../api/index.mjs")
    filename = "index.mjs"
  }
  source {
    content  = file("${path.module}/../api/auth.mjs")
    filename = "auth.mjs"
  }
  source {
    content  = file("${path.module}/../api/s3.mjs")
    filename = "s3.mjs"
  }
}

data "aws_iam_policy_document" "api_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "api" {
  name               = "lflauto-api"
  assume_role_policy = data.aws_iam_policy_document.api_trust.json
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/lflauto-api"
  retention_in_days = 14
}

data "aws_iam_policy_document" "api" {
  statement {
    sid       = "Logs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.api.arn}:*"]
  }
  statement {
    sid     = "SiteContent"
    actions = ["s3:GetObject", "s3:PutObject"]
    # Keep in sync with CONTENT_PREFIXES in infra/api/index.mjs.
    resources = [
      "${aws_s3_bucket.site.arn}/content/data/*",
      "${aws_s3_bucket.site.arn}/content/articles/*",
      "${aws_s3_bucket.site.arn}/content/Lashis images/*",
      "${aws_s3_bucket.site.arn}/content/gallery-config.json",
    ]
  }
  statement {
    sid       = "PrivateData"
    actions   = ["s3:GetObject", "s3:PutObject"]
    resources = ["${aws_s3_bucket.site.arn}/private/*"]
  }
}

resource "aws_iam_role_policy" "api" {
  role   = aws_iam_role.api.id
  policy = data.aws_iam_policy_document.api.json
}

resource "aws_lambda_function" "api" {
  function_name    = "lflauto-api"
  role             = aws_iam_role.api.arn
  runtime          = "nodejs22.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.api.output_path
  source_code_hash = data.archive_file.api.output_base64sha256
  memory_size      = 256
  timeout          = 10

  environment {
    variables = {
      ADMIN_PASSWORD_HASH = var.admin_password_hash
      CONTENT_BUCKET      = aws_s3_bucket.site.id
      CONTENT_REGION      = var.aws_region
      CONTENT_PREFIX      = "content/"
      CONTENT_PUBLIC_BASE = "/content"
      PRIVATE_BUCKET      = aws_s3_bucket.site.id
      PRIVATE_REGION      = var.aws_region
      PRIVATE_PREFIX      = "private/"
    }
  }

  depends_on = [aws_cloudwatch_log_group.api, aws_iam_role_policy.api]
}

# Only CloudFront can call the function URL (signed with origin access control).
resource "aws_lambda_function_url" "api" {
  function_name      = aws_lambda_function.api.function_name
  authorization_type = "AWS_IAM"
}

resource "aws_cloudfront_origin_access_control" "api" {
  name                              = "lflauto-api"
  description                       = "CloudFront to the lflauto API Lambda"
  origin_access_control_origin_type = "lambda"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_lambda_permission" "api_url" {
  for_each      = var.sites
  statement_id  = "CloudFrontUrl-${each.key}"
  action        = "lambda:InvokeFunctionUrl"
  function_name = aws_lambda_function.api.function_name
  principal     = "cloudfront.amazonaws.com"
  source_arn    = aws_cloudfront_distribution.site[each.key].arn
}

resource "aws_lambda_permission" "api_invoke" {
  for_each      = var.sites
  statement_id  = "CloudFrontInvoke-${each.key}"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  principal     = "cloudfront.amazonaws.com"
  source_arn    = aws_cloudfront_distribution.site[each.key].arn
}

data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

data "aws_cloudfront_origin_request_policy" "all_viewer_except_host" {
  name = "Managed-AllViewerExceptHostHeader"
}

locals {
  api_origin_domain = trimsuffix(trimprefix(aws_lambda_function_url.api.function_url, "https://"), "/")
}
