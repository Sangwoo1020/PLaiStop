package com.stopspot.kea;

import com.stopspot.compare.TireSize;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 공식 등급 파일의 "타이어제원" 한 칸. 예: "225/45RF17 91W(1007905)", "HL 285/45R21 113Y".
 * 규격 뒤의 하중지수와 속도기호는 없을 수도 있다.
 */
public record KeaSpec(TireSize size, String loadIndex, String speedSymbol) {

    private static final Pattern SPEC = Pattern.compile(
            "(\\d{3})\\s?/\\s?(\\d{2})\\s?Z?R\\s?F?\\s?(\\d{2})(?!\\.)(?:\\s*(\\d{2,3})(?:/\\d{2,3})?\\s*([A-Z]))?");

    public static Optional<KeaSpec> parse(String raw) {
        if (raw == null) {
            return Optional.empty();
        }
        Matcher m = SPEC.matcher(raw.toUpperCase(Locale.ROOT));
        if (!m.find()) {
            return Optional.empty();
        }
        TireSize size = new TireSize(
                Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3)));
        return Optional.of(new KeaSpec(size, m.group(4), m.group(5)));
    }

    /** 모델명 대조에 쓰는 열쇠: 영문 대문자와 숫자만 남긴다. 대조표 CSV와 같은 규칙. */
    public static String modelKey(String modelName) {
        return modelName.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }
}
