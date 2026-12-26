package com.stopspot.catalog;

import com.stopspot.compare.TireSize;
import com.stopspot.compare.WetGripComparison;
import com.stopspot.unsaid.Topics;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/** 화면이 쓰는 조회. 모든 응답에 측정 주와 GenRank 항목 slug를 넣어 화면이 출처 링크를 만들 수 있게 한다. */
@Service
public class Catalog {

    public static final String KEA_AS_OF = "2026-04-20";
    private static final String TIRES = "products-vehicles-tires";
    private static final String SHOPS = "services-auto-tires";

    private final Db db;

    public Catalog(Db db) {
        this.db = db;
    }

    // ---------- 공통 ----------

    public Map<String, Object> meta() {
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("keaAsOf", KEA_AS_OF);
        meta.putAll(db.row(
                """
                select (select max(week_start) from ranking_snapshot where category_key = ?) as "week",
                       (select count(*) from tire_model) as "models",
                       (select count(distinct size) from kea_grade g
                          join tire_model_alias a on a.source = 'kea' and a.source_key = g.model_key) as "sizes",
                       (select max(finished_at) from sync_run where status = 'ok') as "syncedAt"
                """,
                TIRES));
        meta.put("topics", topicTotals(null));
        meta.put("top", db.row(
                """
                select m.slug as "slug", m.name_ko as "name", r.rank as "rank", r.genrank_slug as "genrankSlug",
                       w.g1 as "g1", w.g2 as "g2", w.g3 as "g3", w.g4 as "g4", w.total as "total"
                from model_rank r join tire_model m on m.id = r.tire_model_id
                join model_wet_counts w on w.tire_model_id = m.id
                order by r.rank limit 1
                """));
        return meta;
    }

    // ---------- 규격 ----------

    /** 한 규격으로 나오는 모델. 같은 모델에 등급이 여럿이면 wetGrades에 좋은 순으로 모두 담긴다. */
    public List<Map<String, Object>> tiresAt(TireSize size) {
        return db.rows(
                """
                select m.slug as "slug", m.name_ko as "name", m.maker as "maker", m.season as "season",
                       array_agg(distinct g.wet_grade order by g.wet_grade)
                           filter (where g.wet_grade is not null) as "wetGrades",
                       array_agg(distinct g.rr_grade order by g.rr_grade)
                           filter (where g.rr_grade is not null) as "rollingGrades",
                       count(*) as "products",
                       r.rank as "rank", r.genrank_slug as "genrankSlug", r.week_start as "week"
                from kea_grade g
                join tire_model_alias a on a.source = 'kea' and a.source_key = g.model_key
                join tire_model m on m.id = a.tire_model_id
                left join model_rank r on r.tire_model_id = m.id
                where g.size = ?
                group by m.id, r.rank, r.genrank_slug, r.week_start
                order by r.rank nulls last, m.name_ko
                """,
                size.label());
    }

    public List<Map<String, Object>> sizes() {
        return db.rows(
                """
                select g.size as "size", count(distinct a.tire_model_id) as "models"
                from kea_grade g
                join tire_model_alias a on a.source = 'kea' and a.source_key = g.model_key
                where g.size is not null
                group by g.size order by 2 desc, 1
                """);
    }

    // ---------- 비교 ----------

    public Map<String, Object> compare(TireSize size, String slugA, String slugB) {
        List<Map<String, Object>> tires = tiresAt(size);
        Map<String, Object> a = find(tires, slugA);
        Map<String, Object> b = find(tires, slugB);
        if (a == null || b == null) {
            return null;
        }
        a.put("claims", claimsOfModel(slugA, 2));
        b.put("claims", claimsOfModel(slugB, 2));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("size", size.label());
        out.put("keaAsOf", KEA_AS_OF);
        out.put("a", a);
        out.put("b", b);
        out.put("seasonsDiffer", !a.get("season").equals(b.get("season")));
        out.put("verdict", verdict(a, b));
        out.put("topics", topicTotals(null));
        return out;
    }

    /**
     * 두 타이어의 등급 구간을 비교한다. 한 타이어에 등급이 여럿이면 가장 넓은 구간을 잡고,
     * 두 타이어의 등급 범위가 겹치면 어느 쪽이 나은지 말하지 않는다.
     */
    static Map<String, Object> verdict(Map<String, Object> a, Map<String, Object> b) {
        List<Integer> ga = grades(a);
        List<Integer> gb = grades(b);
        Map<String, Object> v = new LinkedHashMap<>();
        if (ga.isEmpty() || gb.isEmpty()) {
            v.put("kind", "unknown");
            return v;
        }
        int aBest = ga.get(0), aWorst = ga.get(ga.size() - 1);
        int bBest = gb.get(0), bWorst = gb.get(gb.size() - 1);
        if (aBest == aWorst && bBest == bWorst && aBest == bBest) {
            v.put("kind", "same");
            v.put("grade", aBest);
            return v;
        }
        boolean aBetter = aWorst < bBest;
        boolean bBetter = bWorst < aBest;
        if (!aBetter && !bBetter) {
            v.put("kind", "overlap");
            return v;
        }
        List<Integer> better = aBetter ? ga : gb;
        List<Integer> worse = aBetter ? gb : ga;
        WetGripComparison narrow = WetGripComparison.between(better.get(better.size() - 1), worse.get(0));
        WetGripComparison wide = WetGripComparison.between(better.get(0), worse.get(worse.size() - 1));
        v.put("kind", "different");
        v.put("better", (aBetter ? a : b).get("slug"));
        v.put("worse", (aBetter ? b : a).get("slug"));
        v.put("minPercent", narrow.minPercent());
        v.put("maxPercent", wide.maxPercent().isPresent() ? wide.maxPercent().getAsInt() : null);
        return v;
    }

    @SuppressWarnings("unchecked")
    private static List<Integer> grades(Map<String, Object> tire) {
        Object g = tire.get("wetGrades");
        return g == null ? List.of() : (List<Integer>) g;
    }

    private static Map<String, Object> find(List<Map<String, Object>> tires, String slug) {
        return tires.stream().filter(t -> slug.equals(t.get("slug"))).findFirst().orElse(null);
    }

    // ---------- 모델 ----------

    public List<Map<String, Object>> models() {
        return db.rows(
                """
                select m.slug as "slug", m.name_ko as "name", m.maker as "maker", m.season as "season",
                       r.rank as "rank", r.genrank_slug as "genrankSlug", r.week_start as "week",
                       w.g1 as "g1", w.g2 as "g2", w.g3 as "g3", w.g4 as "g4", w.total as "total"
                from tire_model m
                left join model_rank r on r.tire_model_id = m.id
                left join model_wet_counts w on w.tire_model_id = m.id
                order by r.rank nulls last, m.name_ko
                """);
    }

    public Map<String, Object> model(String slug) {
        Map<String, Object> m = db.row(
                """
                select m.id as "id", m.slug as "slug", m.name_ko as "name", m.maker as "maker", m.season as "season",
                       r.rank as "rank", r.genrank_slug as "genrankSlug", r.week_start as "week",
                       w.g1 as "g1", w.g2 as "g2", w.g3 as "g3", w.g4 as "g4", w.total as "total"
                from tire_model m
                left join model_rank r on r.tire_model_id = m.id
                left join model_wet_counts w on w.tire_model_id = m.id
                where m.slug = ?
                """,
                slug);
        if (m == null) {
            return null;
        }
        Object id = m.remove("id");
        m.put("keaAsOf", KEA_AS_OF);
        m.put("genrankNames", db.rows(
                """
                select e.name as "name", e.slug as "slug", rs.rank as "rank"
                from tire_model_alias a join genrank_entity e on e.id::text = a.source_key
                left join ranking_snapshot rs on rs.entity_id = e.id and rs.region_slug = ''
                     and rs.week_start = (select max(week_start) from ranking_snapshot where category_key = ?)
                where a.source = 'genrank' and a.tire_model_id = ?
                order by rs.rank nulls last
                """,
                TIRES, id));
        m.put("sizes", db.rows(
                """
                select g.size as "size", g.rim as "rim",
                       array_agg(distinct g.wet_grade order by g.wet_grade) filter (where g.wet_grade is not null) as "wetGrades",
                       array_agg(distinct g.rr_grade order by g.rr_grade) filter (where g.rr_grade is not null) as "rollingGrades"
                from kea_grade g join tire_model_alias a on a.source = 'kea' and a.source_key = g.model_key
                where a.tire_model_id = ? and g.size is not null
                group by g.size, g.rim, g.width, g.aspect order by g.rim, g.width, g.aspect
                """,
                id));
        m.put("mentions", db.rows(
                """
                select q.slug as "questionSlug", q.text as "question", an.week_start as "week",
                       array_agg(distinct coalesce(mo.name, an.model_id)) as "models"
                from tire_model_alias a
                join answer_entity ae on ae.entity_id::text = a.source_key
                join answer an on an.id = ae.answer_id
                join question q on q.slug = an.question_slug
                left join ai_model mo on mo.model_id = an.model_id
                where a.source = 'genrank' and a.tire_model_id = ?
                  and an.week_start = (select max(week_start) from answer)
                group by q.slug, q.text, an.week_start order by q.text
                """,
                id));
        m.put("claims", claimsOfModel(slug, 10));
        return m;
    }

    private List<Map<String, Object>> claimsOfModel(String slug, int limit) {
        return db.rows(
                """
                select c.quote as "quote", c.model_name as "model", c.question_slug as "questionSlug",
                       c.question_text as "question", c.week_start as "week"
                from wet_claim c join tire_model m on m.id = c.tire_model_id
                where m.slug = ? order by c.week_start desc, c.id limit ?
                """,
                slug, limit);
    }

    // ---------- 질문 ----------

    /** 주제별 언급 수. questionSlug가 null이면 타이어 질문 전체. */
    public Map<String, Object> topicTotals(String questionSlug) {
        List<Map<String, Object>> counts = db.rows(
                """
                select t.topic as "key", count(*) filter (where t.mentioned) as "mentioned", count(*) as "answers",
                       min(a.week_start) as "fromWeek", max(a.week_start) as "toWeek"
                from answer_topic t join answer a on a.id = t.answer_id
                where (?::text is null or a.question_slug = ?)
                group by t.topic
                """,
                questionSlug, questionSlug);
        Map<String, Object> out = new LinkedHashMap<>();
        List<Map<String, Object>> items = new ArrayList<>();
        for (Topics.Topic topic : Topics.ALL) {
            for (Map<String, Object> c : counts) {
                if (topic.key().equals(c.get("key"))) {
                    out.putIfAbsent("answers", c.get("answers"));
                    out.putIfAbsent("fromWeek", c.get("fromWeek"));
                    out.putIfAbsent("toWeek", c.get("toWeek"));
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("key", topic.key());
                    item.put("label", topic.label());
                    item.put("pattern", topic.pattern().pattern());
                    item.put("mentioned", c.get("mentioned"));
                    items.add(item);
                }
            }
        }
        out.put("items", items);
        return out;
    }

    public List<Map<String, Object>> questions() {
        return db.rows(
                """
                select q.slug as "slug", q.text as "text", count(a.id) as "answers", max(a.week_start) as "week",
                       count(*) filter (where t.topic = 'wet' and t.mentioned) as "wet",
                       count(*) filter (where t.topic = 'label' and t.mentioned) as "label"
                from question q
                join answer a on a.question_slug = q.slug
                join answer_topic t on t.answer_id = a.id and t.topic in ('wet', 'label')
                where q.category_key = ? and q.region_slug is null and q.active
                group by q.slug, q.text order by q.text
                """,
                TIRES).stream().peek(q -> q.put("answers", ((Number) q.get("answers")).longValue() / 2)).toList();
    }

    public Map<String, Object> question(String slug) {
        Map<String, Object> q = db.row(
                "select slug as \"slug\", text as \"text\" from question where slug = ? and category_key = ?", slug, TIRES);
        if (q == null) {
            return null;
        }
        q.put("topics", topicTotals(slug));
        q.put("byModel", db.rows(
                """
                select coalesce(m.name, a.model_id) as "model", a.week_start as "week",
                       array_agg(t.topic order by t.topic) filter (where t.mentioned) as "mentioned"
                from answer a join answer_topic t on t.answer_id = a.id
                left join ai_model m on m.model_id = a.model_id
                where a.question_slug = ? and a.week_start = (select max(week_start) from answer where question_slug = ?)
                group by 1, 2, m.weight order by m.weight desc nulls last
                """,
                slug, slug));
        q.put("labelQuotes", db.rows(
                """
                select t.quote as "quote", coalesce(m.name, a.model_id) as "model", a.week_start as "week"
                from answer_topic t join answer a on a.id = t.answer_id
                left join ai_model m on m.model_id = a.model_id
                where a.question_slug = ? and t.topic = 'label' and t.mentioned
                order by a.week_start desc limit 5
                """,
                slug));
        q.put("claims", claims(slug));
        return q;
    }

    /** AI가 빗길을 말하며 부른 타이어와, 대조표에 있으면 그 모델의 공식 등급 분포. */
    public List<Map<String, Object>> claims(String questionSlug) {
        return db.rows(
                """
                select c.quote as "quote", c.model_name as "model", c.entity_name as "entityName",
                       c.entity_slug as "entitySlug", c.question_slug as "questionSlug", c.question_text as "question",
                       c.week_start as "week", m.slug as "tireSlug", m.name_ko as "tireName", m.season as "season",
                       w.g1 as "g1", w.g2 as "g2", w.g3 as "g3", w.g4 as "g4", w.total as "total"
                from wet_claim c
                left join tire_model m on m.id = c.tire_model_id
                left join model_wet_counts w on w.tire_model_id = m.id
                where (?::text is null or c.question_slug = ?)
                order by c.week_start desc, (m.id is null), c.id
                """,
                questionSlug, questionSlug);
    }

    // ---------- 지역 전문점 ----------

    public List<Map<String, Object>> regions() {
        return db.rows(
                """
                select r.slug as "slug", r.name_ko as "name", r.level as "level",
                       exists (select 1 from question q join answer a on a.question_slug = q.slug
                               where q.region_slug = r.slug) as "hasAnswers"
                from region r where r.tire_shop_published order by r.name_ko
                """);
    }

    public Map<String, Object> regionShops(String regionSlug) {
        Map<String, Object> region = db.row(
                "select slug as \"slug\", name_ko as \"name\" from region where slug = ? and tire_shop_published",
                regionSlug);
        if (region == null) {
            return null;
        }
        region.put("question", db.row(
                """
                select q.slug as "slug", q.text as "text", max(a.week_start) as "week", count(a.id) as "answers"
                from question q left join answer a on a.question_slug = q.slug
                where q.region_slug = ? and q.category_key = ? group by q.slug, q.text limit 1
                """,
                regionSlug, SHOPS));
        region.put("shops", db.rows(
                """
                select e.name as "name", e.slug as "slug", count(distinct a.model_id) as "mentions",
                       array_agg(distinct coalesce(m.name, a.model_id)) as "models", min(ae.rank) as "bestRank"
                from question q
                join answer a on a.question_slug = q.slug
                join answer_entity ae on ae.answer_id = a.id
                join genrank_entity e on e.id = ae.entity_id
                left join ai_model m on m.model_id = a.model_id
                where q.region_slug = ? and q.category_key = ?
                  and a.week_start = (select max(a2.week_start) from answer a2 where a2.question_slug = q.slug)
                group by e.id, e.name, e.slug order by 3 desc, 5, 1
                """,
                regionSlug, SHOPS));
        return region;
    }

    /** 지역 자료가 없을 때 보여 주는 전국 타이어 전문점 AI 추천 순위. */
    public Map<String, Object> nationalShops(int limit) {
        Map<String, Object> out = new LinkedHashMap<>();
        List<Map<String, Object>> shops = db.rows(
                """
                select e.name as "name", e.slug as "slug", rs.rank as "rank", rs.week_start as "week"
                from ranking_snapshot rs join genrank_entity e on e.id = rs.entity_id
                where rs.category_key = ? and rs.region_slug = ''
                  and rs.week_start = (select max(week_start) from ranking_snapshot where category_key = ?)
                order by rs.rank limit ?
                """,
                SHOPS, SHOPS, limit);
        out.put("week", shops.isEmpty() ? null : shops.get(0).get("week"));
        out.put("shops", shops);
        return out;
    }

    public List<Map<String, Object>> none() {
        return Collections.emptyList();
    }
}
