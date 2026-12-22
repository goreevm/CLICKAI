import test from "node:test";
import assert from "node:assert/strict";
import { collectSite, handleRequest, isPublicIpv4, isPublicIpv6, parseRobotsRules, robotsAllows, validateTargetUrl } from "../workers/competitor-collector/src/index.mjs";

test("URL validation accepts public HTTPS domains only", () => {
  assert.equal(validateTargetUrl("https://example.org/about").hostname, "example.org");
  for (const value of ["http://example.org", "https://localhost", "https://127.0.0.1",
    "https://192.168.1.1", "https://user:pass@example.org", "https://example.org:8443", "https://service.local"]) {
    assert.throws(() => validateTargetUrl(value));
  }
});
test("private and reserved IP ranges are rejected", () => {
  for (const ip of ["10.0.0.1", "127.0.0.1", "169.254.1.2", "172.20.1.1", "192.168.1.1",
    "100.64.0.1", "198.18.0.1", "203.0.113.4", "224.0.0.1"]) assert.equal(isPublicIpv4(ip), false, ip);
  assert.equal(isPublicIpv4("93.184.216.34"), true);
  assert.equal(isPublicIpv6("::1"), false);
  assert.equal(isPublicIpv6("fe80::1"), false);
  assert.equal(isPublicIpv6("2606:4700:4700::1111"), true);
});
test("robots.txt rules are applied with longest-match precedence", () => {
  const rules = parseRobotsRules("User-agent: *\nDisallow: /private\nAllow: /private/public\n");
  assert.equal(robotsAllows("/private/data", rules), false);
  assert.equal(robotsAllows("/private/public/info", rules), true);
  assert.equal(robotsAllows("/services", rules), true);
});
test("collector extracts page facts and follows relevant same-host links", async () => {
  const calls = [];
  const fetchImpl = async input => {
    const url = new URL(String(input));
    calls.push(url.href);
    if (url.hostname === "cloudflare-dns.com") {
      const type = url.searchParams.get("type");
      return new Response(JSON.stringify({ Status: 0, Answer: type === "A" ? [{ type: 1, data: "93.184.216.34" }] : [] }),
        { status: 200, headers: { "content-type": "application/dns-json" } });
    }
    if (url.pathname === "/robots.txt") return new Response("User-agent: *\nDisallow: /hidden\n",
      { status: 200, headers: { "content-type": "text/plain" } });
    if (url.pathname === "/") return new Response(
      '<html><head><title>Тестовая компания</title><meta name="description" content="Описание компании"><link rel="canonical" href="https://example.org/"></head><body><h1>Главное предложение</h1><p>Компания оказывает услуги.</p><a href="/services">Услуги</a><a href="/hidden">Скрытая страница</a><script type="application/ld+json">{"@type":"Organization","name":"Тестовая компания"}</script></body></html>',
      { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    if (url.pathname === "/services") return new Response(
      "<html><head><title>Услуги и цены</title></head><body><h1>Услуги</h1><p>Пакет от 1000 рублей.</p></body></html>",
      { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
    return new Response("Not found", { status: 404 });
  };
  const result = await collectSite("https://example.org", { fetchImpl, now: () => "2026-12-23T12:00:00.000Z" });
  assert.equal(result.pages_collected, 2);
  assert.equal(result.pages[0].title, "Тестовая компания");
  assert.equal(result.pages[0].description, "Описание компании");
  assert.equal(result.pages[0].structured_data[0].name, "Тестовая компания");
  assert.equal(result.pages[1].url, "https://example.org/services");
  assert.ok(result.sources.every(source => source.url.startsWith("https://example.org/")));
  assert.ok(calls.some(url => url.endsWith("/robots.txt")));
  assert.ok(!calls.some(url => url.endsWith("/hidden")));
});
test("collector refuses DNS answers pointing to private networks", async () => {
  const fetchImpl = async input => {
    const url = new URL(String(input));
    if (url.hostname === "cloudflare-dns.com") return new Response(JSON.stringify({
      Status: 0, Answer: url.searchParams.get("type") === "A" ? [{ type: 1, data: "127.0.0.1" }] : []
    }), { status: 200, headers: { "content-type": "application/dns-json" } });
    throw new Error("Target fetch must not happen");
  };
  await assert.rejects(() => collectSite("https://example.org", { fetchImpl }), /непубличный IP/);
});
test("HTTP handler validates method, JSON body and CORS origin", async () => {
  const getResponse = await handleRequest(new Request("https://worker.example/api", { method: "GET" }), {});
  assert.equal(getResponse.status, 405);
  const invalidOrigin = await handleRequest(new Request("https://worker.example/api", {
    method: "POST", headers: { origin: "https://attacker.example", "content-type": "application/json" },
    body: JSON.stringify({ url: "https://example.org" })
  }), {});
  assert.equal(invalidOrigin.status, 403);
  const missingUrl = await handleRequest(new Request("https://worker.example/api", {
    method: "POST", headers: { "content-type": "application/json", "x-clickai-token": "test-secret" },
    body: JSON.stringify({})
  }), { COLLECTOR_TOKEN: "test-secret" });
  assert.equal(missingUrl.status, 400);
  const unauthorized = await handleRequest(new Request("https://worker.example/api", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: "https://example.org" })
  }), { COLLECTOR_TOKEN: "test-secret" });
  assert.equal(unauthorized.status, 401);
  const missingSecret = await handleRequest(new Request("https://worker.example/api", {
    method: "POST", headers: { "content-type": "application/json", "x-clickai-token": "test-secret" },
    body: JSON.stringify({ url: "https://example.org" })
  }), {});
  assert.equal(missingSecret.status, 503);
});
