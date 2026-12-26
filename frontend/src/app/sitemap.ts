import type { MetadataRoute } from "next";
import { getModels, getQuestions, getRegions, getSizes } from "@/lib/api";
import { COMMON_SIZES, SITE } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [sizes, models, questions, regions] = await Promise.all([
    getSizes().then((s) => s.map((x) => x.size)).catch(() => COMMON_SIZES),
    getModels().catch(() => []),
    getQuestions().then((q) => q.questions).catch(() => []),
    getRegions().catch(() => []),
  ]);
  const paths = [
    "", "/method", "/question", "/shops",
    ...sizes.map((s) => `/size/${s.replace("/", "-")}`),
    ...models.map((m) => `/tire/${m.slug}`),
    ...questions.map((q) => `/question/${q.slug}`),
    ...regions.map((r) => `/shops/${r.slug}`),
  ];
  return paths.map((p) => ({ url: `${SITE.url}${p}` }));
}
