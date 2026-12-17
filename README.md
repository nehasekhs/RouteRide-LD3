# RouteRide

RouteRide is a browser-only bus reservation case study. It uses fictional routes and passenger information, static JSON, and browser `localStorage`; it does not issue tickets or provide a backend, shared inventory, payments, or external booking integrations.

## Local Development

Requirements: Node.js 20+, npm, Python 3, and Docker Compose for the optional local monitoring stack.

```bash
npm ci
npx playwright install chromium
npm test
```

Playwright loads the root `playwright.config.js`, which starts a local static server on port 4173. To run the application separately:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

The browser suite covers the bus directory, route search, filters, future-date validation, seat selection, the itemized fare, confirmation, cancellation, local persistence, release version, uncaught browser exceptions, and mobile/tablet/desktop overflow.

## CI and Release

`.github/workflows/pr-check.yml` validates JavaScript and JSON, formats and validates both Terraform roots, runs Playwright, and saves the candidate artifact and test results. `.github/workflows/deploy.yml` runs on `main` or manual dispatch. It packages the application, uploads it to the release bucket, deploys it to the configured EC2 instance using the administrator-provided AWS role and SSM, verifies HTTP and browser behavior, copies only a verified release to recovery, and archives sanitized run evidence.

Required GitHub repository variables for release deployment:

- `AWS_ROLE_ARN`: administrator-provided deployment role; participant IAM/OIDC creation is out of scope.
- `EC2_INSTANCE_ID`: approved RouteRide EC2 instance.
- `RELEASE_BUCKET`, `RECOVERY_BUCKET`, `EVIDENCE_BUCKET`: names of the three private application buckets.

Do not put AWS credentials, login authorization codes, or passenger data in repository files or workflow logs.

## Terraform

The workload root is `infrastructure/infra`; the bootstrap root creates the protected state bucket used by the workload backend. The workload creates the EC2/network resources and three application buckets: release, recovery, and evidence. The Terraform state bucket is separate from those application buckets.

Use the approved sandbox profile and values provided by the administrator. Bootstrap first with a local state file, then pass its `state_bucket_name` output to the workload wrapper:

```bash
cd infrastructure/bootstrap
AWS_PROFILE=<approved-profile> terraform init
AWS_PROFILE=<approved-profile> terraform plan -var='account_id=<account-id>' -var='bucket_prefix=<unique-prefix>' -out=bootstrap.tfplan
AWS_PROFILE=<approved-profile> terraform apply bootstrap.tfplan
terraform output -raw state_bucket_name
```

After the state bucket exists:

```bash
cd ../infra
AWS_PROFILE=<approved-profile> TF_STATE_BUCKET=<state_bucket_name-output> ./run-terraform.sh
terraform show infra.tfplan
terraform apply infra.tfplan
```

Supply `account_id`, `bucket_prefix`, and `client_cidr` through the approved local variable mechanism. Review plans before applying. Do not commit `.tfvars`, state, plans, credentials, or profile files. Confirm with the trainer that creating the separate state bucket is permitted by the sandbox bucket quota before bootstrap.

## Local Monitoring

The Grafana, Prometheus, Loki, Tempo, Alloy, Blackbox Exporter, and Node Exporter stack runs locally. Prometheus, Grafana, Loki, Tempo, and Alloy host ports bind to loopback; exporter ports are not published to the network. The dashboard reads real Prometheus metrics and Loki logs. The default Node Exporter target is the local Docker host, not EC2.

```bash
cd monitoring
cp .env.example .env
```

Replace `GRAFANA_ADMIN_PASSWORD` with a local password, set `ROUTERIDE_URL` to the approved HTTP probe target, and set `ROUTERIDE_NGINX_LOG_DIR` to a directory containing the Nginx access logs you are authorized to collect. Start the app on port 4173 for the local default probe, then run:

```bash
docker compose up -d
```

Open Grafana at `http://127.0.0.1:3000` and Prometheus at `http://127.0.0.1:9091`. The dashboard is provisioned from `monitoring/rafana-dashboard.json`. Prometheus alert rules evaluate locally; a notification channel is not configured until an administrator-approved receiver is supplied.

Browser OTLP export is disabled by default. To enable it locally, set the `routeride-otlp-endpoint` meta element in `index.html` to `http://127.0.0.1:4318`; Alloy only permits the local development origins. Do not set a public collector endpoint or expose collector ports. EC2 metrics/logs/traces require the administrator-approved tunnel or collector path; no public exporter ports are opened by this project.

Stop local services with `docker compose down`. Persistent monitoring data remains in Docker volumes; `docker compose down -v` deletes it.
