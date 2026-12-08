#!/usr/bin/env bash
# Builds the backup image, pushes it to ECR and deploys the CloudFormation stack.
# Usage: NOTIFY_EMAIL=you@example.com [EXTRA_RECIPIENTS=a@x.com,b@y.com] infra/db-backup/deploy.sh   (AWS profile defaults to "taxplus")
set -euo pipefail
cd "$(dirname "$0")"

: "${NOTIFY_EMAIL:?Set NOTIFY_EMAIL to the address that receives backup emails}"
PROFILE="${AWS_PROFILE:-taxplus}"
REGION="${AWS_REGION:-ap-southeast-2}"
STACK=taxplus-db-backup
REPO=taxplus-db-backup
aws() { command aws --profile "$PROFILE" --region "$REGION" "$@"; }

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGISTRY="$ACCOUNT.dkr.ecr.$REGION.amazonaws.com"

if ! aws ecr describe-repositories --repository-names "$REPO" >/dev/null 2>&1; then
  aws ecr create-repository --repository-name "$REPO" --image-scanning-configuration scanOnPush=true >/dev/null
  aws ecr put-lifecycle-policy --repository-name "$REPO" --lifecycle-policy-text \
    '{"rules":[{"rulePriority":1,"description":"keep last 3","selection":{"tagStatus":"any","countType":"imageCountMoreThan","countNumber":3},"action":{"type":"expire"}}]}' >/dev/null
fi

aws ecr get-login-password | docker login --username AWS --password-stdin "$REGISTRY" >/dev/null
TAG=$(date +%Y%m%d%H%M%S)
IMAGE="$REGISTRY/$REPO:$TAG"
# --provenance=false: Lambda rejects the multi-manifest index buildx adds by default.
docker build --platform linux/arm64 --provenance=false -t "$IMAGE" .
docker push "$IMAGE" >/dev/null

aws cloudformation deploy \
  --stack-name "$STACK" \
  --template-file template.yaml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides ImageUri="$IMAGE" NotifyEmail="$NOTIFY_EMAIL" ExtraRecipients="${EXTRA_RECIPIENTS:-}" RetentionDays=7 \
  --no-fail-on-empty-changeset

aws cloudformation describe-stacks --stack-name "$STACK" --query 'Stacks[0].Outputs' --output table
