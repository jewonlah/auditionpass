import { PROFILE_GENRES } from "@/lib/profile";

/** Share category-first matching across search, home and onboarding. Only known labels enter PostgREST. */
export function categoryFilter(values: readonly string[]): string | null {
  const categories = [...new Set(values)].filter((v) => (PROFILE_GENRES as readonly string[]).includes(v));
  if (!categories.length) return null;
  return categories.map((value) => `category.eq.${value},and(category.is.null,genre.eq.${value})`).join(",");
}

export function searchFilter(value: string): string | null {
  // Quote PostgREST values and escape LIKE wildcards; punctuation must remain literal search text.
  const text = value.trim().slice(0, 200);
  if (!text) return null;
  const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  const quoted = `"${pattern.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  return `title.ilike.${quoted},company.ilike.${quoted}`;
}

const CACHEABLE_FILTERS: readonly string[] = ["전체", "원클릭지원", "사이트지원", ...PROFILE_GENRES];

/** 검색어 없는 알려진 필터만 캐시한다 — 임의 쿼리 문자열이 캐시 키를 무한히 만들지 못하게. */
export function isCacheableList(search: string, filter: string): boolean {
  return !search && CACHEABLE_FILTERS.includes(filter);
}
