import type { Metadata } from "next";
import Link from "next/link";
import { parseAuditionsSearchParams } from "@/lib/audition/searchParams";
import { getInitialAuditions } from "@/lib/audition/list";
import { CATEGORIES } from "@/lib/categories";
import { AuditionsClient } from "./AuditionsClient";

const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.auditionpass.co.kr";
const PAGE_SIZE = 20;

export function generateMetadata(): Metadata {
  const title = "오디션 탐색";
  const description =
    "오늘 올라온 배우·모델 오디션 공고를 한눈에 확인하고 원클릭으로 지원하세요.";
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      locale: "ko_KR",
      siteName: "오디션패스",
      url: `${BASE_URL}/auditions`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    // 필터·검색 쿼리 변형은 모두 기본 URL로 수렴 (F9 — 리스트 메타 canonical)
    alternates: {
      canonical: "/auditions",
    },
  };
}

export default async function AuditionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const { filter, q } = parseAuditionsSearchParams(params);
  const sort = params.sort === "latest" ? "latest" : "deadline";
  const initialItems = await getInitialAuditions(q, { filter, sort, limit: PAGE_SIZE });

  return (
    <>
      <AuditionsClient
        key={`${filter}/${q}/${sort}`}
        initialItems={initialItems}
        initialFilter={filter}
        initialSearch={q}
        initialSort={sort}
      />

      {/* 서버 렌더 내부 링크 — sitemap 밖에서 카테고리 랜딩을 발견할 유일한 경로 (D4) */}
      <nav className="mt-8 border-t border-gray-100 pt-4" aria-label="분야별 오디션">
        <p className="mb-2 text-xs font-semibold text-gray-400">분야별 오디션</p>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              href={`/auditions/${c.slug}`}
              className="rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600"
            >
              {c.genre}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
