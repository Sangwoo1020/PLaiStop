package com.stopspot.unsaid;

import com.stopspot.genrank.GenrankSync;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** 저장된 타이어 질문 답변 전체를 다시 읽어 주제 언급과 빗길 언급 타이어를 계산한다. */
@Component
public class AnswerAnalyzer {

    private final JdbcTemplate jdbc;

    public AnswerAnalyzer(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Result(int answers, int wetClaims) {}

    @Transactional
    public Result analyze() {
        jdbc.update("delete from answer_topic");
        jdbc.update("delete from answer_wet_claim");
        List<Map<String, Object>> answers = jdbc.queryForList(
                """
                select a.id, a.response_text from answer a join question q on q.slug = a.question_slug
                where q.category_key = ? and q.region_slug is null and a.response_text is not null
                """,
                GenrankSync.TIRES);
        int claims = 0;
        for (Map<String, Object> a : answers) {
            long id = ((Number) a.get("id")).longValue();
            String text = (String) a.get("response_text");
            for (Map.Entry<String, Optional<String>> e : Topics.mentions(text).entrySet()) {
                jdbc.update(
                        "insert into answer_topic (answer_id, topic, mentioned, quote) values (?, ?, ?, ?)",
                        id, e.getKey(), e.getValue().isPresent(), e.getValue().orElse(null));
            }
            Map<String, UUID> entities = jdbc.queryForList(
                            """
                            select e.id, e.name from answer_entity ae join genrank_entity e on e.id = ae.entity_id
                            where ae.answer_id = ?
                            """,
                            id)
                    .stream()
                    .collect(Collectors.toMap(r -> (String) r.get("name"), r -> (UUID) r.get("id"), (x, y) -> x));
            for (Map.Entry<String, String> c : Topics.wetClaims(text, List.copyOf(entities.keySet())).entrySet()) {
                jdbc.update(
                        "insert into answer_wet_claim (answer_id, entity_id, quote) values (?, ?, ?)",
                        id, entities.get(c.getKey()), c.getValue());
                claims++;
            }
        }
        return new Result(answers.size(), claims);
    }
}
