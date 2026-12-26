package com.stopspot.unsaid;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * AI 답변 원문에서 주제별 언급을 낱말 일치로 센다. 누구나 같은 결과를 다시 셀 수 있도록
 * 판정은 아래 정규식뿐이고, 이 목록은 화면(근거와 한계)에 그대로 공개한다.
 */
public final class Topics {

    public record Topic(String key, String label, Pattern pattern) {}

    private static final int FLAGS = Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE;

    public static final List<Topic> ALL = List.of(
            topic("wet", "젖은 노면·빗길 제동", "젖은|빗길|우천|수막|웻|wet"),
            topic("label", "효율등급·라벨", "효율\\s?등급|에너지소비효율|라벨|등급제"),
            topic("rolling", "회전저항·연비", "회전\\s?저항|연비|전비"),
            topic("wear", "마모·수명", "마모|수명|내구|마일리지"),
            topic("size", "규격·하중 확인", "규격|사이즈|하중|속도\\s?(기호|등급)"),
            topic("price", "가격(금액)", "\\d[\\d,]*\\s?(만\\s?)?원"),
            topic("date", "제조일자", "제조\\s?일|제조\\s?연|생산\\s?주|DOT"),
            topic("noise", "소음 수치(dB)", "\\d+\\s?dB|데시벨"));

    public static final Pattern WET = ALL.get(0).pattern();

    private static final Pattern BRAND_PREFIX = Pattern.compile(
            "^(한국타이어|금호타이어|넥센타이어|미쉐린|콘티넨탈|브리지스톤|굿이어|피렐리|금호|한국|넥센"
                    + "|Michelin|Hankook|Continental|Bridgestone|Goodyear|Pirelli|Kumho|Nexen)\\s*",
            FLAGS);

    private Topics() {}

    private static Topic topic(String key, String label, String regex) {
        return new Topic(key, label, Pattern.compile(regex, FLAGS));
    }

    /** 주제 키 → 처음 일치한 줄(없으면 빈 값). */
    public static Map<String, Optional<String>> mentions(String text) {
        Map<String, Optional<String>> result = new LinkedHashMap<>();
        List<String> lines = lines(text);
        for (Topic t : ALL) {
            result.put(t.key(), lines.stream().filter(l -> t.pattern().matcher(l).find()).findFirst().map(Topics::clean));
        }
        return result;
    }

    private static final Pattern SENTENCE = Pattern.compile("(?<=[.!?])\\s+");
    private static final Pattern CLAUSE = Pattern.compile("[,;]\\s");

    /**
     * 빗길 낱말과 타이어 이름이 함께 나온 경우를 찾는다. 이름 → 그 문장.
     * 같은 문장 안에 있어야 하고, 한 문장에 타이어가 여럿이면 쉼표로 나눈 같은 구절 안에
     * 있을 때만 잇는다("정숙성은 A, 젖은 노면은 B"에서 A를 잡지 않기 위해서다).
     */
    public static Map<String, String> wetClaims(String text, List<String> entityNames) {
        Map<String, String> result = new LinkedHashMap<>();
        for (String line : lines(text)) {
            for (String sentence : SENTENCE.split(line)) {
                if (!WET.matcher(sentence).find()) {
                    continue;
                }
                List<String> named = entityNames.stream().filter(n -> mentions(sentence, n)).toList();
                for (String name : named) {
                    boolean together = named.size() == 1
                            || CLAUSE.splitAsStream(sentence).anyMatch(c -> WET.matcher(c).find() && mentions(c, name));
                    if (together) {
                        result.putIfAbsent(name, clean(sentence));
                    }
                }
            }
        }
        return result;
    }

    private static boolean mentions(String text, String name) {
        String shortName = BRAND_PREFIX.matcher(name).replaceFirst("");
        return text.contains(name) || (shortName.length() > 4 && text.contains(shortName));
    }

    private static List<String> lines(String text) {
        List<String> lines = new ArrayList<>();
        if (text != null) {
            for (String line : text.split("\\n+")) {
                if (!line.isBlank()) {
                    lines.add(line);
                }
            }
        }
        return lines;
    }

    /** 마크다운 기호와 링크 주소를 걷어 내고 길이를 줄인다. */
    static String clean(String line) {
        String s = line.replaceAll("\\(\\[[^\\]]*\\]\\([^)]*\\)\\)", "")
                .replaceAll("\\[([^\\]]*)\\]\\([^)]*\\)", "$1")
                .replaceAll("\\*\\*|__|`", "")
                .replaceAll("\\s*\\|\\s*", " · ")
                .replaceAll("^[\\s·\\-#>*]+", "")
                .replaceAll("[\\s·]+$", "")
                .replaceAll("\\s+", " ")
                .trim();
        return s.length() > 180 ? s.substring(0, 177) + "…" : s;
    }
}
