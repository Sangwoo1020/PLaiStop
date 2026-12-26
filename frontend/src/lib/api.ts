import { cacheLife } from "next/cache";

/** 백엔드(Spring Boot) 주소. 서버에서만 부른다. */
const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8080";

export type Season = "사계절" | "올웨더" | "여름";

export type Tire = {
  slug: string;
  name: string;
  maker: string;
  season: Season;
  wetGrades: number[] | null;
  rollingGrades: number[] | null;
  products: number;
  rank: number | null;
  genrankSlug: string | null;
  week: string | null;
};

export type TopicItem = { key: string; label: string; pattern: string; mentioned: number };
export type Topics = { answers?: number; fromWeek?: string; toWeek?: string; items: TopicItem[] };

export type Claim = {
  quote: string;
  model: string | null;
  questionSlug: string;
  question: string;
  week: string;
  entityName?: string;
  entitySlug?: string;
  tireSlug?: string | null;
  tireName?: string | null;
  season?: Season | null;
  g1?: number | null; g2?: number | null; g3?: number | null; g4?: number | null; total?: number | null;
};

export type GradeCounts = { g1: number | null; g2: number | null; g3: number | null; g4: number | null; total: number | null };

export type SizeResponse = { size: string; keaAsOf: string; tires: Tire[]; topics: Topics };
export type SizeCount = { size: string; models: number };

export type Verdict =
  | { kind: "different"; better: string; worse: string; minPercent: number; maxPercent: number | null }
  | { kind: "same"; grade: number }
  | { kind: "overlap" }
  | { kind: "unknown" };

export type CompareResponse = {
  size: string;
  keaAsOf: string;
  a: Tire & { claims: Claim[] };
  b: Tire & { claims: Claim[] };
  seasonsDiffer: boolean;
  verdict: Verdict;
  topics: Topics;
};

export type ModelSummary = GradeCounts & {
  slug: string; name: string; maker: string; season: Season;
  rank: number | null; genrankSlug: string | null; week: string | null;
};

export type ModelDetail = ModelSummary & {
  keaAsOf: string;
  genrankNames: { name: string; slug: string; rank: number | null }[];
  sizes: { size: string; rim: number; wetGrades: number[] | null; rollingGrades: number[] | null }[];
  mentions: { questionSlug: string; question: string; week: string; models: string[] }[];
  claims: Claim[];
};

export type QuestionSummary = { slug: string; text: string; answers: number; week: string; wet: number; label: number };
export type QuestionsResponse = { topics: Topics; questions: QuestionSummary[]; claims: Claim[] };
export type QuestionDetail = {
  slug: string; text: string; topics: Topics;
  byModel: { model: string; week: string; mentioned: string[] | null }[];
  labelQuotes: { quote: string; model: string; week: string }[];
  claims: Claim[];
};

export type Region = { slug: string; name: string; level: string; hasAnswers: boolean };
export type Shop = { name: string; slug: string; mentions?: number; models?: string[]; bestRank?: number | null; rank?: number; week?: string };
export type RegionShops = {
  slug: string; name: string;
  question: { slug: string; text: string; week: string | null; answers: number } | null;
  shops: Shop[];
};
export type NationalShops = { week: string | null; shops: Shop[] };

export type Meta = {
  keaAsOf: string; week: string | null; models: number; sizes: number; syncedAt: string | null;
  topics: Topics;
  top: (GradeCounts & { slug: string; name: string; rank: number; genrankSlug: string }) | null;
};

/** 없는 자료(404)는 null, 그 밖의 실패는 예외. 데이터는 주 1회 바뀌므로 하루 단위로 저장해 두고 쓴다. */
async function get<T>(path: string): Promise<T | null> {
  "use cache";
  cacheLife("days");
  const res = await fetch(`${BACKEND}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`백엔드 응답 ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

const must = async <T>(p: Promise<T | null>, what: string): Promise<T> => {
  const v = await p;
  if (v === null) throw new Error(`${what} 없음`);
  return v;
};

export const getMeta = () => must(get<Meta>("/api/meta"), "meta");
export const getSizes = () => must(get<SizeCount[]>("/api/sizes"), "sizes");
export const getTiresAtSize = (slug: string) => must(get<SizeResponse>(`/api/sizes/${encodeURIComponent(slug)}`), "size");
export const getCompare = (size: string, a: string, b: string) =>
  get<CompareResponse>(`/api/compare?size=${encodeURIComponent(size)}&a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);
export const getModels = () => must(get<ModelSummary[]>("/api/tires"), "tires");
export const getModel = (slug: string) => get<ModelDetail>(`/api/tires/${encodeURIComponent(slug)}`);
export const getQuestions = () => must(get<QuestionsResponse>("/api/questions"), "questions");
export const getQuestion = (slug: string) => get<QuestionDetail>(`/api/questions/${encodeURIComponent(slug)}`);
export const getRegions = () => must(get<Region[]>("/api/regions"), "regions");
export const getRegionShops = (slug: string) => get<RegionShops>(`/api/regions/${encodeURIComponent(slug)}/tire-shops`);
export const getNationalShops = () => must(get<NationalShops>("/api/tire-shops"), "tire-shops");
