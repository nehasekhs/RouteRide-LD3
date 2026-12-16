variable "aws_region" {
  type        = string
  description = "AWS region for RouteRide buckets."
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
  description = "Unique lowercase prefix used in the three S3 bucket names."

  validation {
    condition     = can(regex("^[a-z0-9-]{3,30}$", var.bucket_prefix))
    error_message = "bucket_prefix must be 3-30 lowercase letters, numbers, or hyphens."
  }
}