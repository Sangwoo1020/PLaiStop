package com.stopspot.load;

import com.stopspot.catalog.MappingLoader;
import com.stopspot.genrank.GenrankSync;
import com.stopspot.kea.KeaGradeLoader;
import com.stopspot.unsaid.AnswerAnalyzer;
import java.nio.file.Path;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;

/**
 * 데이터를 DB에 넣는 명령. 아래 인자가 있을 때만 돌고, 끝나면 프로그램을 끝낸다.
 *
 * <pre>
 * ./gradlew bootRun --args='--load'              공식 등급 파일과 대조표
 * ./gradlew bootRun --args='--sync'              GenRank 전국 순위·질문·최신 답변·지역 목록
 * ./gradlew bootRun --args='--analyze'           저장된 답변의 주제 언급 다시 세기
 * ./gradlew bootRun --args='--sync-regions=3'    아직 받지 않은 지역 3곳의 타이어 전문점 답변
 * </pre>
 */
@Component
public class LoadRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LoadRunner.class);

    private final KeaGradeLoader keaLoader;
    private final MappingLoader mappingLoader;
    private final GenrankSync genrankSync;
    private final AnswerAnalyzer analyzer;
    private final ConfigurableApplicationContext context;
    private final Path keaFile;
    private final Path mappingFile;

    public LoadRunner(
            KeaGradeLoader keaLoader,
            MappingLoader mappingLoader,
            GenrankSync genrankSync,
            AnswerAnalyzer analyzer,
            ConfigurableApplicationContext context,
            @Value("${stopspot.data.kea}") String keaFile,
            @Value("${stopspot.data.mapping}") String mappingFile) {
        this.keaLoader = keaLoader;
        this.mappingLoader = mappingLoader;
        this.genrankSync = genrankSync;
        this.analyzer = analyzer;
        this.context = context;
        this.keaFile = Path.of(keaFile);
        this.mappingFile = Path.of(mappingFile);
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        boolean ran = false;
        if (args.containsOption("load")) {
            log.info("공식 등급 적재: {}", keaLoader.load(keaFile));
            log.info("대조표 적재: {}", mappingLoader.load(mappingFile));
            ran = true;
        }
        if (args.containsOption("sync")) {
            genrankSync.syncNational();
            ran = true;
        }
        if (args.containsOption("sync-regions")) {
            int limit = Integer.parseInt(args.getOptionValues("sync-regions").get(0));
            List<String> regions = genrankSync.regionsWithoutAnswers();
            genrankSync.syncRegionShops(regions.subList(0, Math.min(limit, regions.size())));
            ran = true;
        }
        if (args.containsOption("sync") || args.containsOption("analyze")) {
            log.info("답변 집계: {}", analyzer.analyze());
            ran = true;
        }
        if (!ran) {
            return;
        }
        System.exit(SpringApplication.exit(context, () -> 0));
    }
}
