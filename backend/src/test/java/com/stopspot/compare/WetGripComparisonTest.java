package com.stopspot.compare;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.OptionalInt;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class WetGripComparisonTest {

    @ParameterizedTest
    @CsvSource({"2,3,1,23", "2,4,13,40", "3,4,1,26"})
    void 이웃하거나_떨어진_등급의_구간(int a, int b, int min, int max) {
        WetGripComparison c = WetGripComparison.between(a, b);
        assertThat(c.minPercent()).isEqualTo(min);
        assertThat(c.maxPercent()).isEqualTo(OptionalInt.of(max));
    }

    @ParameterizedTest
    @CsvSource({"1,2,1", "1,3,12", "1,4,25"})
    void 일등급은_상한이_없어_최대를_정하지_않는다(int a, int b, int min) {
        WetGripComparison c = WetGripComparison.between(a, b);
        assertThat(c.minPercent()).isEqualTo(min);
        assertThat(c.maxPercent()).isEmpty();
    }

    @Test
    void 순서를_바꿔도_결과가_같다() {
        assertThat(WetGripComparison.between(4, 2)).isEqualTo(WetGripComparison.between(2, 4));
    }

    @Test
    void 같은_등급은_차이를_말하지_않는다() {
        assertThat(WetGripComparison.between(3, 3).sameGrade()).isTrue();
    }

    @Test
    void 등급_범위를_벗어나면_거부한다() {
        assertThatThrownBy(() -> WetGripComparison.between(0, 3)).isInstanceOf(IllegalArgumentException.class);
    }
}
