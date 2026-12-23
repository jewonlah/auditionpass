"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { Button } from "@/components/ui/Button";

/** (main) 영역 에러 바운더리 — 헤더·하단 탭은 남기고 본문만 안내로 바꾼다. */
export default function MainError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex flex-col items-center py-16 text-center">
      <h1 className="text-[20px] font-bold text-gray-900">화면을 불러오지 못했어요</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-gray-600">
        잠시 후 다시 시도해주세요.
      </p>
      <Button type="button" size="lg" className="mt-8 w-full" onClick={() => unstable_retry()}>
        다시 시도
      </Button>
      <Link href="/auditions" className="mt-3 p-3 text-[15px] font-semibold text-primary underline">
        오디션 목록으로
      </Link>
    </div>
  );
}
