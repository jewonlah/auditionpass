import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { getAuditionDetail } from "./detail";
import { isCacheableList } from "./filters";

test("상세 조회: UUID 가 아니면 요청 없이 null, DB 500 은 던진다", async t => {
  let requests = 0;
  const server = createServer((_req, res) => {
    requests++;
    res.writeHead(500, { "Content-Type": "application/json" }).end('{"message":"unavailable"}');
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const previous = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY };
  process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${address.port}`;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "local-test-key";
  t.after(() => {
    server.closeAllConnections();
    server.close();
    process.env.NEXT_PUBLIC_SUPABASE_URL = previous.url;
    process.env.SUPABASE_SERVICE_ROLE_KEY = previous.key;
  });

  assert.equal(await getAuditionDetail("not-a-uuid"), null);
  assert.equal(requests, 0);
  await assert.rejects(getAuditionDetail("00000000-0000-4000-8000-000000000000"), /공고를 불러오지 못했습니다/);
  assert.equal(requests, 1);
});

test("캐시는 검색어 없는 알려진 필터만", () => {
  for (const filter of ["전체", "원클릭지원", "사이트지원", "배우", "MC/진행자"]) assert.ok(isCacheableList("", filter));
  assert.ok(!isCacheableList("뮤지컬", "전체"));
  assert.ok(!isCacheableList("", "아무값"));
});
