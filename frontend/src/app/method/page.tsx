import type { Metadata } from "next";
import { getMeta } from "@/lib/api";
import { genrank, weekText } from "@/lib/format";
import { SITE } from "@/lib/site";

export const instant = false;

export const metadata: Metadata = {
  title: "근거와 한계",
  description: "데이터 출처, 등급 기준, 제동거리 차이를 계산한 방법, AI 답변을 센 방법과 이 서비스가 말할 수 없는 것.",
  alternates: { canonical: "/method" },
};

export default async function Method() {
  const meta = await getMeta().catch(() => null);
  return (
    <>
      <h1>근거와 한계</h1>
      <p className="lead">숫자가 어디서 왔고, 어디까지 말할 수 있는지 적습니다.</p>

      <h2>데이터 출처</h2>
      <ul>
        <li>
          AI 추천 순위, 질문, AI 답변 원문, 지역별 타이어 전문점: <a href={genrank.home}>GenRank.com</a>의 주간 측정값.
          {meta?.week ? ` 지금 보여 주는 값은 ${weekText(meta.week)} 측정입니다.` : ""} 매주 한 번 받아 저장해 두고 씁니다.
        </li>
        <li>
          젖은 노면 제동력 등급과 회전저항 등급: 한국에너지공단이 공공데이터포털에 공개한 “타이어 에너지소비효율등급 인증 현황”
          ({SITE.keaAsOf} 기준, 승용차용 23,124개 제품). 그 뒤에 나온 타이어는 들어 있지 않습니다.
        </li>
      </ul>

      <h2>AI 추천 타이어와 공식 등급을 이은 방법</h2>
      <p>
        GenRank.com의 타이어 이름과 공식 파일의 모델명은 표기가 다릅니다(예: “한국타이어 다이나프로 HPX”와 “DynapRo HPX / RA43”).
        자동 규칙 대신 이름을 하나씩 읽어 이은 대조표를 만들었고, 저장소의 <code>data/mapping/genrank_tire_to_kea.csv</code>에 공개합니다.
        {meta ? ` 지금 ${meta.models}개 모델, ${meta.sizes}개 규격이 이어져 있습니다.` : ""} 브랜드 이름만 있는 항목, 판매점, 겨울용 타이어(공식
        자료가 거의 없음), 국내 미등록 모델은 잇지 않았습니다.
      </p>

      <h2>제동거리 차이를 계산한 방법</h2>
      <p>
        등급은 제동력 지수의 구간입니다. 타이어 제조사들의 등급제 안내에 따르면 승용차용은 1등급 1.55 이상, 2등급 1.40~1.54,
        3등급 1.25~1.39, 4등급 1.10~1.24입니다. 제동거리가 지수에 반비례한다고 보고 두 등급 구간의 비율에서 최소와 최대를
        구했습니다. 등급이 한 점이 아니므로 결과도 구간으로 보여 줍니다.
      </p>
      <p>
        같은 모델, 같은 규격이라도 하중지수, 속도기호, 제품 코드에 따라 등급이 다르게 등록된 경우가 있습니다. 그때는 “2~3등급”처럼
        범위로 적고, 비교는 가장 넓은 구간으로 계산합니다. 두 타이어의 범위가 겹치면 어느 쪽이 나은지 말하지 않습니다.
      </p>

      <h2>AI 답변을 센 방법</h2>
      <p>
        답변 원문에 아래 낱말이 있으면 그 주제를 “말했다”고 셉니다. 뜻을 해석하지 않고 낱말만 보므로 누구나 같은 결과를 다시 셀 수
        있습니다. 대신 돌려 말한 경우는 놓칠 수 있습니다.
      </p>
      {meta ? (
        <table>
          <thead>
            <tr><th>주제</th><th>찾는 낱말(정규식)</th></tr>
          </thead>
          <tbody>
            {meta.topics.items.map((t) => (
              <tr key={t.key}>
                <td>{t.label}</td>
                <td><code>{t.pattern}</code></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <p>
        “AI가 빗길을 말하며 부른 타이어”는 한 문장 안에 빗길 낱말과 타이어 이름이 함께 있을 때만 셉니다. 한 문장에 타이어가 여럿이면
        쉼표로 나눈 같은 구절 안에 있을 때만 잇습니다.
      </p>

      <h2>말할 수 없는 것</h2>
      <ul>
        <li>실제 제동거리. 속도, 노면, 마모, 공기압에 따라 달라지며 이 서비스는 미터를 말하지 않습니다.</li>
        <li>같은 등급 안의 차이.</li>
        <li>어느 타이어가 좋은지. 젖은 노면 등급은 여러 성능 가운데 하나이고, 사계절용과 여름용은 쓰임이 다릅니다.</li>
        <li>AI 추천 순위의 뜻. 순위는 AI가 답변에서 언급한 기록이며, 품질이나 판매 순위가 아닙니다.</li>
      </ul>

      <h2>3D 장면</h2>
      <p>
        제동 장면의 차는 Khronos glTF 샘플의 “Car Concept” 모델(© 2024 Darmstadt Graphics Group GmbH, 모델과 텍스처 Eric
        Chadwick, CC BY 4.0)을 고쳐 쓴 것입니다. 실제로 파는 차가 아닌 가상의 차이고, 로고와 실내를 빼고 칠을 바꿨습니다. 장면의
        차종은 타이어 등급과 관계가 없고, 두 차는 색만 다른 같은 차입니다. 길이는 비율만 나타냅니다.
      </p>

      <h2>만든 방법</h2>
      <p>
        기획, 코드, 문서, 대조표 작성에 AI 코딩 도구(Claude Code)를 썼고, 방향과 최종 판단은 사람이 했습니다. 대조표는 틀릴 수
        있으므로 표 전체를 저장소에 공개합니다.
      </p>
    </>
  );
}
