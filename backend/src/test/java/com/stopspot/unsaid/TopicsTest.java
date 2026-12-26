package com.stopspot.unsaid;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class TopicsTest {

    private static final String ANSWER = """
            ## 추천
            - **한국타이어 다이나프로 HPX** | 긴 마일리지, 빗길 제동력 | 약 14~18만 원대
            - 금호 솔루스 TA21: 조용하고 승차감이 좋습니다. ([kumho.co.kr](https://kumho.co.kr/x))

            구매 전 차량 규격을 꼭 확인하세요.
            """;

    @Test
    void 주제별_언급을_낱말로_판정한다() {
        var m = Topics.mentions(ANSWER);
        assertThat(m.get("wet")).isPresent();
        assertThat(m.get("price")).isPresent();
        assertThat(m.get("size")).isPresent();
        assertThat(m.get("wear")).isPresent();
        assertThat(m.get("label")).isEmpty();
        assertThat(m.get("date")).isEmpty();
        assertThat(m.get("noise")).isEmpty();
    }

    @Test
    void 빗길과_같은_줄에_나온_타이어만_잡는다() {
        Map<String, String> claims =
                Topics.wetClaims(ANSWER, List.of("한국타이어 다이나프로 HPX", "금호타이어 솔루스 TA21"));
        assertThat(claims).containsOnlyKeys("한국타이어 다이나프로 HPX");
        assertThat(claims.get("한국타이어 다이나프로 HPX"))
                .isEqualTo("한국타이어 다이나프로 HPX · 긴 마일리지, 빗길 제동력 · 약 14~18만 원대");
    }

    @Test
    void 상표를_뺀_이름으로도_찾는다() {
        assertThat(Topics.wetClaims("젖은 노면에서는 다이나프로 HPX가 무난합니다.", List.of("한국타이어 다이나프로 HPX")))
                .hasSize(1);
    }

    @Test
    void 한_줄에_타이어가_여럿이면_같은_구절에_있을_때만_잇는다() {
        String line = "정숙성을 중시한다면 미쉐린 프라이머시 AS, 젖은 노면 성능을 중시한다면 콘티넨탈 DWS06 플러스, "
                + "예산을 고려한다면 넥센 엔페라 RU5를 살펴볼 만해요.";
        assertThat(Topics.wetClaims(line, List.of("미쉐린 프라이머시 AS", "콘티넨탈 DWS06 플러스", "넥센 엔페라 RU5")))
                .containsOnlyKeys("콘티넨탈 DWS06 플러스");
    }

    @Test
    void 다른_문장의_빗길_언급은_잇지_않는다() {
        String line = "전기차용으로는 금호 이노뷔 슈퍼마일 VX51을 추천해요. 다른 제품은 젖은 노면 제동력이 3등급입니다.";
        assertThat(Topics.wetClaims(line, List.of("금호 이노뷔 슈퍼마일 VX51"))).isEmpty();
    }

    @Test
    void 인용에서_마크다운과_링크_주소를_걷어_낸다() {
        assertThat(Topics.clean("- **A**는 좋습니다. ([site](https://example.com/a))")).isEqualTo("A는 좋습니다.");
    }

    @Test
    void 주차장은_제조일자가_아니다() {
        assertThat(Topics.mentions("주차 공간이 넓은 매장").get("date")).isEmpty();
    }
}
