#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$script_dir"

: "${AWS_PROFILE:?Set AWS_PROFILE to the approved sandbox profile}"
: "${TF_STATE_BUCKET:?Set TF_STATE_BUCKET to the bootstrap state_bucket_name output}"

terraform init -reconfigure \
	-backend-config=backend.hcl \
	-backend-config="bucket=${TF_STATE_BUCKET}"
terraform validate
terraform plan -out=infra.tfplan

printf '\nPlan saved to %s/infra.tfplan\n' "$script_dir"
printf 'Review it, then apply manually with: terraform apply infra.tfplan\n'
