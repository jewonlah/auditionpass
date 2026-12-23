import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { todayKST } from "@/lib/utils";
import { CATEGORIES } from "@/lib/categories";
import { fetchWithTimeout } from "@/lib/supabase/fetch";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.auditionpass.co.kr";

// 2026-09-20: 운영 응답이 9/13 빌드 산출물에 고정됨(Age > 7일).
// 검색엔진 요청 시 현재 공개 공고를 조회한다. 실패를 빈/부분 사이트맵 200으로 숨기지 않는다.
// 요청마다 DB 를 치지 않도록 CDN 캐시(1시간)는 next.config.ts 의 /sitemap.xml 헤더가 맡는다.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const PAGE = 1000;              // Supabase 한 번에 가져올 행 수
const MAX_SITEMAP_URLS = 50000; // sitemaps.org 상한

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 활성 공고가 1건 이상인 카테고리만 sitemap에 올린다 — 아래 auditionPages 조회 결과에서
  // genre를 그대로 집계해 판단한다(추가 쿼리 없음, D4).
  let activeGenres = new Set<string>();

  // 정적 페이지
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${BASE_URL}/start`, changeFrequency: "monthly", priority: 0.8 },
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/auditions`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/community`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.7,
    },
    // 약관·처리방침은 가입 전 확인 문서이자 소셜 로그인 심사 요건이라 색인 대상이다
    {
      url: `${BASE_URL}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/signup`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    // /pricing은 301 → `/` 처리 후 sitemap에서 제거 (F11 — 라우트 변경 시 301 + sitemap 동시 갱신)
  ];

  // 동적 페이지: 활성 오디션 상세 페이지
  let auditionPages: MetadataRoute.Sitemap = [];

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { fetch: fetchWithTimeout } }
    );

    const today = todayKST(); // UTC 사용 시 KST 자정~09시에 마감 공고가 sitemap에 잔류
    // auditions에는 updated_at 컬럼이 없다(created_at만) — updated_at 조회 시 쿼리 전체가
    // 에러로 죽어 sitemap이 정적 4개 URL로 굳는다 (2026-08-25 배포 실측)
    // 2026-08-28: limit(500) 이었다. 활성 공고가 4,400여 건인데 500건만 제출하고 있었다 —
    // 나머지는 내부 링크로만 발견돼야 해서 사실상 색인 밖이었다. 페이지네이션으로 전량 제출한다.
    // (사이트맵 1개당 50,000 URL 이 상한이라 현재 규모는 한 파일로 충분하다)
    const rows: {
      id: string;
      created_at: string;
      genre: string | null;
      category: string | null;
    }[] = [];
    for (let from = 0; from < MAX_SITEMAP_URLS; from += PAGE) {
      const { data, error } = await supabase
        .from("public_auditions")
        .select("id, created_at, genre, category")
        .eq("is_active", true)
        .in("review_status", ["auto", "approved"])
        .or(`deadline.gte.${today},deadline.is.null`)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw new Error("Sitemap audition query failed");
      if (!data?.length) break;
      rows.push(...data);
      if (data.length < PAGE) break;
    }

    auditionPages = rows.map((a) => ({
      url: `${BASE_URL}/audition/${a.id}`,
      lastModified: new Date(a.created_at),
      // 공고 본문은 수집 후 거의 바뀌지 않는다. daily 로 두면 크롤 예산만 낭비된다.
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

    // category(007, 14개 상세 분류) 우선, 백필 누락 행은 genre로 폴백 — auditions/page.tsx와 동일 원칙.
    activeGenres = new Set(
      rows.map((a) => a.category ?? a.genre).filter((g): g is string => !!g)
    );
  } catch (e) {
    console.error("[sitemap] 생성 실패", e);
    throw e;
  }

  // 동적 페이지: 활성 커뮤니티 글 상세 (F9 — 커뮤니티 상세 SSR·메타 전환과 짝)
  let communityPages: MetadataRoute.Sitemap = [];

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { global: { fetch: fetchWithTimeout } }
    );

    const rows: { id: string; updated_at: string }[] = [];
    for (let from = 0; from < MAX_SITEMAP_URLS; from += PAGE) {
      const { data, error } = await supabase
        .from("community_posts")
        .select("id, updated_at")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .order("id", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw new Error("Sitemap community query failed");
      if (!data?.length) break;
      rows.push(...data);
      if (data.length < PAGE) break;
    }

    communityPages = rows.map((p) => ({
      url: `${BASE_URL}/community/${p.id}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    }));
  } catch (e) {
    console.error("[sitemap] 커뮤니티 URL 생성 실패", e);
    throw e;
  }

  // 카테고리 SEO 랜딩 — 활성 공고가 1건 이상인 slug만 (D7, D4; 12_ia-userflows §1.2)
  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.filter((c) =>
    activeGenres.has(c.genre)
  ).map((c) => ({
    url: `${BASE_URL}/auditions/${c.slug}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: 0.8,
  }));

  return [...staticPages, ...categoryPages, ...auditionPages, ...communityPages];
}
