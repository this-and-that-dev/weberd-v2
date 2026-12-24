#!/bin/bash

set -Eeuo pipefail

DEPLOY_NAME="weberd"
BRANCH="main"

OWNER="${GITHUB_OWNER:-this-and-that-dev}"
REPO="${GITHUB_REPO:-weberd}"
WORKFLOW="${GITHUB_WORKFLOW:-deploy.yml}"
RELEASE_TAG="${RELEASE_TAG:-weberd-release-latest}"
ASSET_NAME="${RELEASE_ASSET:-weberd-deploy.tgz}"

APP_DIR="/var/www/weberd"
FRONT_DIR="/var/www/weberd/frontend"
ENV_FILE="/home/kang/deploy/env/weberd.env"
GITHUB_ENV="/home/kang/deploy/env/github.env"
DISCORD_ENV="/home/kang/bots/discord-bot/.env"

LOG_DIR="/home/kang/deploy/logs"
STATE_DIR="/home/kang/deploy/state"

mkdir -p "$LOG_DIR" "$STATE_DIR"

LOG_FILE="$LOG_DIR/deploy-$(date +%Y%m%d).log"
LAST_DEPLOY_FILE="$STATE_DIR/weberd.last"
PROGRESS_FILE="$STATE_DIR/weberd.progress.json"
ARCHIVE_FILE="/tmp/$ASSET_NAME"
API_BASE="https://api.github.com/repos/$OWNER/$REPO"

exec >> "$LOG_FILE" 2>&1

[ -f "$DISCORD_ENV" ] && source "$DISCORD_ENV"
[ -f "$GITHUB_ENV" ] && source "$GITHUB_ENV"

write_progress() {
  local STATUS="$1"
  local PERCENT="$2"
  local STEP="$3"
  local MESSAGE="$4"

  {
    cat > "$PROGRESS_FILE" <<PROGRESS_JSON
{"process":"$DEPLOY_NAME","status":"$STATUS","percent":$PERCENT,"step":"$STEP","message":"$MESSAGE","updated_at":"$(date '+%Y-%m-%d %H:%M:%S')"}
PROGRESS_JSON
  } || true
}

send_discord() {
  local MESSAGE="$1"

  [ -z "${DISCORD_WEBHOOK_URL:-}" ] && return 0

  MESSAGE=$(printf "%s" "$MESSAGE" | tail -c 1900)

  jq -n --arg content "$MESSAGE" '{content: $content}' \
    | curl -sS \
      -H "Content-Type: application/json" \
      -X POST \
      -d @- \
      "$DISCORD_WEBHOOK_URL"
}

github_api() {
  curl -fsS \
    -H "Authorization: Bearer $GH_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    "$@"
}

fetch_actions_error_log() {
  local RUN_ID="$1"
  local ZIP_FILE="/tmp/${DEPLOY_NAME}-actions-${RUN_ID}.zip"

  curl -fsSL \
    -H "Authorization: Bearer $GH_TOKEN" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    -o "$ZIP_FILE" \
    "$API_BASE/actions/runs/$RUN_ID/logs" || return 0

  python3 - "$ZIP_FILE" <<'PY'
import sys
import zipfile

zip_path = sys.argv[1]
lines = []

try:
    with zipfile.ZipFile(zip_path) as archive:
        for name in sorted(archive.namelist()):
            if name.endswith(".txt"):
                text = archive.read(name).decode("utf-8", errors="replace")
                lines.extend(text.splitlines())
except Exception as exc:
    print(f"Actions 로그 압축 파일을 읽지 못했습니다: {exc}")
    raise SystemExit(0)

print("\n".join(lines[-80:])[-1700:])
PY

  rm -f "$ZIP_FILE"
}

require_command() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "'$1' 명령을 찾을 수 없습니다."
    exit 1
  fi
}

on_error() {
  local EXIT_CODE=$?

  write_progress "failed" 0 "failed" "배포 실패"

  ERROR_LOG=$(tail -n 60 "$LOG_FILE" \
    | sed -r 's/\x1B\[[0-9;]*[mK]//g' \
    | tail -c 1700)

  send_discord "❌ 배포 실패

프로젝트: $DEPLOY_NAME
브랜치: $BRANCH
릴리즈: $RELEASE_TAG
실패 코드: $EXIT_CODE

최근 오류 로그:
\`\`\`
$ERROR_LOG
\`\`\`

전체 로그:
$LOG_FILE"

  exit "$EXIT_CODE"
}

trap on_error ERR

require_command curl
require_command jq
require_command npm
require_command pm2
require_command python3
require_command tar

if [ -z "${GH_TOKEN:-}" ]; then
  echo "GH_TOKEN 환경변수가 필요합니다. $GITHUB_ENV 파일에 GH_TOKEN=... 형태로 넣어주세요."
  exit 1
fi

echo "DEPLOY START : $(date '+%Y-%m-%d %H:%M:%S')"
write_progress "running" 5 "start" "배포 시작"

echo "0. Check latest GitHub revision"
write_progress "running" 10 "revision" "GitHub 최신 커밋 확인 중"
BRANCH_JSON="$(github_api "$API_BASE/branches/$BRANCH")"
AFTER="$(printf "%s" "$BRANCH_JSON" | jq -r '.commit.sha')"

if [ -f "$LAST_DEPLOY_FILE" ]; then
  BEFORE=$(cat "$LAST_DEPLOY_FILE")
else
  BEFORE=""
fi

echo "BEFORE: $BEFORE"
echo "AFTER : $AFTER"

if [ "$BEFORE" = "$AFTER" ]; then
  echo "NO CHANGE. DEPLOY SKIPPED."
  write_progress "success" 100 "skipped" "변경 없음"

  send_discord "ℹ ️배포 스킵

프로젝트: $DEPLOY_NAME
브랜치: $BRANCH
사유: 변경된 커밋 없음
커밋: ${AFTER:0:7}"

  exit 0
fi

echo "1. Commit summary"
write_progress "running" 16 "changes" "변경 커밋 확인 중"

if [ -n "$BEFORE" ]; then
  COMPARE_JSON="$(github_api "$API_BASE/compare/$BEFORE...$AFTER")"
  COMMITS="$(printf "%s" "$COMPARE_JSON" | jq -r '.commits[:30][] | "- " + (.sha[0:7]) + " | " + .commit.author.name + " | " + .commit.message')"
else
  COMMIT_JSON="$(github_api "$API_BASE/commits/$AFTER")"
  COMMITS="$(printf "%s" "$COMMIT_JSON" | jq -r '"- " + (.sha[0:7]) + " | " + .commit.author.name + " | " + .commit.message')"
fi

send_discord "🚀  배포 시작

프로젝트: $DEPLOY_NAME
브랜치- 커밋: $BRANCH - ${BEFORE:0:7} / ${AFTER:0:7}

변경 커밋:
$COMMITS"

echo "2. Trigger GitHub Actions"
write_progress "running" 25 "trigger" "GitHub Actions 빌드 요청 중"
STARTED_AT="$(date -u +%s)"
PAYLOAD="$(jq -n --arg ref "$BRANCH" --arg tag "$RELEASE_TAG" '{ref: $ref, inputs: {tag_name: $tag}}')"

github_api \
  -X POST \
  "$API_BASE/actions/workflows/$WORKFLOW/dispatches" \
  -d "$PAYLOAD" \
  >/dev/null

echo "3. Find workflow run"
write_progress "running" 32 "run" "빌드 실행 확인 중"
RUN_ID=""
RUN_URL=""

for _ in $(seq 1 40); do
  RUNS_JSON="$(github_api "$API_BASE/actions/workflows/$WORKFLOW/runs?event=workflow_dispatch&branch=$BRANCH&per_page=20")"
  RUN_INFO="$(printf "%s" "$RUNS_JSON" \
    | jq -r --argjson started "$STARTED_AT" '
      .workflow_runs[]
      | select((.created_at | fromdateiso8601) >= ($started - 30))
      | "\(.id) \(.html_url)"
    ' \
    | head -n 1)"

  if [ -n "$RUN_INFO" ]; then
    RUN_ID="$(printf "%s" "$RUN_INFO" | awk '{print $1}')"
    RUN_URL="$(printf "%s" "$RUN_INFO" | awk '{print $2}')"
    break
  fi

  sleep 3
done

if [ -z "$RUN_ID" ]; then
  echo "새 workflow run을 찾지 못했습니다."
  exit 1
fi

echo "RUN_ID : $RUN_ID"
echo "RUN_URL: $RUN_URL"

echo "4. Wait for GitHub Actions build"
write_progress "running" 45 "build" "GitHub Actions 빌드 대기 중"

while true; do
  RUN_JSON="$(github_api "$API_BASE/actions/runs/$RUN_ID")"
  STATUS="$(printf "%s" "$RUN_JSON" | jq -r '.status')"
  CONCLUSION="$(printf "%s" "$RUN_JSON" | jq -r '.conclusion // ""')"

  if [ "$STATUS" = "completed" ]; then
    if [ "$CONCLUSION" != "success" ]; then
      ACTION_ERROR_LOG="$(fetch_actions_error_log "$RUN_ID" || true)"

      send_discord "❌ GitHub Actions 빌드 실패

프로젝트: $DEPLOY_NAME
브랜치: $BRANCH
릴리즈: $RELEASE_TAG
결과: $CONCLUSION
빌드: $RUN_URL

최근 Actions 오류 로그:
\`\`\`
$ACTION_ERROR_LOG
\`\`\`

전체 로그:
$LOG_FILE"

      echo "빌드가 실패했습니다: $CONCLUSION"
      echo "$RUN_URL"
      echo "$ACTION_ERROR_LOG"
      exit 1
    fi

    break
  fi

  echo "BUILD STATUS: $STATUS"
  sleep 10
done

echo "5. Download release asset"
write_progress "running" 62 "download" "릴리즈 파일 다운로드 중"

RELEASE_JSON="$(github_api "$API_BASE/releases/tags/$RELEASE_TAG")"
ASSET_API_URL="$(printf "%s" "$RELEASE_JSON" \
  | jq -r --arg name "$ASSET_NAME" '.assets[] | select(.name == $name) | .url' \
  | head -n 1)"

if [ -z "$ASSET_API_URL" ]; then
  echo "릴리즈 asset을 찾지 못했습니다: $ASSET_NAME"
  exit 1
fi

curl -fL \
  -H "Authorization: Bearer $GH_TOKEN" \
  -H "Accept: application/octet-stream" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  -o "$ARCHIVE_FILE" \
  "$ASSET_API_URL"

echo "6. Extract release"
write_progress "running" 70 "extract" "릴리즈 압축 해제 중"
mkdir -p "$APP_DIR" "$FRONT_DIR"

OLD_LOCK_SHA=""
if [ -f "$FRONT_DIR/package-lock.json" ]; then
  OLD_LOCK_SHA="$(sha256sum "$FRONT_DIR/package-lock.json" | awk '{print $1}')"
fi

rm -rf "$FRONT_DIR/.next" "$FRONT_DIR/public" "$FRONT_DIR/prisma"
tar -xzf "$ARCHIVE_FILE" -C "$FRONT_DIR"

echo "7. Restore .env"
write_progress "running" 76 "env" "환경 파일 복원 중"
cp "$ENV_FILE" "$FRONT_DIR/.env"

cd "$FRONT_DIR"

NEW_LOCK_SHA=""
if [ -f package-lock.json ]; then
  NEW_LOCK_SHA="$(sha256sum package-lock.json | awk '{print $1}')"
fi

if [ ! -d node_modules ] || [ "$OLD_LOCK_SHA" != "$NEW_LOCK_SHA" ]; then
  echo "8. package changed. npm ci"
  write_progress "running" 82 "install" "런타임 의존성 설치 중"
  npm ci --omit=dev --no-audit --no-fund
else
  echo "8. package not changed. npm ci skipped."
  write_progress "running" 82 "install" "npm ci 생략"
fi

echo "9. prisma generate"
write_progress "running" 88 "prisma" "prisma generate 중"
npx prisma generate

echo "10. Restart PM2"
write_progress "running" 94 "restart" "PM2 재시작 중"
pm2 restart "$DEPLOY_NAME" --update-env || pm2 start npm --name "$DEPLOY_NAME" -- start

write_progress "running" 96 "save" "PM2 상태 저장 중"
pm2 save

echo "$AFTER" > "$LAST_DEPLOY_FILE"
rm -f "$ARCHIVE_FILE"

send_discord "✅  배포 성공

프로젝트: $DEPLOY_NAME
브랜치- 커밋: $BRANCH - ${AFTER:0:7}
릴리즈: $RELEASE_TAG
로그: $LOG_FILE"

echo "DEPLOY SUCCESS : $(date '+%Y-%m-%d %H:%M:%S')"
write_progress "success" 100 "done" "배포 완료"
echo "======================================"

echo "Clean old logs before $(date -d 'yesterday 00:00' '+%Y-%m-%d %H:%M:%S')"
find "$LOG_DIR" -name "*.log" -daystart -mtime +0 -print -delete
