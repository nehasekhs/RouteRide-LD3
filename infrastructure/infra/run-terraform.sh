#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$script_dir"

export AWS_PROFILE="${AWS_PROFILE:-terraform-participant10}"

terraform init -reconfigure -backend-config=backend.hcl
terraform validate
terraform plan -out=infra.tfplan

printf '\nPlan saved to %s/infra.tfplan\n' "$script_dir"
printf 'Review it, then apply manually with: terraform apply infra.tfplan\n'
