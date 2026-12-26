package com.stopspot.compare;

import java.util.OptionalInt;

/**
 * 두 젖은 노면 제동력 등급 사이의 제동거리 차이 구간.
 *
 * <p>등급은 제동력 지수 G의 구간이다(승용차용: 1등급 1.55 이상, 2등급 1.40~1.54,
 * 3등급 1.25~1.39, 4등급 1.10~1.24). 제동거리는 G에 반비례한다고 보고, 낮은 등급
 * 타이어의 제동거리가 좋은 등급보다 몇 % 긴지의 최소·최대를 구한다. 등급이 한 점이
 * 아니라 구간이므로 결과도 구간이다.
 */
public record WetGripComparison(int betterGrade, int worseGrade, int minPercent, OptionalInt maxPercent) {

    private static final double[] LOWER = {0, 1.55, 1.40, 1.25, 1.10};
    private static final double[] UPPER = {0, Double.POSITIVE_INFINITY, 1.54, 1.39, 1.24};

    public static WetGripComparison between(int gradeA, int gradeB) {
        check(gradeA);
        check(gradeB);
        int better = Math.min(gradeA, gradeB);
        int worse = Math.max(gradeA, gradeB);
        if (better == worse) {
            return new WetGripComparison(better, worse, 0, OptionalInt.of(0));
        }
        int min = percent(LOWER[better] / UPPER[worse]);
        OptionalInt max = Double.isInfinite(UPPER[better])
                ? OptionalInt.empty()
                : OptionalInt.of(percent(UPPER[better] / LOWER[worse]));
        return new WetGripComparison(better, worse, min, max);
    }

    /** 같은 등급이면 이 자료로는 차이를 말할 수 없다. */
    public boolean sameGrade() {
        return betterGrade == worseGrade;
    }

    private static int percent(double ratio) {
        return (int) Math.round((ratio - 1) * 100);
    }

    private static void check(int grade) {
        if (grade < 1 || grade > 4) {
            throw new IllegalArgumentException("등급은 1~4여야 합니다: " + grade);
        }
    }
}
