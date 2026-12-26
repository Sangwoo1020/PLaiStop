package com.stopspot.catalog;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.stopspot.compare.TireSize;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** 한 규격으로 나오는 AI 추천 타이어(대조표에 있는 모델)와 공식 등급. */
@Repository
public class SizeQuery {

    /** 같은 모델·규격이라도 하중지수·속도기호에 따라 등급이 다를 수 있어 종류별로 나눈다. */
    public record Variant(String loadIndex, String speedSymbol, Integer wetGrade, Integer rollingGrade) {}

    public record TireAtSize(String slug, String name, String maker, String season, List<Variant> variants) {

        /** 이 규격에서 이 모델이 가진 젖은 노면 등급(좋은 순). 보통 하나, 드물게 둘. */
        @JsonProperty
        public List<Integer> wetGrades() {
            return variants.stream().map(Variant::wetGrade).filter(g -> g != null).distinct().sorted().toList();
        }
    }

    private final JdbcTemplate jdbc;

    public SizeQuery(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<TireAtSize> tiresAt(TireSize size) {
        Map<String, TireAtSize> bySlug = new LinkedHashMap<>();
        jdbc.query(
                """
                select distinct m.slug, m.name_ko, m.maker, m.season,
                       g.load_index, g.speed_symbol, g.wet_grade, g.rr_grade
                from kea_grade g
                join tire_model_alias a on a.source = 'kea' and a.source_key = g.model_key
                join tire_model m on m.id = a.tire_model_id
                where g.size = ?
                order by m.name_ko, g.wet_grade, g.load_index, g.speed_symbol
                """,
                rs -> {
                    TireAtSize tire = bySlug.computeIfAbsent(
                            rs.getString("slug"),
                            slug -> new TireAtSize(
                                    slug, getString(rs, "name_ko"), getString(rs, "maker"),
                                    getString(rs, "season"), new ArrayList<>()));
                    tire.variants().add(new Variant(
                            rs.getString("load_index"), rs.getString("speed_symbol"),
                            (Integer) rs.getObject("wet_grade"), (Integer) rs.getObject("rr_grade")));
                },
                size.label());
        return List.copyOf(bySlug.values());
    }

    /** 자료가 있는 규격과 그 규격으로 나오는 모델 수. 모델이 많은 순. */
    public record SizeCount(String size, int models) {}

    public List<SizeCount> sizes() {
        return jdbc.query(
                """
                select g.size, count(distinct a.tire_model_id) as models
                from kea_grade g
                join tire_model_alias a on a.source = 'kea' and a.source_key = g.model_key
                where g.size is not null
                group by g.size
                order by models desc, g.size
                """,
                (rs, i) -> new SizeCount(rs.getString("size"), rs.getInt("models")));
    }

    private static String getString(java.sql.ResultSet rs, String column) {
        try {
            return rs.getString(column);
        } catch (java.sql.SQLException e) {
            throw new IllegalStateException(e);
        }
    }
}
