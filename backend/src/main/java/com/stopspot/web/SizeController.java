package com.stopspot.web;

import com.stopspot.catalog.SizeQuery;
import com.stopspot.compare.TireSize;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class SizeController {

    public record SizeResponse(String size, String keaAsOf, List<SizeQuery.TireAtSize> tires) {}

    private static final String KEA_AS_OF = "2026-04-20";

    private final SizeQuery sizes;

    public SizeController(SizeQuery sizes) {
        this.sizes = sizes;
    }

    @GetMapping("/api/sizes")
    public List<SizeQuery.SizeCount> all() {
        return sizes.sizes();
    }

    /** 규격은 주소용 표기(225-55R17)와 일반 표기 모두 받는다. 자료가 없으면 빈 목록. */
    @GetMapping("/api/sizes/{size}")
    public SizeResponse bySize(@PathVariable String size) {
        TireSize parsed = TireSize.parse(size)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "타이어 규격으로 읽을 수 없습니다. 예: 225-55R17"));
        return new SizeResponse(parsed.label(), KEA_AS_OF, sizes.tiresAt(parsed));
    }
}
