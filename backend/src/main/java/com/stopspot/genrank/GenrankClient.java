package com.stopspot.genrank;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.util.UriComponentsBuilder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * GenRank API v2 호출. 키는 환경 변수에서만 읽고 로그에 남기지 않는다.
 * 호출 사이에 간격을 두고, 429와 5xx는 간격을 늘려 세 번까지 다시 시도한다.
 */
@Component
public class GenrankClient {

    private static final Logger log = LoggerFactory.getLogger(GenrankClient.class);
    private static final int MAX_ATTEMPTS = 3;

    private final RestClient http;
    private final ObjectMapper json;
    private final String baseUrl;
    private final String apiKey;
    private final long minIntervalMs;
    private long lastCallAt;
    private int calls;
    private String quotaRemaining;

    public GenrankClient(
            ObjectMapper json,
            @Value("${genrank.base-url}") String baseUrl,
            @Value("${genrank.api-key}") String apiKey,
            @Value("${genrank.min-interval-ms}") long minIntervalMs) {
        this.http = RestClient.create();
        this.json = json;
        this.baseUrl = baseUrl;
        this.apiKey = apiKey;
        this.minIntervalMs = minIntervalMs;
    }

    /** language=ko는 항상 붙인다. 값이 null인 매개변수는 뺀다. */
    public synchronized JsonNode get(String path, Map<String, String> params) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("GENRANK_API_KEY 환경 변수가 없습니다.");
        }
        UriComponentsBuilder uri = UriComponentsBuilder.fromUriString(baseUrl + path).queryParam("language", "ko");
        params.forEach((k, v) -> {
            if (v != null) {
                uri.queryParam(k, v);
            }
        });
        RuntimeException last = null;
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            pause(attempt);
            try {
                calls++;
                ResponseEntity<String> res = http.get()
                        .uri(uri.build().encode().toUri())
                        .header("Authorization", "Bearer " + apiKey)
                        .retrieve()
                        .toEntity(String.class);
                quotaRemaining = res.getHeaders().getFirst("X-Quota-Remaining");
                return json.readTree(res.getBody());
            } catch (RestClientResponseException e) {
                int status = e.getStatusCode().value();
                last = new IllegalStateException("GenRank 응답 " + status + ": " + path);
                if (status != 429 && status < 500) {
                    throw last;
                }
                log.warn("GenRank 응답 {} ({}), {}번째 시도", status, path, attempt);
            }
        }
        throw last;
    }

    private void pause(int attempt) {
        long wait = lastCallAt + minIntervalMs * attempt * attempt - System.currentTimeMillis();
        if (wait > 0) {
            try {
                Thread.sleep(wait);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(e);
            }
        }
        lastCallAt = System.currentTimeMillis();
    }

    public int calls() {
        return calls;
    }

    /** 마지막 응답이 알려 준 오늘 남은 호출 수. 아직 호출이 없으면 null. */
    public String quotaRemaining() {
        return quotaRemaining;
    }
}
