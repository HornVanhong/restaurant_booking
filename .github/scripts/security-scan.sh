#!/bin/sh
# Dependency and secret scans (SPEC-007 §2.5, TC-194). Used by CI and by hand. Needs npm, Java 21 and Docker.
set -eu
cd "$(dirname "$0")/../.."

OSV=ghcr.io/google/osv-scanner:v2.7.1
GITLEAKS=ghcr.io/gitleaks/gitleaks:v8.30.1

echo '== npm audit'
(cd apps/web && npm audit --audit-level=high)

# The pom alone does not show the resolved tree, so list every Java dependency first.
echo '== Java dependency list'
(cd apps/api && ./mvnw -B -q org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom -DoutputFormat=json -DoutputName=bom.cdx)

echo '== OSV-Scanner'
docker run --rm -v "$PWD:/repo:ro" "$OSV" scan source \
    --lockfile=/repo/apps/web/package-lock.json --lockfile=/repo/apps/api/target/bom.cdx.json

echo '== gitleaks (history)'
docker run --rm -v "$PWD:/repo:ro" "$GITLEAKS" git /repo --redact --gitleaks-ignore-path /repo/.gitleaksignore
