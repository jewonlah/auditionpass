import { cache } from "react";
import { createServiceRoleClient } from "@/lib/supabase/service";
import type { Audition } from "@/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 공고 상세 단건 — 페이지·메타데이터·JSON-LD·OG 이미지 공용. cache()로 렌더당 1회만 조회한다.
 *
 * 상세는 공개 페이지다. RLS 정책에 걸려 빈 페이지가 나가는 일이 없도록 서비스 클라이언트로
 * 읽되, 필드는 화면에 쓰는 것으로 한정한다(apply_email 은 절대 내보내지 않는다 — 36 §4).
 * DB 에러는 던진다 — 삼키면 반쪽 페이지가 ISR 캐시에 저장된다.
 */
export const getAuditionDetail = cache(async (id: string): Promise<Audition | null> => {
  if (!UUID.test(id)) return null;
  const { data, error } = await createServiceRoleClient()
    .from("public_auditions")
    .select(
      "id,title,company,genre,deadline,description,requirements,source_url,source_name,apply_type,application_ready,oneclick_blocked,is_active,quality_score,review_status,created_at"
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("공고를 불러오지 못했습니다.", { cause: error });
  return (data as Audition | null) ?? null;
});
