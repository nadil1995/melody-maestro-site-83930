variable "aws_region" {
  description = "Region for the S3 bucket and budget."
  type        = string
  default     = "eu-west-2"
}

variable "bucket_name" {
  description = "Globally unique name for the private S3 bucket that holds both builds."
  type        = string
  default     = "lflauto-site"
}

variable "sites" {
  description = "One entry per site. The key is the build folder in S3 (matches VITE_REGION)."
  type = map(object({
    domain      = string # apex domain, e.g. lflauto.co.uk
    create_zone = bool   # false = the Route 53 hosted zone already exists in this account
  }))
  default = {
    # Assumes lflauto.co.uk's DNS is already in Route 53 (the current EC2 site) and lflauto.com is new.
    uk     = { domain = "lflauto.co.uk", create_zone = false }
    global = { domain = "lflauto.com", create_zone = true }
  }
}

variable "point_dns_to_cloudfront" {
  description = "The cut-over switch. false = DNS is left alone (test on the cloudfront.net URLs). true = apex and www records point at CloudFront, replacing existing A/AAAA records."
  type        = bool
  default     = false
}

variable "github_repository" {
  description = "owner/repo allowed to deploy through GitHub OIDC."
  type        = string
  default     = "nadil1995/melody-maestro-site-83930"
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub OIDC identity provider. Set false if the account already has one."
  type        = bool
  default     = true
}

variable "budget_limit_usd" {
  description = "Monthly budget. AWS Budgets works in USD; 4 USD is about 3 GBP."
  type        = string
  default     = "4"
}

variable "activate_cost_allocation_tag" {
  description = "Activate the Project tag for cost allocation so the budget counts only lflauto resources. Set true about a day after the first apply."
  type        = bool
  default     = false
}

variable "budget_email" {
  description = "Email address that receives the budget alerts."
  type        = string
}
