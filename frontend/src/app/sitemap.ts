import type { MetadataRoute } from "next";
import { COMMON_SIZES, SITE } from "@/lib/site";

// TODO(1/2): 백엔드의 규격·모델·질문·지역 목록으로 채운다.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url },
    { url: `${SITE.url}/method` },
    ...COMMON_SIZES.map((s) => ({ url: `${SITE.url}/size/${s.replace("/", "-")}` })),
  ];
}
