# PLaiStop 배포 안내 (plaiseries.site)

빌드는 내 Mac 에서 하고, 서버는 결과물(`deploy/out`)만 받아 도커로 실행합니다.

```
방문자 → plaiseries.site (가비아 A → 서버)
       → Caddy (같은 서버에 이미 있는 것, https 자동)
       → stop-web:3000   화면(Next.js)
       → stop-api:8080   서버(Spring Boot)
       → stop-db         Postgres, PLaiStop 전용
```

- Caddy 는 서버에 하나만 둡니다(80·443 포트는 한 컨테이너만 쓸 수 있음). 그 Caddyfile 맨 아래에 `Caddyfile.plaiseries` 블록을 붙입니다.
- `stop-web` 만 Caddy 가 있는 네트워크(`plaigame_default`)에 들어갑니다. `stop-api`, `stop-db` 는 바깥에서 보이지 않습니다.
- 서비스 이름을 `api`, `web`, `db` 로 바꾸면 안 됩니다. 같은 네트워크의 다른 서비스와 이름이 겹쳐 요청이 섞입니다.

아래에서 `서버`는 `ubuntu@서버주소`, `키`는 SSH 키 파일 경로입니다.

## 1. 도메인 (가비아, 처음 한 번)

DNS 관리 → `plaiseries.site` 레코드:

| 타입 | 호스트 | 값 |
|---|---|---|
| A | `@` | 서버 주소 |
| A | `www` | 서버 주소 |

확인: `dig +short plaiseries.site` 가 서버 주소면 됩니다.

## 2. 빌드 (내 Mac, 저장소 루트에서)

로컬 백엔드(8080)가 떠 있어야 합니다. 화면을 빌드할 때 자료를 읽습니다.

```bash
./deploy/build.sh
```

## 3. 올리기

```bash
rsync -az --delete --exclude .env --exclude .dockerignore -e "ssh -i 키" deploy/ 서버:~/plaistop/
```

## 4. 띄우기 (서버)

처음 한 번만 `.env` 를 만듭니다. DB 비밀번호는 서버에서 만들어 아무 데도 적지 않습니다.

```bash
cd ~/plaistop && [ -f .env ] || printf 'DB_PASSWORD=%s\n' "$(openssl rand -hex 24)" > .env && chmod 600 .env
```

띄우기, 고친 내용 다시 올리기:

```bash
cd ~/plaistop && docker compose up -d --build
```

## 5. 자료 넣기 (처음 한 번)

둘 중 하나를 고릅니다.

**가. 로컬 DB 를 그대로 옮기기** (GenRank 를 다시 부르지 않음)

```bash
# Mac
pg_dump --no-owner --no-privileges -U stopspot -h localhost stopspot | gzip > /tmp/stopspot.sql.gz
scp -i 키 /tmp/stopspot.sql.gz 서버:~/plaistop/
# 서버
cd ~/plaistop && docker compose stop stop-web stop-api
docker compose exec -T stop-db psql -U stopspot -d stopspot -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
gunzip -c stopspot.sql.gz | docker compose exec -T stop-db psql -q -U stopspot -d stopspot
rm stopspot.sql.gz && docker compose up -d
```

**나. 서버에서 새로 받기** (`.env` 에 `GENRANK_API_KEY` 가 있어야 함)

```bash
cd ~/plaistop
docker compose run --rm stop-api --load
docker compose run --rm stop-api --sync
docker compose run --rm stop-api --sync-regions=8
```

## 6. Caddy 에 plaiseries.site 붙이기 (처음 한 번)

가비아 A 레코드가 이 서버를 가리킨 **뒤에** 합니다. 먼저 하면 인증서 발급이 실패를 거듭합니다.

```bash
cd ~/plaigame
cp Caddyfile Caddyfile.bak-$(date +%m%d)
cat ~/plaistop/Caddyfile.plaiseries >> Caddyfile
docker cp Caddyfile plaigame-web-1:/etc/caddy/Caddyfile
docker exec plaigame-web-1 caddy validate --config /etc/caddy/Caddyfile
docker exec plaigame-web-1 caddy reload --config /etc/caddy/Caddyfile
```

`docker cp` + `reload` 는 같은 서버의 다른 사이트를 멈추지 않습니다.

## 7. 확인

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://plaiseries.site/
docker compose -f ~/plaistop/docker-compose.yml ps
docker stats --no-stream
```

## 매주 자동 갱신

서버의 `.env` 에 `GENRANK_API_KEY` 와 `SYNC_WEEKLY_CRON`(예: `0 0 7 * * MON`)을 넣고 `docker compose up -d` 합니다. 비워 두면 저장된 값만 보여 줍니다.

화면은 빌드할 때 읽은 자료를 며칠 동안 기억합니다. 자료가 바뀐 뒤 바로 반영하려면 `docker compose restart stop-web` 합니다.

## 자주 쓰는 명령 (서버, `~/plaistop` 에서)

```bash
docker compose logs --tail 200 stop-api
docker compose logs --tail 200 stop-web
docker compose exec stop-db pg_dump -U stopspot stopspot > ~/backups/plaistop-$(date +%F).sql
```

## 알아둘 점

- 메모리: stop-api 약 200~250MB, stop-web 약 100~200MB, stop-db 약 35MB 를 예상합니다. 다른 서비스와 1GB 서버를 나눠 쓰면 빠듯하므로 `docker stats` 로 먼저 봅니다.
- 주소를 바꾸면 `SITE_URL=https://새주소 ./deploy/build.sh` 로 다시 빌드합니다. 대표 주소와 사이트맵에 들어갑니다.
