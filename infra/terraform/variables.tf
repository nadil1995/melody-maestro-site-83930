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
    domain = string # apex domain, e.g. lflauto.co.uk
    # Where the domain's DNS lives:
    #   "route53"     - an existing Route 53 hosted zone in this account
    #   "route53-new" - create a Route 53 hosted zone (then set its name servers at the registrar)
    #   "external"    - another DNS provider (e.g. Namecheap); Terraform prints the records to add there
    dns = string
  }))
  default = {
    uk     = { domain = "lflauto.co.uk", dns = "route53" }  # zone already in Route 53
    global = { domain = "lflauto.com", dns = "external" }   # Namecheap DNS, keeps Namecheap email working
  }
  validation {
    condition     = alltrue([for s in values(var.sites) : contains(["route53", "route53-new", "external"], s.dns)])
    error_message = "sites[*].dns must be \"route53\", \"route53-new\" or \"external\"."
  }
}

variable "point_dns_to_cloudfront" {
  description = "The cut-over switch for Route 53 domains. false = DNS is left alone (test on the cloudfront.net URLs). true = apex and www records point at CloudFront, replacing existing A/AAAA records. External DNS is changed by hand at the provider."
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

variable "content_bucket" {
  description = "Existing bucket the site reads its content from (articles, gallery, service pages, comments)."
  type        = string
  default     = "geoapp-build-artifacts"
}

variable "content_bucket_region" {
  description = "Region of content_bucket."
  type        = string
  default     = "eu-west-2"
}

variable "admin_password_hash" {
  description = "Admin login for /maduadmin. Make one with: node infra/api/hash-password.mjs. Empty turns login off."
  type        = string
  default     = ""
  sensitive   = true
}
