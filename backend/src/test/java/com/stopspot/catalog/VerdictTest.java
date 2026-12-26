package com.stopspot.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class VerdictTest {

    private static Map<String, Object> tire(String slug, Integer... grades) {
        return Map.of("slug", slug, "wetGrades", List.of(grades));
    }

    @Test
    void 등급이_하나씩이면_등급_쌍의_구간() {
        var v = Catalog.verdict(tire("a", 2), tire("b", 4));
        assertThat(v).containsEntry("kind", "different").containsEntry("better", "a")
                .containsEntry("minPercent", 13).containsEntry("maxPercent", 40);
    }

    @Test
    void 한쪽에_등급이_여럿이면_가장_넓은_구간() {
        // a는 2~3등급, b는 4등급: 최소는 3등급 대 4등급, 최대는 2등급 대 4등급
        var v = Catalog.verdict(tire("b", 4), tire("a", 2, 3));
        assertThat(v).containsEntry("better", "a").containsEntry("minPercent", 1).containsEntry("maxPercent", 40);
    }

    @Test
    void 등급_범위가_겹치면_우열을_말하지_않는다() {
        assertThat(Catalog.verdict(tire("a", 2, 3), tire("b", 3))).containsEntry("kind", "overlap");
    }

    @Test
    void 같은_등급() {
        assertThat(Catalog.verdict(tire("a", 3), tire("b", 3))).containsEntry("kind", "same");
    }

    @Test
    void 일등급은_최대가_없다() {
        var v = Catalog.verdict(tire("a", 1), tire("b", 3));
        assertThat(v).containsEntry("minPercent", 12);
        assertThat(v.get("maxPercent")).isNull();
    }
}
