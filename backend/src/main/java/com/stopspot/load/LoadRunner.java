package com.stopspot.load;

import com.stopspot.catalog.MappingLoader;
import com.stopspot.kea.KeaGradeLoader;
import java.nio.file.Path;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;

/**
 * 원본 파일을 DB에 넣는 명령. 실행 인자에 --load 가 있을 때만 돌고, 끝나면 프로그램을 끝낸다.
 *
 * <pre>./gradlew bootRun --args='--load'</pre>
 */
@Component
public class LoadRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LoadRunner.class);

    private final KeaGradeLoader keaLoader;
    private final MappingLoader mappingLoader;
    private final ConfigurableApplicationContext context;
    private final Path keaFile;
    private final Path mappingFile;

    public LoadRunner(
            KeaGradeLoader keaLoader,
            MappingLoader mappingLoader,
            ConfigurableApplicationContext context,
            @Value("${stopspot.data.kea}") String keaFile,
            @Value("${stopspot.data.mapping}") String mappingFile) {
        this.keaLoader = keaLoader;
        this.mappingLoader = mappingLoader;
        this.context = context;
        this.keaFile = Path.of(keaFile);
        this.mappingFile = Path.of(mappingFile);
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if (!args.containsOption("load")) {
            return;
        }
        log.info("공식 등급 적재: {}", keaLoader.load(keaFile));
        log.info("대조표 적재: {}", mappingLoader.load(mappingFile));
        System.exit(SpringApplication.exit(context, () -> 0));
    }
}
