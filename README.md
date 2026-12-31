# PLaiStop

타이어 옆면의 숫자(예: 225/55R17)를 넣으면, AI가 추천한 타이어를 **공식 젖은 노면 제동력 등급**으로 비교해 보여 주는 서비스입니다.

AI에게 타이어를 물으면 "빗길에 강하다"는 말은 자주 나오지만, 그 말을 확인할 수 있는 효율등급은 거의 알려 주지 않습니다. 이 서비스는 AI가 한 말 옆에 한국에너지공단에 등록된 등급을 나란히 놓습니다.

GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작입니다.

## 화면

| 주소 | 내용 |
| --- | --- |
| `/` | 규격 입력, 3D 제동 장면, AI 답변을 공식 자료와 맞추는 과정, **맞춰 보니**(젖은 도로 위 등급 차선에 타이어 78개를 AI가 많이 말한 순서대로 세운 3D 그림. 3D를 켤 수 없는 기기에서는 같은 내용의 평면 그림) |
| `/size/{규격}` | 그 규격으로 나오는 AI 추천 타이어와 등급. 두 개를 골라 비교하거나, 내 타이어 하나만 골라 같은 규격에서 AI가 가장 많이 말한 타이어와 바로 비교 |
| `/compare/{규격}/{a}-vs-{b}` | 두 타이어의 등급 차이를 제동거리 비율 구간으로, 3D 제동 장면, 직접 브레이크를 밟아 보는 장면(반응 시간), 링크를 붙이면 뜨는 결과 그림 |
| `/tire/{모델}` | 모델의 규격별 등급, AI가 이 타이어를 말한 질문 |
| `/question`, `/question/{질문}` | AI 답변이 무엇을 말하고 무엇을 말하지 않았는지 |
| `/shops`, `/shops/{지역}` | 지역별 AI 추천 타이어 전문점. 3D 한국 지도에서 지역을 누르면 그 지역으로 다가가고 옆에 전문점이 나옴. 지도는 지역을 고르는 용도이며 순위를 지도에 올리지 않음 |
| `/method` | 데이터 출처, 계산 방법, 말할 수 없는 것 |

## 이 서비스가 알아낸 것

AI가 가장 많이 말한 타이어 10개 가운데 젖은 노면 1·2등급 제품이 가장 많은 타이어는 0개였고, 1등급 제품이 가장 많은 타이어 9개 가운데 AI 추천 순위가 가장 높은 것은 29위였습니다(2026-12-27 주 측정, 타이어 78개). 화면의 숫자는 매주 데이터에서 다시 계산합니다.

어느 쪽이 틀렸다는 뜻이 아닙니다. AI 추천 순위는 답변에 나온 횟수이고 등급은 시험으로 매긴 값이라, 둘은 서로 다른 것을 잽니다. 앞의 10개가 모두 사계절용이고 사계절용은 여름용보다 젖은 노면 등급이 낮게 나오는 편이므로, 그림은 계절별로 나눠 볼 수 있습니다. 브랜드를 줄 세우는 그림이 아니어서 이름은 점을 고를 때만 보입니다.

## 데이터 출처

- **GenRank.com API v2**: AI 추천 순위, 질문, AI 답변 원문, 지역 목록. 화면의 모든 GenRank 데이터에는 "출처: GenRank.com"과 측정 주, 해당 GenRank 페이지 링크를 붙입니다.
- **한국에너지공단 "타이어 에너지소비효율등급 인증 현황"** (공공데이터포털, 2026-04-20 기준): 젖은 노면 제동력 등급, 회전저항 등급. `data/kea_tire/`에 원본 파일이 있습니다.
- **대조표** `data/mapping/genrank_tire_to_kea.csv`: GenRank의 타이어 이름과 공식 파일의 모델명을 하나씩 이은 표입니다. 규칙으로 자동 매칭하지 않고 이름을 읽어 이었으며, 누구나 검증할 수 있게 표 전체를 공개합니다. 잇지 않은 항목과 그 이유도 함께 적혀 있습니다.

### 사용한 GenRank API 경로

| 경로 | 쓰임 |
| --- | --- |
| `GET /categories/{key}/rankings` | 타이어(`products-vehicles-tires`), 타이어 전문점(`services-auto-tires`) 주간 순위 |
| `GET /categories/{key}/questions` | 카테고리의 질문 목록(전국, 지역별) |
| `GET /questions/results?slugs=` | 여러 질문의 최신 AI 답변을 한 번에 |
| `GET /questions/{slug}/results` | 특정 주의 답변 |
| `GET /regions` | 지역 목록 |

GenRank API는 **서버에서만** 호출합니다. 키는 환경 변수로만 읽고 브라우저로 나가지 않습니다. 받은 값은 PostgreSQL에 저장하고 화면은 저장한 값만 읽으므로, 방문자가 늘어도 GenRank 호출은 늘지 않습니다. 주 1회 자동으로 다시 받습니다(`SYNC_WEEKLY_CRON`).

## 계산 방법

젖은 노면 등급은 제동력 지수의 구간입니다(1등급 1.55 이상, 2등급 1.40~1.54, 3등급 1.25~1.39, 4등급 1.10~1.24). 제동거리가 지수에 반비례한다고 보고 두 등급 구간의 비율에서 최소와 최대를 구합니다. 그래서 결과는 "약 13~40% 길 수 있습니다"처럼 구간으로 나옵니다. 미터는 말하지 않습니다.

AI 추천 순위는 AI가 답변에서 언급한 기록이며, 품질이나 판매 순위가 아닙니다. 이 서비스는 어느 타이어가 좋은지 말하지 않습니다. 자세한 내용은 `/method` 화면에 있습니다.

## 구조

```
backend/    Spring Boot 4, Java 25, PostgreSQL, Flyway
frontend/   Next.js 16(App Router, 서버 렌더링), React 19, three.js
data/       공식 등급 파일, 대조표
```

- 백엔드: GenRank 동기화(`genrank/`), 공식 등급 적재(`kea/`), 대조표 적재와 조회(`catalog/`), 등급 비교 계산(`compare/`), AI 답변 주제 집계(`unsaid/`), 화면용 API(`web/`)
- 프런트: 모든 페이지를 서버에서 그리고 페이지마다 제목, 설명, 대표 주소를 둡니다. `sitemap.xml`, `robots.txt` 제공.

## 실행

필요한 것: Java 25, Node.js 20.9 이상, PostgreSQL.

1. 데이터베이스와 계정을 만들고, 저장소 루트에 `.env`를 둡니다.

   ```
   GENRANK_API_KEY=발급받은 키
   DATABASE_URL=jdbc:postgresql://localhost:5432/stopspot
   DATABASE_USER=stopspot
   DATABASE_PASSWORD=비밀번호
   ```

2. 데이터를 넣습니다. 표는 첫 실행 때 Flyway가 만듭니다.

   ```bash
   cd backend
   set -a && . ../.env && set +a
   ./gradlew bootRun --args='--load'            # 공식 등급과 대조표
   ./gradlew bootRun --args='--sync'            # GenRank 순위, 질문, 답변
   ./gradlew bootRun --args='--sync-regions=8'  # 지역 타이어 전문점 답변(8곳씩)
   ```

3. 백엔드를 띄웁니다(포트 8080).

   ```bash
   ./gradlew bootRun
   ```

4. 프런트를 띄웁니다.

   ```bash
   cd frontend
   npm install
   BACKEND_URL=http://localhost:8080 npm run dev
   ```

### 환경 변수

| 이름 | 어디서 | 설명 |
| --- | --- | --- |
| `GENRANK_API_KEY` | 백엔드 | GenRank API 키. 서버에서만 사용 |
| `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD` | 백엔드 | PostgreSQL 접속 |
| `GENRANK_MIN_INTERVAL_MS` | 백엔드 | GenRank 호출 사이 간격(기본 3500) |
| `SYNC_WEEKLY_CRON`, `SYNC_REGIONS_CRON` | 백엔드 | 자동 갱신 시각. 비우면 꺼짐. 예: `0 0 7 * * MON` |
| `BACKEND_URL` | 프런트(서버) | 백엔드 주소 |
| `NEXT_PUBLIC_SITE_URL` | 프런트 | 배포 주소(대표 주소, 사이트맵에 사용) |

### 확인

```bash
cd backend && ./gradlew test
```

```bash
cd frontend && npm run lint && npm run build
```

## 오류가 났을 때

- GenRank 호출이 실패하면 세 번까지 다시 시도하고, 그래도 안 되면 지난번에 저장한 값을 그대로 보여 줍니다.
- 백엔드에 닿지 못하면 화면에 "지금 자료를 불러오지 못했습니다"를 보여 줍니다.
- 읽을 수 없는 규격을 넣으면 예시와 함께 다시 입력받습니다. 자료가 없는 규격은 그렇다고 알려 줍니다.
- 없는 타이어·질문·지역 주소와 읽을 수 없는 규격 주소에는 404를 돌려줍니다(`frontend/src/proxy.ts`).

## 한계

- 공식 등급 파일의 기준일(2026-04-20) 뒤에 나온 타이어는 없습니다.
- 겨울용 타이어는 공식 자료가 거의 없어 비교에서 뺐습니다.
- AI 답변의 주제는 낱말로 세므로, 돌려 말한 경우를 놓칠 수 있습니다. 낱말 목록은 `/method`에 공개합니다.

## 외부 자료

- 지도 윤곽: [Natural Earth](https://www.naturalearthdata.com/) 1:10m 국가 경계(퍼블릭 도메인)에서 한국만 뽑아 점 수를 줄인 것(`frontend/src/lib/korea.ts`). 지도 위의 건물과 나무는 꾸밈이며 실제 배치가 아닙니다.
- 건물·도로: 부산(서면 일대), 해운대구(해운대 해수욕장 일대), 아산(온양온천역 일대) 사방 약 1km의 건물 바닥 모양, 도로, 공원·숲, 해안선은 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, [ODbL](https://opendatacommons.org/licenses/odbl/) (`frontend/public/city/`). 높이 정보가 없는 건물은 바닥 넓이로 어림한 높이입니다.
- 글꼴: Gothic A1, Barlow Condensed. 둘 다 [SIL Open Font License 1.1](https://openfontlicense.org/). `@fontsource` 패키지에 든 파일을 써서, 빌드할 때 바깥 글꼴 서버에 가지 않습니다. 공유용 그림에는 같은 패키지의 Gothic A1 Bold 조각(한글·라틴)을 한 파일로 합친 `frontend/src/assets/og/GothicA1-Bold.ttf`를 씁니다.
- 3D 차 모델: Khronos glTF Sample Assets의 “Car Concept”. © 2024 Darmstadt Graphics Group GmbH, 모델과 텍스처 Eric Chadwick, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 원본: <https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept>. 고친 점: Khronos 로고가 든 텍스처와 번호판, 실내·엔진 부품을 빼고, 텍스처를 줄이고 Draco로 압축했으며, 화면에서 칠과 조명 재질을 바꿉니다. `frontend/public/models/concept-car.glb`
- 모델 압축 해제기: three.js가 배포하는 Draco 디코더. `frontend/public/draco/`

## AI 도구 사용

주제 선정, 기획, 코드, 문서, 대조표 작성에 AI 코딩 도구(Claude Code)를 썼습니다. 방향과 최종 판단은 사람이 했습니다. AI가 만든 대조표는 틀릴 수 있으므로 표 전체와 잇지 않은 이유를 공개합니다.
