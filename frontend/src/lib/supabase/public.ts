import { createClient } from "@supabase/supabase-js";
import { fetchWithTimeout } from "./fetch";

// 쿠키 없는 anon 클라이언트 — 공개 데이터 조회 전용(RLS 적용). ISR·캐시 함수 안에서도 쓸 수 있다.
export function createPublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false }, global: { fetch: fetchWithTimeout } },
  );
}
