package com.stopspot.web;

import com.stopspot.catalog.Catalog;
import com.stopspot.compare.TireSize;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** 화면용 API. 전부 GET이고 DB만 읽는다. */
@RestController
public class ApiController {

    private final Catalog catalog;

    public ApiController(Catalog catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/api/meta")
    public Map<String, Object> meta() {
        return catalog.meta();
    }

    @GetMapping("/api/sizes")
    public List<Map<String, Object>> sizes() {
        return catalog.sizes();
    }

    /** 규격은 주소용 표기(225-55R17)와 일반 표기 모두 받는다. 자료가 없으면 빈 목록. */
    @GetMapping("/api/sizes/{size}")
    public Map<String, Object> bySize(@PathVariable String size) {
        TireSize parsed = parse(size);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("size", parsed.label());
        out.put("keaAsOf", Catalog.KEA_AS_OF);
        out.put("tires", catalog.tiresAt(parsed));
        out.put("topics", catalog.topicTotals(null));
        return out;
    }

    @GetMapping("/api/compare")
    public Map<String, Object> compare(@RequestParam String size, @RequestParam String a, @RequestParam String b) {
        return found(catalog.compare(parse(size), a, b), "이 규격에서 두 타이어를 찾을 수 없습니다.");
    }

    @GetMapping("/api/tires")
    public List<Map<String, Object>> tires() {
        return catalog.models();
    }

    @GetMapping("/api/tires/{slug}")
    public Map<String, Object> tire(@PathVariable String slug) {
        return found(catalog.model(slug), "타이어를 찾을 수 없습니다.");
    }

    @GetMapping("/api/questions")
    public Map<String, Object> questions() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("topics", catalog.topicTotals(null));
        out.put("questions", catalog.questions());
        out.put("claims", catalog.claims(null));
        return out;
    }

    @GetMapping("/api/questions/{slug}")
    public Map<String, Object> question(@PathVariable String slug) {
        return found(catalog.question(slug), "질문을 찾을 수 없습니다.");
    }

    @GetMapping("/api/regions")
    public List<Map<String, Object>> regions() {
        return catalog.regions();
    }

    @GetMapping("/api/regions/{slug}/tire-shops")
    public Map<String, Object> regionShops(@PathVariable String slug) {
        return found(catalog.regionShops(slug), "지역을 찾을 수 없습니다.");
    }

    @GetMapping("/api/tire-shops")
    public Map<String, Object> nationalShops() {
        return catalog.nationalShops(20);
    }

    private static TireSize parse(String size) {
        return TireSize.parse(size)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "타이어 규격으로 읽을 수 없습니다. 예: 225-55R17"));
    }

    private static <T> T found(T value, String message) {
        if (value == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, message);
        }
        return value;
    }
}
