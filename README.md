<div align="center">

# PLaiStop

### AI가 추천한 타이어, 빗길에서 어디서 멈출까요

**타이어 옆면의 숫자(예: 225/55R17)를 넣으면, AI가 추천한 타이어를<br>한국에너지공단의 공식 젖은 노면 제동력 등급으로 비교해 보여 주는 서비스**

<br>

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
![three.js](https://img.shields.io/badge/three.js-r188-000000?style=flat-square&logo=threedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?style=flat-square&logo=springboot&logoColor=white)
![Java](https://img.shields.io/badge/Java-25-E76F00?style=flat-square&logo=openjdk&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)

### 🛞 [지금 써 보기 · plaiseries.site](https://plaiseries.site)

<sub>GenRank.com 개발·영상 공모전 2027 · 개발 트랙 출품작 · 출처: GenRank.com</sub>

<br>

[배포 안내](deploy/README.md) · [화면 코드](frontend/src) · [서버 코드](backend/src/main/java/com/stopspot) · [대조표](data/mapping/genrank_tire_to_kea.csv) · [공식 등급 원본](data/kea_tire)

</div>

<br>

<img src="docs/assets/title.jpg" alt="PLaiStop 첫 화면. 비 오는 밤 도로에서 두 차가 멈추는 3D 장면과 규격 입력 칸" width="100%">

<br>

## 💡 어떤 서비스인가

AI에게 타이어를 물으면 "빗길에 강하다"는 말은 자주 나오지만, 그 말을 확인할 수 있는 효율등급은 거의 알려 주지 않습니다.
**PLaiStop 은 AI가 한 말 옆에 한국에너지공단에 등록된 등급을 나란히 놓습니다.**

어느 타이어가 좋은지는 말하지 않습니다. AI가 무엇을 추천했고, 그 타이어의 공식 등급이 몇 등급인지, 두 등급이면 제동거리가 어느 구간만큼 벌어질 수 있는지를 보여 줍니다.

| 🛞 타이어 | 🏅 AI 추천 10위 안 | 💬 AI 답변 | 📍 지역 |
|:---:|:---:|:---:|:---:|
| **78개**<br><sub>GenRank 순위와 공식 등급을 이은 수</sub> | **1·2등급 주력 0개**<br><sub>젖은 노면 제동력 기준</sub> | **36편 중 2편**<br><sub>효율등급을 말한 답변</sub> | **47곳 중 3곳**<br><sub>지역 전문점 답변이 기록된 곳</sub> |

<sub>2026-12-27 주 측정 기준입니다. 화면의 숫자는 매주 데이터에서 다시 계산합니다.</sub>

<br>

## ✨ 무엇을 볼 수 있나

<table>
<tr>
<td width="50%" valign="top">

**🔎 맞춰 보니** · `/`<br>
<sub>젖은 도로 위 등급 차선에 타이어 78개를 AI가 많이 말한 순서대로 세운 3D 그림. 3D를 켤 수 없는 기기에서는 같은 내용의 평면 그림이 나옵니다.</sub>
<img src="docs/assets/gap.jpg" alt="등급 차선 위에 타이어들이 서 있는 3D 그림">

</td>
<td width="50%" valign="top">

**🛞 규격으로 찾기** · `/size/{규격}`<br>
<sub>그 규격으로 나오는 AI 추천 타이어와 등급. 두 개를 골라 비교하거나, 내 타이어 하나만 골라 AI가 가장 많이 말한 타이어와 바로 비교합니다.</sub>
<img src="docs/assets/size.jpg" alt="225/55R17 규격의 타이어 목록과 등급">

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🌧️ 두 타이어 비교** · `/compare/{규격}/{a}-vs-{b}`<br>
<sub>등급 차이를 제동거리 비율 구간으로. 3D 제동 장면, 직접 브레이크를 밟아 보는 장면(반응 시간), 링크를 붙이면 뜨는 결과 그림.</sub>
<img src="docs/assets/compare.jpg" alt="두 타이어의 제동 장면과 거리 비율">

</td>
<td width="50%" valign="top">

**💬 AI가 한 말** · `/question`<br>
<sub>AI 답변이 무엇을 말하고 무엇을 말하지 않았는지를 AI 서비스별, 주제별로 보여 줍니다. 답변 원문도 함께 둡니다.</sub>
<img src="docs/assets/question.jpg" alt="AI 서비스별로 말한 주제를 정리한 화면">

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🗺️ 어디서 교체할까** · `/shops`<br>
<sub>3D 한국 지도에서 지역을 누르면 그 지역으로 다가가고 옆에 AI가 답한 전문점이 나옵니다. 지도는 지역을 고르는 용도이며 순위를 지도에 올리지 않습니다.</sub>
<img src="docs/assets/shops.jpg" alt="부산 서면 일대의 실제 건물 모형과 전문점 목록">

</td>
<td width="50%" valign="top">

**🏙️ 실제 건물 모형** · `/shops/{지역}`<br>
<sub>부산·해운대·아산은 OpenStreetMap 자료로 실제 건물, 도로, 공원, 바다를 세웁니다. 건물 색은 쓰임새에 따라 다릅니다.</sub>
<img src="docs/assets/city.jpg" alt="해운대 해수욕장 일대의 건물과 바다 모형">

</td>
</tr>
</table>

- **🚗 직접 밟아 보기**: 첫 화면과 비교 화면에서 브레이크를 직접 밟아 반응 시간까지 넣은 멈춤 자리를 봅니다.
- **📄 타이어별 화면** (`/tire/{모델}`): 모델의 규격별 등급과, AI가 이 타이어를 말한 질문.
- **📐 근거와 한계** (`/method`): 데이터 출처, 계산 방법, 말할 수 없는 것.
- **📱 휴대폰**: 아래 이동 막대와 세로 구도의 3D 그림. 움직임 줄이기를 켠 기기에는 평면 그림을 보여 줍니다.

<br>

## 📊 이 서비스가 알아낸 것

AI가 가장 많이 말한 타이어 10개 가운데 젖은 노면 1·2등급 제품이 가장 많은 타이어는 **0개**였고, 1등급 제품이 가장 많은 타이어 9개 가운데 AI 추천 순위가 가장 높은 것은 **29위**였습니다(2026-12-27 주 측정, 타이어 78개).

어느 쪽이 틀렸다는 뜻이 아닙니다. AI 추천 순위는 답변에 나온 횟수이고 등급은 시험으로 매긴 값이라, 둘은 서로 다른 것을 잽니다. 앞의 10개가 모두 사계절용이고 사계절용은 여름용보다 젖은 노면 등급이 낮게 나오는 편이므로, 그림은 계절별로 나눠 볼 수 있습니다. 브랜드를 줄 세우는 그림이 아니어서 이름은 점을 고를 때만 보입니다.

<br>

## 🧠 구조

### GenRank 호출은 서버가 주 1회, 화면은 저장한 값만

```mermaid
flowchart LR
    U["방문자<br/>브라우저"] --> F["frontend<br/>Next.js 16 · 서버 렌더링"]
    F -->|화면용 API| B["backend<br/>Spring Boot 4"]
    B --> DB[("PostgreSQL<br/>순위 · 답변 · 등급 · 대조표")]
    G["GenRank.com API v2"] -->|주 1회 동기화| B
    K["한국에너지공단<br/>효율등급 파일"] -->|적재| B
    M["대조표 CSV"] -->|적재| B
    subgraph Browser["브라우저 안"]
      T["three.js<br/>제동 장면 · 발견 그림 · 지도"]
    end
    F --- T
```

| 부분 | 하는 일 |
|---|---|
| 🔄 **동기화** (`backend/…/genrank`) | GenRank 순위, 질문, AI 답변 원문, 지역 목록을 받아 저장합니다. 키는 환경 변수로만 읽고 브라우저로 나가지 않습니다 |
| 🏷️ **공식 등급** (`kea`, `catalog`) | 한국에너지공단 파일과 대조표를 적재하고 조회합니다 |
| 📏 **비교 계산** (`compare`) | 두 등급 구간의 비율에서 제동거리 차이의 최소와 최대를 구합니다 |
| 🗣️ **주제 집계** (`unsaid`) | AI 답변이 말한 주제와 말하지 않은 주제를 낱말로 셉니다 |
| 🖥️ **화면** (`frontend/src`) | 모든 페이지를 서버에서 그리고 페이지마다 제목, 설명, 대표 주소를 둡니다. `sitemap.xml`, `robots.txt` 제공 |

방문자가 늘어도 GenRank 호출은 늘지 않습니다. 주 1회 자동으로 다시 받습니다(`SYNC_WEEKLY_CRON`).

<br>

## 📚 데이터 출처

- **GenRank.com API v2**: AI 추천 순위, 질문, AI 답변 원문, 지역 목록. 화면의 모든 GenRank 데이터에는 "출처: GenRank.com"과 측정 주, 해당 GenRank 페이지 링크를 붙입니다.
- **한국에너지공단 "타이어 에너지소비효율등급 인증 현황"** (공공데이터포털, 2026-04-20 기준): 젖은 노면 제동력 등급, 회전저항 등급. `data/kea_tire/`에 원본 파일이 있습니다.
- **대조표** `data/mapping/genrank_tire_to_kea.csv`: GenRank의 타이어 이름과 공식 파일의 모델명을 하나씩 이은 표입니다. 규칙으로 자동 매칭하지 않고 이름을 읽어 이었으며, 누구나 검증할 수 있게 표 전체를 공개합니다. 잇지 않은 항목과 그 이유도 함께 적혀 있습니다.

<details>
<summary><b>사용한 GenRank API 경로</b></summary>

| 경로 | 쓰임 |
| --- | --- |
| `GET /categories/{key}/rankings` | 타이어(`products-vehicles-tires`), 타이어 전문점(`services-auto-tires`) 주간 순위 |
| `GET /categories/{key}/questions` | 카테고리의 질문 목록(전국, 지역별) |
| `GET /questions/results?slugs=` | 여러 질문의 최신 AI 답변을 한 번에 |
| `GET /questions/{slug}/results` | 특정 주의 답변 |
| `GET /regions` | 지역 목록 |

</details>

<details>
<summary><b>계산 방법</b></summary>

젖은 노면 등급은 제동력 지수의 구간입니다(1등급 1.55 이상, 2등급 1.40~1.54, 3등급 1.25~1.39, 4등급 1.10~1.24). 제동거리가 지수에 반비례한다고 보고 두 등급 구간의 비율에서 최소와 최대를 구합니다. 그래서 결과는 "약 13~40% 길 수 있습니다"처럼 구간으로 나옵니다. 미터는 말하지 않습니다.

AI 추천 순위는 AI가 답변에서 언급한 기록이며, 품질이나 판매 순위가 아닙니다. 자세한 내용은 `/method` 화면에 있습니다.

</details>

<br>

## 🚀 실행하기

**써 보기만 하려면**: [plaiseries.site](https://plaiseries.site) 에 들어가면 됩니다.

**로컬 개발**에 필요한 것: Java 25, Node.js 20.9 이상, PostgreSQL.

```bash
# 1) 데이터베이스와 계정을 만들고, 저장소 루트에 .env 를 둡니다
#    GENRANK_API_KEY=발급받은 키
#    DATABASE_URL=jdbc:postgresql://localhost:5432/stopspot
#    DATABASE_USER=stopspot
#    DATABASE_PASSWORD=비밀번호

# 2) 데이터 넣기 (표는 첫 실행 때 Flyway 가 만듭니다)
cd backend
set -a && . ../.env && set +a
./gradlew bootRun --args='--load'            # 공식 등급과 대조표
./gradlew bootRun --args='--sync'            # GenRank 순위, 질문, 답변
./gradlew bootRun --args='--sync-regions=8'  # 지역 타이어 전문점 답변(8곳씩)

# 3) 백엔드 (8080)
./gradlew bootRun

# 4) 프런트
cd frontend && npm install
BACKEND_URL=http://localhost:8080 npm run dev
```

**배포**: Mac 에서 `./deploy/build.sh` 로 만들고, 서버에 올려 `docker compose up -d --build` 합니다. 순서는 [deploy/README.md](deploy/README.md) 에 있습니다.

> 확인: `cd backend && ./gradlew test` · `cd frontend && npm run lint && npm run build`

<details>
<summary><b>환경 변수</b></summary>

| 이름 | 어디서 | 설명 |
| --- | --- | --- |
| `GENRANK_API_KEY` | 백엔드 | GenRank API 키. 서버에서만 사용 |
| `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD` | 백엔드 | PostgreSQL 접속 |
| `GENRANK_MIN_INTERVAL_MS` | 백엔드 | GenRank 호출 사이 간격(기본 3500) |
| `SYNC_WEEKLY_CRON`, `SYNC_REGIONS_CRON` | 백엔드 | 자동 갱신 시각. 비우면 꺼짐. 예: `0 0 7 * * MON` |
| `BACKEND_URL` | 프런트(서버) | 백엔드 주소 |
| `NEXT_PUBLIC_SITE_URL` | 프런트 | 배포 주소(대표 주소, 사이트맵에 사용) |

</details>

<details>
<summary><b>폴더 구성</b></summary>

```
backend/src/main/java/com/stopspot/
  genrank/     GenRank 동기화
  kea/ · load/ 공식 등급과 대조표 적재
  catalog/     대조표 적재와 조회
  compare/     등급 비교 계산
  unsaid/      AI 답변 주제 집계
  web/         화면용 API
frontend/src/
  app/         페이지(/, /size, /compare, /tire, /question, /shops, /method)
  components/  3D 제동 장면 · 발견 그림 · 지도 · 건물 모형
  lib/         백엔드 호출, 한국 지도 윤곽
frontend/public/
  city/        세 지역의 건물·도로·녹지·물 자료(OpenStreetMap)
  models/      3D 차 모델
data/
  kea_tire/    공식 등급 원본
  mapping/     대조표
```

</details>

<br>

## ⚠️ 알아둘 점

- 공식 등급 파일의 기준일(2026-04-20) 뒤에 나온 타이어는 없습니다.
- 겨울용 타이어는 공식 자료가 거의 없어 비교에서 뺐습니다.
- AI 답변의 주제는 낱말로 세므로, 돌려 말한 경우를 놓칠 수 있습니다. 낱말 목록은 `/method`에 공개합니다.
- 전국 지도 위의 건물과 나무는 꾸밈이며 실제 배치가 아닙니다. 세 지역의 건물 모형도 높이 정보가 없는 건물은 바닥 넓이로 어림한 높이입니다.
- GenRank 호출이 실패하면 세 번까지 다시 시도하고, 그래도 안 되면 지난번에 저장한 값을 그대로 보여 줍니다. 백엔드에 닿지 못하면 "지금 자료를 불러오지 못했습니다"를 보여 줍니다.
- 읽을 수 없는 규격을 넣으면 예시와 함께 다시 입력받습니다. 없는 타이어·질문·지역 주소에는 404를 돌려줍니다(`frontend/src/proxy.ts`).

<br>

## 🙏 출처

- 지도 윤곽: [Natural Earth](https://www.naturalearthdata.com/) 1:10m 국가 경계(퍼블릭 도메인)에서 한국만 뽑아 점 수를 줄인 것(`frontend/src/lib/korea.ts`). 지도 위의 건물과 나무는 꾸밈이며 실제 배치가 아닙니다.
- 건물·도로: 부산(서면 일대), 해운대구(해운대 해수욕장 일대), 아산(온양온천역 일대) 사방 약 1km의 건물 바닥 모양, 도로, 공원·숲, 해안선은 © [OpenStreetMap](https://www.openstreetmap.org/copyright) 기여자, [ODbL](https://opendatacommons.org/licenses/odbl/) (`frontend/public/city/`). 높이 정보가 없는 건물은 바닥 넓이로 어림한 높이입니다.
- 글꼴: Gothic A1, Barlow Condensed. 둘 다 [SIL Open Font License 1.1](https://openfontlicense.org/). `@fontsource` 패키지에 든 파일을 써서, 빌드할 때 바깥 글꼴 서버에 가지 않습니다. 공유용 그림에는 같은 패키지의 Gothic A1 Bold 조각(한글·라틴)을 한 파일로 합친 `frontend/src/assets/og/GothicA1-Bold.ttf`를 씁니다.
- 3D 차 모델: Khronos glTF Sample Assets의 “Car Concept”. © 2024 Darmstadt Graphics Group GmbH, 모델과 텍스처 Eric Chadwick, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 원본: <https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept>. 고친 점: Khronos 로고가 든 텍스처와 번호판, 실내·엔진 부품을 빼고, 텍스처를 줄이고 Draco로 압축했으며, 화면에서 칠과 조명 재질을 바꿉니다. `frontend/public/models/concept-car.glb`
- 모델 압축 해제기: three.js가 배포하는 Draco 디코더. `frontend/public/draco/`
- **AI 활용**: 주제 선정, 기획, 코드, 문서, 대조표 작성에 AI 코딩 도구(Claude Code)를 썼습니다. 방향과 최종 판단은 사람이 했습니다. AI가 만든 대조표는 틀릴 수 있으므로 표 전체와 잇지 않은 이유를 공개합니다.

<br>

<div align="center">
<sub>AI가 한 말 옆에, 확인할 수 있는 등급을.</sub>
<br><br>
<b>PL<span>ai</span>Stop</b> · GenRank.com 개발·영상 공모전 2027
</div>
