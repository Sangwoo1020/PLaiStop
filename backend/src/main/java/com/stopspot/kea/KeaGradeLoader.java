package com.stopspot.kea;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.Charset;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Date;
import java.sql.Types;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 한국에너지공단 타이어 에너지소비효율등급 인증 현황(공공데이터포털 15045272)을 kea_grade에 넣는다.
 * 파일은 CP949이고 승용차용만 쓴다. 매번 전부 지우고 다시 넣는다.
 */
@Component
public class KeaGradeLoader {

    private static final Charset CP949 = Charset.forName("MS949");
    private static final String PASSENGER = "승용차";

    private final JdbcTemplate jdbc;

    public KeaGradeLoader(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Result(int read, int passenger, int inserted, int sizeUnreadable) {}

    @Transactional
    public Result load(Path csv) throws IOException {
        List<Object[]> batch = new ArrayList<>();
        int read = 0;
        int passenger = 0;
        int unreadable = 0;
        CSVFormat format = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true).get();
        try (Reader in = Files.newBufferedReader(csv, CP949); CSVParser parser = format.parse(in)) {
            for (CSVRecord r : parser) {
                read++;
                if (!PASSENGER.equals(r.get("타이어종류").trim())) {
                    continue;
                }
                passenger++;
                String model = r.get("모델명").trim();
                String sizeRaw = r.get("타이어제원").trim();
                Optional<KeaSpec> spec = KeaSpec.parse(sizeRaw);
                if (spec.isEmpty()) {
                    unreadable++;
                }
                batch.add(new Object[] {
                    r.get("회사명").trim(),
                    blankToNull(r.get("원제조사")),
                    model,
                    KeaSpec.modelKey(model),
                    sizeRaw,
                    spec.map(s -> s.size().label()).orElse(null),
                    spec.map(s -> s.size().width()).orElse(null),
                    spec.map(s -> s.size().aspect()).orElse(null),
                    spec.map(s -> s.size().rim()).orElse(null),
                    spec.map(KeaSpec::loadIndex).orElse(null),
                    spec.map(KeaSpec::speedSymbol).orElse(null),
                    grade(r.get("회전저항등급")),
                    grade(r.get("젖은노면등급")),
                    date(r.get("최종변경일"))
                });
            }
        }
        jdbc.update("truncate table kea_grade restart identity");
        int[] types = {
            Types.VARCHAR, Types.VARCHAR, Types.VARCHAR, Types.VARCHAR, Types.VARCHAR, Types.VARCHAR,
            Types.INTEGER, Types.INTEGER, Types.INTEGER, Types.VARCHAR, Types.VARCHAR,
            Types.INTEGER, Types.INTEGER, Types.DATE
        };
        jdbc.batchUpdate(
                """
                insert into kea_grade (company, maker, model_raw, model_key, size_raw, size, width, aspect, rim,
                                       load_index, speed_symbol, rr_grade, wet_grade, changed_on)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                batch,
                types);
        return new Result(read, passenger, batch.size(), unreadable);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static Integer grade(String s) {
        String t = s == null ? "" : s.trim();
        return t.matches("[1-5]") ? Integer.valueOf(t) : null;
    }

    private static Date date(String s) {
        try {
            return Date.valueOf(LocalDate.parse(s.trim()));
        } catch (RuntimeException e) {
            return null;
        }
    }
}
