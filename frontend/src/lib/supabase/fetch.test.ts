import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { createTimeoutFetch, timeoutFor } from "./fetch";

test("읽기·인증은 8초, 쓰기·RPC·Storage 는 25초", () => {
  const base = "https://x.supabase.co";
  assert.equal(timeoutFor("GET", `${base}/rest/v1/auditions`), 8000);
  assert.equal(timeoutFor("head", `${base}/rest/v1/auditions`), 8000);
  assert.equal(timeoutFor("POST", `${base}/auth/v1/token`), 8000);
  assert.equal(timeoutFor("PATCH", `${base}/rest/v1/auditions`), 25000);
  assert.equal(timeoutFor("POST", `${base}/rest/v1/rpc/claim`), 25000);
  assert.equal(timeoutFor("GET", `${base}/storage/v1/object/a`), 25000);
});

test("응답 없는 서버는 끊고, 호출자의 abort 도 유지한다", { timeout: 1000 }, async t => {
  const server = createServer(() => {}).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = `http://127.0.0.1:${address.port}/rest/v1/x`;

  await assert.rejects(createTimeoutFetch(() => 50)(url), { name: "TimeoutError" });
  await assert.rejects(createTimeoutFetch(() => 50)(new Request(url)), { name: "TimeoutError" });

  const slow = createTimeoutFetch(() => 60_000);
  const caller = new AbortController();
  setTimeout(() => caller.abort(), 20);
  await assert.rejects(slow(new URL(url), { signal: caller.signal }), { name: "AbortError" });
  const other = new AbortController();
  setTimeout(() => other.abort(), 20);
  await assert.rejects(slow(new Request(url, { signal: other.signal })), { name: "AbortError" });
});

test("signal 이 무시돼도(Next 백그라운드 재검증) 제한 시간에 끊는다", async (t) => {
  t.mock.method(globalThis, "fetch", () => new Promise<Response>(() => {}));
  // AbortSignal.timeout 은 unref 타이머라 이벤트 루프를 붙잡아 둔다.
  const keepAlive = setTimeout(() => {}, 1000);
  t.after(() => clearTimeout(keepAlive));
  await assert.rejects(createTimeoutFetch(() => 30)("http://localhost/rest/v1/x"), { name: "TimeoutError" });
});
