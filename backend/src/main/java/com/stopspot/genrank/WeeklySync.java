package com.stopspot.genrank;

import com.stopspot.unsaid.AnswerAnalyzer;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * GenRank는 주 단위로 측정하므로 주 1회 받아 저장하고, 화면은 저장한 값만 읽는다.
 * 지역 답변은 하루 호출 한도를 넘지 않도록 평일에 몇 곳씩 나누어 받는다.
 * cron 값이 "-"이면 돌지 않는다(로컬 기본값).
 */
@Component
public class WeeklySync {

    private static final Logger log = LoggerFactory.getLogger(WeeklySync.class);

    private final GenrankSync sync;
    private final AnswerAnalyzer analyzer;
    private final int regionsPerDay;

    public WeeklySync(
            GenrankSync sync,
            AnswerAnalyzer analyzer,
            @Value("${stopspot.sync.regions-per-day}") int regionsPerDay) {
        this.sync = sync;
        this.analyzer = analyzer;
        this.regionsPerDay = regionsPerDay;
    }

    @Scheduled(cron = "${stopspot.sync.weekly-cron}", zone = "Asia/Seoul")
    public void national() {
        try {
            sync.syncNational();
            log.info("주간 갱신 완료: {}", analyzer.analyze());
        } catch (RuntimeException e) {
            // 실패해도 지난주에 저장한 값으로 계속 보여 준다.
            log.error("주간 갱신 실패", e);
        }
    }

    @Scheduled(cron = "${stopspot.sync.regions-cron}", zone = "Asia/Seoul")
    public void regions() {
        try {
            List<String> waiting = sync.regionsWithoutAnswers();
            sync.syncRegionShops(waiting.subList(0, Math.min(regionsPerDay, waiting.size())));
        } catch (RuntimeException e) {
            log.error("지역 갱신 실패", e);
        }
    }
}
