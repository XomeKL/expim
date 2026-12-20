#!/usr/bin/env bash
set -euo pipefail
cd /home/deploy/expim
digest=$1
[[ $digest =~ ^sha256:[a-f0-9]{64}$ ]] || exit 2
unset EXPIM_IMAGE_DIGEST
compose() { docker compose -p expim "$@"; }
healthy() {
  for i in {1..20}; do
    if curl --max-time 3 -fsS --resolve expim.lidai.ru:8443:127.0.0.1 https://expim.lidai.ru:8443/health | grep -q '"ok":true'; then return 0; fi
    sleep 1
  done
  return 1
}
prev=""
if [[ -f .env ]]; then
  prev=$(sed -n 's/^EXPIM_IMAGE_DIGEST=//p' .env)
  [[ $prev =~ ^sha256:[a-f0-9]{64}$ ]] || exit 2
fi
umask 077
candidate=$(mktemp .env.candidate.XXXXXX)
backup=$(mktemp .env.previous.XXXXXX)
trap 'rm -f "$candidate" "$backup"' EXIT
if [[ -n $prev ]]; then
  cp .env "$backup"
  sed '/^EXPIM_IMAGE_DIGEST=/d' .env >"$candidate"
fi
printf 'EXPIM_IMAGE_DIGEST=%s\n' "$digest" >>"$candidate"
compose --env-file "$candidate" config -q
compose --env-file "$candidate" pull expim
rollback() {
  if [[ -z $prev ]]; then
    echo "First deployment failed, no previous release" >&2
    rm -f .env
  elif mv "$backup" .env && compose up -d --no-build expim edge && healthy; then
    echo "Restored $prev" >&2
  else
    echo "Rollback failed, check EXPIM manually" >&2
  fi
  exit 1
}
mv "$candidate" .env
if ! compose up -d --no-build expim edge || ! healthy; then
  rollback
fi
printf '%s\n' "$prev" > .prev_digest
echo "Deployed $digest"
docker images --digests --format '{{.Repository}}@{{.Digest}}' ghcr.io/xomekl/expim |
  while read -r image; do
    case "$image" in
      "ghcr.io/xomekl/expim@$digest"|"ghcr.io/xomekl/expim@$prev") continue ;;
      ghcr.io/xomekl/expim@sha256:*) docker rmi "$image" || true ;;
    esac
  done || true
