output "ec2_instance_id" {
  value = aws_instance.routeride.id
}

output "ec2_instance_profile_name" {
  value = data.aws_iam_instance_profile.existing_ec2.name
}

output "ec2_public_ip" {
  value = aws_instance.routeride.public_ip
}

output "ec2_public_dns" {
  value = aws_instance.routeride.public_dns
}

output "website_url" {
  value = "http://${aws_instance.routeride.public_dns}"
}

output "aws_region" {
  value = var.aws_region
}

output "account_id" {
  value = var.account_id
}

output "github_role_arn" {
  value       = data.aws_iam_role.existing_github.arn
  description = "Set this as the AWS_ROLE_ARN GitHub repository variable."
}

output "github_oidc_provider_arn" {
  value       = local.github_oidc_provider_arn
  description = "Account-level GitHub Actions OIDC provider trusted by the deployment role."
}

output "github_repository_subject" {
  value       = local.github_subject
  description = "GitHub OIDC subject for the deployment role."
}

output "github_repository_url" {
  value       = "https://github.com/${var.github_repo}"
  description = "GitHub repository configured as the deployment OIDC trust source."
}

output "vpc_id" {
  value = aws_vpc.routeride.id
}

output "subnet_id" {
  value = aws_subnet.public.id
}

output "security_group_id" {
  value = aws_security_group.routeride.id
}

output "state_bucket_name" {
  value = "routeride-tfstate-${var.bucket_prefix}"
}

output "releases_bucket_name" {
  value = aws_s3_bucket.releases.id
}

output "recovery_bucket_name" {
  value = aws_s3_bucket.recovery.id
}

output "evidence_bucket_name" {
  value = aws_s3_bucket.evidence.id
}