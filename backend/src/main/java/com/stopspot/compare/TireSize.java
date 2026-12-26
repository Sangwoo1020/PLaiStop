package com.stopspot.compare;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 타이어 규격(단면폭/편평비R림지름). 예: 225/55R17 */
public record TireSize(int width, int aspect, int rim) {

    private static final Pattern SEPARATED =
            Pattern.compile("^(\\d{3})[\\s/\\-]+(\\d{2})[\\s/\\-]*Z?R?[\\s/\\-]*(\\d{2})$");
    private static final Pattern COMPACT = Pattern.compile("^(\\d{3})(\\d{2})Z?R?(\\d{2})$");

    /** 사람이 적는 여러 표기를 읽는다. 읽을 수 없으면 빈 값. */
    public static Optional<TireSize> parse(String input) {
        if (input == null) {
            return Optional.empty();
        }
        String s = input.trim().toUpperCase();
        for (Pattern p : new Pattern[] {SEPARATED, COMPACT}) {
            Matcher m = p.matcher(s);
            if (m.matches()) {
                TireSize size = new TireSize(
                        Integer.parseInt(m.group(1)),
                        Integer.parseInt(m.group(2)),
                        Integer.parseInt(m.group(3)));
                return size.plausible() ? Optional.of(size) : Optional.empty();
            }
        }
        return Optional.empty();
    }

    private boolean plausible() {
        return width >= 125 && width <= 355 && width % 5 == 0
                && aspect >= 20 && aspect <= 85 && aspect % 5 == 0
                && rim >= 12 && rim <= 24;
    }

    /** 화면과 DB에서 쓰는 표기. */
    public String label() {
        return width + "/" + aspect + "R" + rim;
    }

    /** 주소에 쓰는 표기. */
    public String slug() {
        return width + "-" + aspect + "R" + rim;
    }
}
