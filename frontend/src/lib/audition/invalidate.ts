import { revalidatePath, revalidateTag } from "next/cache";

/** 공고를 쓴 뒤 호출 — 상세(ISR)와 목록·랜딩 캐시를 즉시 만료시킨다. 내린 공고가 남으면 안 된다. */
export function revalidateAuditions(ids: readonly string[]) {
  if (!ids.length) return;
  for (const id of new Set(ids)) revalidatePath(`/audition/${id}`);
  revalidateTag("auditions", { expire: 0 });
}
