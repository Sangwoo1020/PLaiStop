package com.stopspot.kea;

import static org.assertj.core.api.Assertions.assertThat;

import com.stopspot.compare.TireSize;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class KeaSpecTest {

    @ParameterizedTest
    @CsvSource({
        "215/50ZR17 95W, 215/50R17, 95, W",
        "285/45R21 113Y, 285/45R21, 113, Y",
        "275/35R23 104Y(0317391), 275/35R23, 104, Y",
        "225/45RF17 91W(1007905), 225/45R17, 91, W",
        "275/40ZRF19 101Y(9UM4 00A), 275/40R19, 101, Y",
        "HL 285/45R21 113Y, 285/45R21, 113, Y",
        "P235/55R19 101H, 235/55R19, 101, H",
        "245 /45R18 100W(1YC MDL034 0521), 245/45R18, 100, W",
        "215/70R16 108/106T(2153272), 215/70R16, 108, T",
    })
    void 제원에서_규격과_하중지수와_속도기호를_읽는다(String raw, String size, String load, String speed) {
        KeaSpec spec = KeaSpec.parse(raw).orElseThrow();
        assertThat(spec.size().label()).isEqualTo(size);
        assertThat(spec.loadIndex()).isEqualTo(load);
        assertThat(spec.speedSymbol()).isEqualTo(speed);
    }

    @Test
    void 하중지수가_없어도_규격은_읽는다() {
        assertThat(KeaSpec.parse("225/55R17")).contains(new KeaSpec(new TireSize(225, 55, 17), null, null));
    }

    @Test
    void 트럭용_표기는_읽지_않는다() {
        assertThat(KeaSpec.parse("12/R22.5 152/149K")).isEmpty();
        assertThat(KeaSpec.parse("245/70R19.5 136/134L")).isEmpty();
    }

    @Test
    void 모델_열쇠는_영문_대문자와_숫자만_남긴다() {
        assertThat(KeaSpec.modelKey("DynapRo HPX / RA43")).isEqualTo("DYNAPROHPXRA43");
        assertThat(KeaSpec.modelKey("N\"FERA SUPREME")).isEqualTo("NFERASUPREME");
    }
}
