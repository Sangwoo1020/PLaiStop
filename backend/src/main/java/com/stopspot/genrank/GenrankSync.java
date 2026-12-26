package com.stopspot.genrank;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;

/**
 * GenRank 데이터를 받아 DB에 저장한다. 화면은 DB만 읽는다.
 * 같은 주를 다시 받아도 결과가 같도록 모두 덮어쓰기(upsert)로 넣는다.
 */
@Component
public class GenrankSync {

    public static final String TIRES = "products-vehicles-tires";
    public static final String TIRE_SHOPS = "services-auto-tires";

    private static final Logger log = LoggerFactory.getLogger(GenrankSync.class);
    private static final int PAGE = 100;
    private static final int BULK = 50;

    private final GenrankClient client;
    private final JdbcTemplate jdbc;

    public GenrankSync(GenrankClient client, JdbcTemplate jdbc) {
        this.client = client;
        this.jdbc = jdbc;
    }

    /** 전국 지수: 두 카테고리의 순위, 질문, 최신 답변, 지역 목록. */
    public void syncNational() {
        long run = startRun();
        try {
            for (String category : List.of(TIRES, TIRE_SHOPS)) {
                syncRankings(category, null);
                syncResults(syncQuestions(category, null), category, null);
            }
            syncRegions();
            finishRun(run, "ok", null);
        } catch (RuntimeException e) {
            finishRun(run, "failed", e.getMessage());
            throw e;
        }
    }

    /** 지역 지수: 지역마다 타이어 전문점 질문과 최신 답변. */
    public void syncRegionShops(List<String> regionSlugs) {
        long run = startRun();
        try {
            for (String region : regionSlugs) {
                syncResults(syncQuestions(TIRE_SHOPS, region), TIRE_SHOPS, region);
            }
            finishRun(run, "ok", null);
        } catch (RuntimeException e) {
            finishRun(run, "failed", e.getMessage());
            throw e;
        }
    }

    /** 타이어 전문점이 공개 측정되는 지역 가운데 아직 답변을 받지 않은 곳. */
    public List<String> regionsWithoutAnswers() {
        return jdbc.queryForList(
                """
                select r.slug from region r
                where r.tire_shop_published
                  and not exists (select 1 from question q join answer a on a.question_slug = q.slug
                                  where q.region_slug = r.slug)
                order by r.slug
                """,
                String.class);
    }

    /** 한 카테고리의 한 주 순위. week가 null이면 최신 주. */
    public void syncRankings(String category, LocalDate week) {
        int offset = 0;
        int total;
        do {
            Map<String, String> params = new HashMap<>();
            params.put("limit", String.valueOf(PAGE));
            params.put("offset", String.valueOf(offset));
            params.put("week", week == null ? null : week.toString());
            JsonNode body = client.get("/categories/" + category + "/rankings", params);
            Date weekStart = Date.valueOf(body.path("week_start").asString());
            total = body.path("total").asInt();
            if (offset == 0) {
                jdbc.update(
                        "delete from ranking_snapshot where week_start = ? and category_key = ? and region_slug = ''",
                        weekStart, category);
            }
            for (JsonNode r : body.path("rankings")) {
                UUID id = UUID.fromString(r.path("id").asString());
                upsertEntity(id, r.path("slug").asString(), r.path("name").asString(), category, weekStart);
                jdbc.update(
                        """
                        insert into ranking_snapshot (week_start, category_key, region_slug, entity_id, rank, score)
                        values (?, ?, '', ?, ?, ?)
                        on conflict (week_start, category_key, region_slug, entity_id)
                        do update set rank = excluded.rank, score = excluded.score
                        """,
                        weekStart, category, id, r.path("rank").asInt(), r.path("score").asDouble());
            }
            offset += PAGE;
            log.info("순위 {} {}: {}/{}", category, weekStart, Math.min(offset, total), total);
        } while (offset < total);
    }

    /** 질문 목록을 저장하고 활성 질문의 slug를 돌려준다. */
    public List<String> syncQuestions(String category, String regionSlug) {
        Map<String, String> params = new HashMap<>();
        params.put("region_id", regionSlug);
        JsonNode body = client.get("/categories/" + category + "/questions", params);
        List<String> active = new ArrayList<>();
        for (JsonNode q : body.path("questions")) {
            boolean isActive = "active".equals(q.path("status").asString());
            String slug = q.path("slug").asString();
            jdbc.update(
                    """
                    insert into question (slug, text, category_key, active, region_slug) values (?, ?, ?, ?, ?)
                    on conflict (slug) do update set text = excluded.text, active = excluded.active,
                        region_slug = excluded.region_slug
                    """,
                    slug, q.path("text").asString(), category, isActive, regionSlug);
            if (isActive) {
                active.add(slug);
            }
        }
        log.info("질문 {} {}: 활성 {}개", category, regionSlug == null ? "전국" : regionSlug, active.size());
        return active;
    }

    /** 여러 질문의 최신 답변을 한 번에 받아 저장한다(한 번에 50개까지). */
    public void syncResults(List<String> slugs, String category, String regionSlug) {
        for (int i = 0; i < slugs.size(); i += BULK) {
            Map<String, String> params = new HashMap<>();
            params.put("slugs", String.join(",", slugs.subList(i, Math.min(i + BULK, slugs.size()))));
            params.put("region_id", regionSlug);
            JsonNode body = client.get("/questions/results", params);
            for (JsonNode result : body.path("results")) {
                saveResult(result, category);
            }
        }
    }

    /** 한 질문의 지난 주 답변. 주별 누적 집계에 쓴다. */
    public void syncResultOfWeek(String slug, String category, LocalDate week) {
        Map<String, String> params = new HashMap<>();
        params.put("week", week.toString());
        saveResult(client.get("/questions/" + slug + "/results", params), category);
    }

    private void saveResult(JsonNode result, String category) {
        String slug = result.path("question").path("slug").asString();
        if (result.path("week_start").isNull() || result.path("week_start").isMissingNode()) {
            return;
        }
        Date week = Date.valueOf(result.path("week_start").asString());
        for (JsonNode m : result.path("models")) {
            jdbc.update(
                    """
                    insert into ai_model (model_id, name, provider, weight) values (?, ?, ?, ?)
                    on conflict (model_id) do update set name = excluded.name, provider = excluded.provider,
                        weight = excluded.weight
                    """,
                    m.path("model_id").asString(), m.path("name").asString(),
                    text(m.path("provider")), m.path("weight").asDouble());
        }
        for (JsonNode r : result.path("responses")) {
            Long answerId = jdbc.queryForObject(
                    """
                    insert into answer (question_slug, week_start, model_id, response_text, status, measured_at)
                    values (?, ?, ?, ?, ?, ?)
                    on conflict (question_slug, week_start, model_id)
                    do update set response_text = excluded.response_text, status = excluded.status,
                        measured_at = excluded.measured_at, fetched_at = now()
                    returning id
                    """,
                    Long.class,
                    slug, week, r.path("model_id").asString(), text(r.path("response_text")),
                    text(r.path("status")), timestamp(r.path("measured_at")));
            jdbc.update("delete from answer_entity where answer_id = ?", answerId);
            jdbc.update("delete from answer_citation where answer_id = ?", answerId);
            for (JsonNode e : r.path("entities")) {
                UUID id = UUID.fromString(e.path("id").asString());
                upsertEntity(id, e.path("slug").asString(), e.path("name").asString(), category, week);
                jdbc.update(
                        "insert into answer_entity (answer_id, entity_id, rank) values (?, ?, ?) on conflict do nothing",
                        answerId, id, e.path("rank").isNull() ? null : e.path("rank").asInt());
            }
            for (JsonNode c : r.path("citations")) {
                jdbc.update(
                        "insert into answer_citation (answer_id, url, domain, title) values (?, ?, ?, ?)",
                        answerId, c.path("url").asString(), text(c.path("domain")), text(c.path("title")));
            }
        }
    }

    public void syncRegions() {
        JsonNode body = client.get("/regions", Map.of());
        int published = 0;
        for (JsonNode r : body.path("regions")) {
            boolean shops = false;
            for (JsonNode leaf : r.path("leaves")) {
                if (TIRE_SHOPS.equals(leaf.path("key").asString()) && leaf.path("published").asBoolean()) {
                    shops = true;
                }
            }
            published += shops ? 1 : 0;
            jdbc.update(
                    """
                    insert into region (slug, name_ko, level, parent_slug, tire_shop_published) values (?, ?, ?, null, ?)
                    on conflict (slug) do update set name_ko = excluded.name_ko, level = excluded.level,
                        tire_shop_published = excluded.tire_shop_published
                    """,
                    r.path("slug").asString(), r.path("name_ko").asString(), r.path("level").asString(), shops);
        }
        log.info("지역: 타이어 전문점 공개 {}곳", published);
    }

    /** 대조표가 붙인 분류(kind)는 건드리지 않는다. */
    private void upsertEntity(UUID id, String slug, String name, String category, Date week) {
        jdbc.update(
                """
                insert into genrank_entity (id, slug, name, category_key, first_seen_week) values (?, ?, ?, ?, ?)
                on conflict (id) do update set slug = excluded.slug, name = excluded.name,
                    first_seen_week = least(genrank_entity.first_seen_week, excluded.first_seen_week)
                """,
                id, slug, name, category, week);
    }

    private long startRun() {
        return jdbc.queryForObject("insert into sync_run (status) values ('running') returning id", Long.class);
    }

    private void finishRun(long id, String status, String message) {
        jdbc.update(
                """
                update sync_run set finished_at = now(), status = ?, message = ?, calls_used = ?,
                    week_start = (select max(week_start) from ranking_snapshot)
                where id = ?
                """,
                status, message, client.calls(), id);
        log.info("동기화 {}: 호출 {}건, 오늘 남은 한도 {}", status, client.calls(), client.quotaRemaining());
    }

    private static String text(JsonNode node) {
        return node.isNull() || node.isMissingNode() ? null : node.asString();
    }

    private static Timestamp timestamp(JsonNode node) {
        String s = text(node);
        return s == null ? null : Timestamp.from(OffsetDateTime.parse(s).toInstant());
    }
}
