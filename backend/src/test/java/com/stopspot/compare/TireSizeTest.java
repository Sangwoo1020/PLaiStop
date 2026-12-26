package com.stopspot.compare;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class TireSizeTest {

    @ParameterizedTest
    @ValueSource(strings = {
        "225/55R17", "225/55 R17", "225 55 17", "2255517", "225/55ZR17", "225-55-17",
        " 225/55r17 ", "225/55/17", "22555R17", "225 55 R 17", "225/55 ZR 17", "225-55R17"
    })
    void 여러_표기를_같은_규격으로_읽는다(String input) {
        assertThat(TireSize.parse(input)).contains(new TireSize(225, 55, 17));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "타이어", "225/55", "999/55R17", "225/55R99", "223/55R17", "22/55R17"})
    void 규격이_아닌_입력은_읽지_않는다(String input) {
        assertThat(TireSize.parse(input)).isEmpty();
    }

    @org.junit.jupiter.api.Test
    void 표기를_만든다() {
        TireSize size = new TireSize(235, 55, 19);
        assertThat(size.label()).isEqualTo("235/55R19");
        assertThat(size.slug()).isEqualTo("235-55R19");
    }
}
