#!/usr/bin/env bash
# 내 Mac 에서 배포용 결과물을 만듭니다: deploy/out/app.jar(서버) · deploy/out/web(화면) · deploy/out/data(등급 파일, 대조표)
# 서버는 빌드하지 않고 이 결과물만 받아 실행합니다.
# 화면을 빌드할 때 백엔드에서 자료를 읽으므로, 로컬 백엔드(8080)가 떠 있어야 합니다.
#
#   ./deploy/build.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/deploy/out"
SITE_URL="${SITE_URL:-https://plaiseries.site}"

curl -fs -o /dev/null http://localhost:8080/actuator/health || { echo "로컬 백엔드(8080)가 꺼져 있습니다. 먼저 띄워 주세요."; exit 1; }

echo "▶ 화면 빌드 ($SITE_URL)"
cd "$ROOT/frontend"
rm -rf .next 2>/dev/null || { sleep 1; rm -rf .next; }  # 지우는 동안 파일이 생겨 한 번에 안 지워질 때가 있다
NEXT_PUBLIC_SITE_URL="$SITE_URL" BACKEND_URL=http://localhost:8080 npm run build

echo "▶ 서버 빌드"
cd "$ROOT/backend"
./gradlew -q bootJar

echo "▶ 결과물 모으기"
rm -rf "$OUT"
mkdir -p "$OUT"
cp "$(ls "$ROOT"/backend/build/libs/*.jar | grep -v plain | head -1)" "$OUT/app.jar"
cp -R "$ROOT/frontend/.next/standalone" "$OUT/web"
cp -R "$ROOT/frontend/.next/static" "$OUT/web/.next/static"
cp -R "$ROOT/frontend/public" "$OUT/web/public"
mkdir -p "$OUT/data"
cp -R "$ROOT/data/kea_tire" "$ROOT/data/mapping" "$OUT/data/"
find "$OUT" -name '.DS_Store' -delete
rm -f "$OUT/web/.env" "$OUT/web/.env.local"
du -sh "$OUT/app.jar" "$OUT/web" "$OUT/data"
echo "완료: deploy/README.md 대로 서버에 올리세요."
