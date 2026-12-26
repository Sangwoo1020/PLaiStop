package com.stopspot.catalog;

import java.io.IOException;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 대조표(data/mapping/genrank_tire_to_kea.csv)를 넣는다. CSV가 정본이다.
 * GenRank 항목 한 줄마다 genrank_entity를 만들고, 매칭된 줄은 고유 모델(tire_model)과
 * 두 종류의 별칭(GenRank 항목 id, 공식 파일 모델 열쇠)으로 잇는다.
 */
@Component
public class MappingLoader {

    public static final String TIRE_CATEGORY = "products-vehicles-tires";

    private final JdbcTemplate jdbc;

    public MappingLoader(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Result(int entities, int models, int genrankAliases, int keaAliases) {}

    @Transactional
    public Result load(Path csv) throws IOException {
        jdbc.update("delete from tire_model_alias");
        jdbc.update("delete from tire_model");
        jdbc.update("delete from genrank_entity where category_key = ?", TIRE_CATEGORY);

        Map<String, Long> modelIds = new LinkedHashMap<>();
        int entities = 0;
        int genrankAliases = 0;
        int keaAliases = 0;
        CSVFormat format = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true).get();
        try (Reader in = Files.newBufferedReader(csv, StandardCharsets.UTF_8); CSVParser parser = format.parse(in)) {
            for (CSVRecord r : parser) {
                UUID entityId = UUID.fromString(r.get("genrank_id"));
                jdbc.update(
                        "insert into genrank_entity (id, slug, name, category_key, kind) values (?, ?, ?, ?, ?)",
                        entityId, r.get("genrank_slug"), r.get("genrank_name"), TIRE_CATEGORY, r.get("status"));
                entities++;

                String slug = r.get("model_slug");
                if (slug.isBlank()) {
                    continue;
                }
                String name = r.get("canonical");
                Long modelId = modelIds.get(slug);
                if (modelId == null) {
                    modelId = jdbc.queryForObject(
                            "insert into tire_model (slug, name_ko, maker, season) values (?, ?, ?, ?) returning id",
                            Long.class, slug, name, name.split(" ")[0], r.get("season"));
                    modelIds.put(slug, modelId);
                    for (String key : r.get("kea_model_keys").split("\\|")) {
                        keaAliases += jdbc.update(
                                """
                                insert into tire_model_alias (tire_model_id, source, source_key)
                                values (?, 'kea', ?) on conflict (source, source_key) do nothing
                                """,
                                modelId, key);
                    }
                }
                genrankAliases += jdbc.update(
                        "insert into tire_model_alias (tire_model_id, source, source_key) values (?, 'genrank', ?)",
                        modelId, entityId.toString());
            }
        }
        return new Result(entities, modelIds.size(), genrankAliases, keaAliases);
    }
}
