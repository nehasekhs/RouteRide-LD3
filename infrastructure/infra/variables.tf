variable "aws_region" {
  type        = string
  description = "Approved AWS region."
  default     = "ap-south-1"
}

variable "account_id" {
  type        = string
  description = "Expected 12-digit AWS account ID."

  validation {
    condition     = can(regex("^[0-9]{12}$", var.account_id))
    error_message = "account_id must contain exactly 12 digits."
  }
}

variable "bucket_prefix" {
  type        = string
  description = "Globally unique lowercase prefix used for RouteRide resources."

  validation {
    condition     = can(regex("^[a-z0-9-]{3,30}$", var.bucket_prefix))
    error_message = "bucket_prefix must be 3-30 lowercase letters, numbers, or hyphens."
  }
}

variable "team_name" {
  type        = string
  description = "Administrator-assigned team name."
  default     = "routeride"

  validation {
    condition     = can(regex("^[a-z0-9-]+$", var.team_name))
    error_message = "Team name must contain lowercase letters, numbers or hyphens."
  }
}

variable "github_repo" {
  type        = string
  description = "GitHub owner/repository identifier."
  default     = "nehasekhs/RouteRide-LD3"

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repo))
    error_message = "github_repo must be in owner/repository format."
  }
}

variable "github_owner_id" {
  type        = string
  description = "Immutable numeric GitHub owner ID used in the OIDC subject."
  default     = ""
}

variable "github_repository_id" {
  type        = string
  description = "Immutable numeric GitHub repository ID used in the OIDC subject."
  default     = ""
}

variable "github_branch" {
  type        = string
  description = "Only this branch can assume the GitHub Actions deployment role."
  default     = "main"

  validation {
    condition     = var.github_branch == "main"
    error_message = "The GitHub deployment role is intentionally restricted to the main branch."
  }
}

variable "existing_github_oidc_provider_arn" {
  type        = string
  description = "Existing account-level GitHub OIDC provider ARN to reuse."
  default     = ""
}

variable "instance_type" {
  type        = string
  description = "Approved small EC2 instance type."
  default     = "t3.micro"
}

variable "client_cidr" {
  type        = string
  description = "Approved CIDR allowed to access the website."

  validation {
    condition     = can(cidrnetmask(var.client_cidr))
    error_message = "client_cidr must be a valid CIDR, for example 203.0.113.10/32."
  }
}

variable "create_github_oidc" {
  type        = bool
  default     = false
  description = "Create the GitHub OIDC provider instead of using the existing provider."
}