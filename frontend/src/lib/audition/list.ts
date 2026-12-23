import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { isCacheableList } from "./filters";
import { fetchAuditions } from "./query";
import type { Audition } from "@/types";

interface ListOptions {
  filter: string;
  category?: string;
  sort: "deadline" | "latest";
  limit: number;
}

// 조회 실패는 fetchAuditions 가 던지므로 캐시에 남지 않는다.
const getCachedAuditions = unstable_cache(
  (options: ListOptions) => fetchAuditions(createPublicClient(), { ...options, search: "" }),
  ["auditions-first-page"],
  { revalidate: 300, tags: ["auditions"] },
);

/**
 * 탐색 리스트 첫 페이지 서버 페치 — SSR 전환(F7+F9).
 *
 * apply_email은 select 자체에서 제외한다(`AUDITION_LIST_COLUMNS`는 클라이언트
 * fetch(AuditionsClient)와 공유하는 단일 소스, 36 §4). apply_email:null은 타입(Audition)을
 * 맞추기 위한 표기일 뿐, 실제로 DB에서 가져오지도 않는다 — 초기 HTML/RSC 페이로드는
 * 크롤러가 그대로 읽어가는 층이라 노출 표면이 크다.
 */
export async function getInitialAuditions(search: string, options: ListOptions): Promise<Audition[]> {
  if (isCacheableList(search, options.filter)) return getCachedAuditions(options);
  return fetchAuditions(createPublicClient(), { ...options, search });
}
