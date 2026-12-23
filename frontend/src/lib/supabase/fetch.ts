// 서버에서 Supabase 로 나가는 요청의 시간 제한.
// 2026-12 장애: Supabase 가 응답을 멈추자(522) 요청이 Vercel 상한(300초)까지 매달려
// 계정 사용량을 태웠고 계정 전체가 정지됐다.

const READ_TIMEOUT_MS = 8_000;
// 쓰기·RPC·Storage 는 중간에 끊는 위험이 더 커서 넉넉히 둔다.
const WRITE_TIMEOUT_MS = 25_000;

export function timeoutFor(method: string, url: string): number {
  const { pathname } = new URL(url);
  if (pathname.includes("/auth/v1/")) return READ_TIMEOUT_MS;
  if (pathname.includes("/rest/v1/") && /^(GET|HEAD)$/i.test(method)) return READ_TIMEOUT_MS;
  return WRITE_TIMEOUT_MS;
}

export function createTimeoutFetch(limit: typeof timeoutFor = timeoutFor): typeof fetch {
  return (input, init) => {
    const request = input instanceof Request ? input : null;
    const url = input instanceof Request ? input.url : String(input);
    const timeout = AbortSignal.timeout(limit(init?.method ?? request?.method ?? "GET", url));
    const caller = init?.signal ?? request?.signal;
    const signal = caller ? AbortSignal.any([caller, timeout]) : timeout;
    // Next 는 캐시 백그라운드 재검증에서 signal 을 떼고 요청한다(patch-fetch) — 응답 대기도 직접 끊는다.
    const aborted = new Promise<never>((_, reject) => {
      if (signal.aborted) reject(signal.reason);
      else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
    return Promise.race([fetch(input, { ...init, signal }), aborted]);
  };
}

export const fetchWithTimeout = createTimeoutFetch();
