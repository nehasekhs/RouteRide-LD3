# Operations and Incident Runbook

## Release Evidence

For each release, record:

- Release version, commit SHA, workflow run ID, deployment time, EC2 instance ID, and artifact SHA-256.
- Pre-deployment test result, S3 release object, deployment result, HTTP probe result, and post-deployment browser test result.
- Healthy baseline observation window, sample count, workload, and dashboard export.

The deployment workflow writes a sanitized run record to the evidence bucket and stores a manifest with each verified recovery artifact. Never archive credentials, authorization codes, real passenger information, or unredacted secrets.

## CR-001 Verification

The current application supports bus-type and fare-range filters, departure-time and fare sorting, date validation, same-browser seat de-duplication, an itemized ticket subtotal plus fixed fictional service fee, and local browser telemetry when an approved OTLP endpoint is configured.

Verify the baseline and recovery release with `npm test`. Do not introduce the controlled booking defect into the normal production workflow or weaken normal CI checks. If an incident simulation is required, use a separately approved isolated environment and a dedicated workflow/branch. The simulation release must remain separate from `main` and the production EC2 instance.

## Incident Record

Capture the following fields using sanitized, actual observations:

- Incident ID, severity, owner, start time, detection source, affected release, and commit.
- User-visible symptoms, impact, deployment and verification results, and supporting logs/traces/screenshots.
- Root cause, corrective change, regression coverage, recovery time, and reviewer/closure approval.
- Baseline, incident, and recovery measurements with units, sample counts, time window, and load profile.
- Separate browser transaction failures from HTTP 5xx, synthetic probe failures, and resource utilization.

A valid booking attempt is the denominator for booking success. Expected input validation rejections are not unexpected booking failures. A JavaScript exception does not imply high EC2 CPU or HTTP 5xx; report the observed signals independently.

## Monitoring Boundaries

The checked-in dashboard queries live Prometheus and Loki data. A local `node-exporter` scrape reports the workstation/container host, not EC2. To report EC2 signals, configure only the approved tunnel or collector target and verify its source and labels before using the dashboard for incident evidence.

Prometheus rules can enter firing/resolved states without a notification receiver. Configure and test a contact point only after the administrator provides an approved channel and credentials. Do not expose Prometheus, Node Exporter, Blackbox Exporter, Alloy, Loki, or Tempo ports publicly.
