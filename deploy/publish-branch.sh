#!/usr/bin/env bash
# Runs on the ephemeral GitHub Linux runner, not on the VM.
# The deploy branch is generated; every update is a normal fast-forward.
set -euo pipefail

bundle="${1:?Expected verified static bundle directory}"
[[ "${GITHUB_REPOSITORY,,}" == 'oxfoxlion/history-walk' && "$GITHUB_REF" == 'refs/heads/main' ]]
[[ "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]]
test -f "$bundle/dist/index.html"
test -f "$bundle/dist/credits.html"
for file in Dockerfile compose.yaml nginx.conf .dockerignore README.md; do test -f "$bundle/$file"; done
if [[ -n "$(find "$bundle" -type f -size +95M -print -quit)" ]]; then
  echo 'A generated file exceeds our GitHub file-size safety limit.'
  exit 1
fi

repo="$(mktemp -d "$RUNNER_TEMP/history-walk-deploy.XXXXXX")"
trap 'rm -rf -- "$repo"' EXIT

# The token exists only in this publishing step, not in Docker build args,
# source files, remote URL, or persistent Git config.
auth="$(printf 'x-access-token:%s' "$DEPLOY_TOKEN" | base64 -w0)"
printf '::add-mask::%s\n' "$auth"
export GIT_CONFIG_COUNT=1
export GIT_CONFIG_KEY_0='http.https://github.com/.extraheader'
export GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $auth"
export GIT_TERMINAL_PROMPT=0

git init -q -b deploy "$repo"
git -C "$repo" config user.name 'github-actions[bot]'
git -C "$repo" config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git -C "$repo" config core.autocrlf false
git -C "$repo" remote add origin "https://github.com/$GITHUB_REPOSITORY.git"

remote_ref() {
  local ref="$1" response code
  if response="$(git -C "$repo" ls-remote --exit-code origin "$ref")"; then
    printf '%s\n' "$response" | awk '{print $1}'
  else
    code=$?
    # Exit 2 means genuinely absent ref; connection/auth errors are fatal.
    if [[ "$code" == 2 && "$ref" == 'refs/heads/deploy' ]]; then
      printf '\n'
    else
      return "$code"
    fi
  fi
}

main_tip="$(remote_ref refs/heads/main)"
if [[ "$main_tip" != "$GITHUB_SHA" ]]; then
  echo 'Main advanced; a newer workflow will publish instead.'
  exit 0
fi
base="$(remote_ref refs/heads/deploy)"
if [[ -n "$base" ]]; then
  git -C "$repo" fetch --no-tags --depth=1 origin refs/heads/deploy
  git -C "$repo" checkout -q -B deploy FETCH_HEAD
  [[ "$(git -C "$repo" rev-parse HEAD)" == "$base" ]] || {
    echo 'Deploy advanced while fetching; refuse to overwrite.'; exit 1;
  }
  # Refuse to adopt an unrelated branch or overwrite manual contributions.
  [[ "$(git -C "$repo" log -1 --format=%ae)" == '41898282+github-actions[bot]@users.noreply.github.com' ]] || {
    echo 'Deploy tip is not a generated CI commit; preserving it.'; exit 1;
  }
  jq -e --arg repo "$GITHUB_REPOSITORY" \
    '.generator == "history-walk-ci-deploy/v1" and (.repository | ascii_downcase) == ($repo | ascii_downcase)' \
    "$repo/DEPLOY_SOURCE.json" >/dev/null || {
      echo 'Existing deploy branch lacks expected generator marker; preserving it.'; exit 1;
    }
  while IFS= read -r -d '' root; do
    case "$root" in
      dist|Dockerfile|compose.yaml|nginx.conf|.dockerignore|README.md|DEPLOY_SOURCE.json) ;;
      *) echo "Unexpected tracked root on deploy branch: $root"; exit 1 ;;
    esac
  done < <(git -C "$repo" ls-tree --name-only -z HEAD)
  [[ -z "$(git -C "$repo" status --porcelain)" ]]
fi

# Replace only the generated dist tree and fixed, known deployment files.
# Git reuses unchanged content blobs from prior deploy commits.
git -C "$repo" rm -qr --ignore-unmatch -- dist
mkdir -p "$repo/dist"
cp -a "$bundle/dist/." "$repo/dist/"
for file in Dockerfile compose.yaml nginx.conf .dockerignore README.md; do
  cp "$bundle/$file" "$repo/$file"
done
jq -n --arg repo "$GITHUB_REPOSITORY" --arg sha "$GITHUB_SHA" \
  '{generator:"history-walk-ci-deploy/v1",repository:$repo,source_commit:$sha,source_ref:"refs/heads/main"}' \
  > "$repo/DEPLOY_SOURCE.json"

git -C "$repo" add -A -- dist Dockerfile compose.yaml nginx.conf .dockerignore README.md DEPLOY_SOURCE.json
if git -C "$repo" diff --cached --quiet; then
  echo 'Generated branch already matches this source commit.'
  exit 0
fi
git -C "$repo" commit -m "Deploy $GITHUB_SHA"
main_tip="$(remote_ref refs/heads/main)"
if [[ "$main_tip" != "$GITHUB_SHA" ]]; then
  echo 'Main advanced during packaging; skipping this older build.'
  exit 0
fi
latest_deploy="$(remote_ref refs/heads/deploy)"
if [[ "$latest_deploy" != "$base" ]]; then
  echo 'Deploy advanced during packaging; no force-push or overwrite.'
  exit 1
fi
git -C "$repo" push origin HEAD:refs/heads/deploy
published="$(git -C "$repo" rev-parse HEAD)"
[[ "$(remote_ref refs/heads/deploy)" == "$published" ]]
echo "Published source $GITHUB_SHA to deploy commit $published"
