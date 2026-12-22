const MAX_PAGES = 5;
const MAX_HTML_CHARS = 1_000_000;
const MAX_ROBOTS_CHARS = 256_000;
const MAX_REQUEST_CHARS = 12_000;
const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT_MS = 9_000;
const USER_AGENT = "CLICKAIResearchBot";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}
function timeoutSignal(ms = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort("timeout"), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}
async function readLimitedText(response, maxBytes) {
  const declared = Number(response.headers?.get("content-length") || 0);
  if (declared > maxBytes) throw new Error("Ответ превышает допустимый размер.");
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let output = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Ответ превышает допустимый размер.");
      }
      output += decoder.decode(value, { stream: true });
    }
    output += decoder.decode();
    return output;
  } catch (error) {
    try { await reader.cancel(); } catch { /* Stream is already closed. */ }
    throw error;
  }
}
function isIpv4Literal(host) {
  return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
}
function isPublicIpv4(value) {
  if (!isIpv4Literal(value)) return false;
  const octets = value.split(".").map(Number);
  if (octets.some(n => n < 0 || n > 255)) return false;
  const [a, b, c] = octets;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && c === 0) || (b === 0 && c === 2))) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a === 255) return false;
  return true;
}
function isPublicIpv6(value) {
  const ip = value.toLowerCase().replace(/^\[|\]$/g, "");
  if (!ip.includes(":")) return false;
  if (ip.startsWith("::ffff:")) {
    const mapped = ip.slice(7);
    return mapped.includes(".") ? isPublicIpv4(mapped) : false;
  }
  if (ip === "::" || ip === "::1" || ip.startsWith("fc") || ip.startsWith("fd")) return false;
  if (/^fe[89ab]/.test(ip) || ip.startsWith("ff") || ip.startsWith("2001:db8")) return false;
  const first = Number.parseInt(ip.split(":")[0] || "0", 16);
  return Number.isFinite(first) && (first & 0xe000) === 0x2000;
}
function validateTargetUrl(input) {
  let url;
  try { url = new URL(input); } catch { throw new Error("Введите корректный адрес сайта."); }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:") throw new Error("Для безопасного сбора поддерживаются только HTTPS-сайты.");
  if (url.username || url.password) throw new Error("Адрес с логином или паролем не принимается.");
  if (url.port && url.port !== "443") throw new Error("Разрешён только стандартный HTTPS-порт.");
  if (!host || host.includes(":") || isIpv4Literal(host) || host === "localhost" || !host.includes(".")) {
    throw new Error("Локальные адреса и IP-адреса не принимаются.");
  }
  const blockedSuffixes = [".localhost", ".local", ".internal", ".test", ".invalid", ".example", ".onion", ".arpa"];
  if (blockedSuffixes.some(suffix => host.endsWith(suffix))) throw new Error("Этот тип домена не поддерживается.");
  url.hash = "";
  return url;
}
async function assertPublicHost(host, fetchImpl) {
  const answers = [];
  for (const type of ["A", "AAAA"]) {
    const dnsUrl = "https://cloudflare-dns.com/dns-query?name=" + encodeURIComponent(host) + "&type=" + type;
    const timeout = timeoutSignal(4_000);
    try {
      const response = await fetchImpl(dnsUrl, {
        headers: { accept: "application/dns-json" }, redirect: "error", signal: timeout.signal
      });
      if (!response || !response.ok) throw new Error("Не удалось безопасно проверить DNS-адрес сайта.");
      const payload = JSON.parse(await readLimitedText(response, 64_000));
      if (payload.Status !== 0 && payload.Status !== 3) throw new Error("DNS-проверка сайта завершилась ошибкой.");
      for (const answer of payload.Answer || []) {
        if (answer.type === 1 || answer.type === 28) answers.push(answer.data);
      }
    } finally { timeout.clear(); }
  }
  if (!answers.length) throw new Error("У сайта не найден публичный IP-адрес.");
  for (const address of answers) {
    const safe = address.includes(":") ? isPublicIpv6(address) : isPublicIpv4(address);
    if (!safe) throw new Error("Сайт разрешается в непубличный IP-адрес; запрос остановлен.");
  }
}
async function fetchSameHost(inputUrl, originHost, fetchImpl, headers = {}) {
  let current = new URL(inputUrl);
  for (let attempt = 0; attempt <= MAX_REDIRECTS; attempt++) {
    current = validateTargetUrl(current.href);
    if (current.hostname.toLowerCase() !== originHost.toLowerCase()) {
      throw new Error("Переход на другой домен остановлен для безопасности.");
    }
    await assertPublicHost(current.hostname, fetchImpl);
    const timeout = timeoutSignal();
    let response;
    try {
      response = await fetchImpl(current.href, {
        method: "GET",
        headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,text/plain;q=0.8,*/*;q=0.1", ...headers },
        redirect: "manual", signal: timeout.signal
      });
    } catch (error) {
      timeout.clear();
      throw error;
    }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      timeout.clear();
      const location = response.headers.get("location");
      if (!location || attempt === MAX_REDIRECTS) throw new Error("Слишком много перенаправлений или отсутствует адрес перехода.");
      current = new URL(location, current);
      continue;
    }
    return { response, finalUrl: current.href, clearTimeout: timeout.clear };
  }
  throw new Error("Не удалось получить страницу после перенаправлений.");
}
function parseRobotsRules(text) {
  const groups = [];
  let agents = [];
  let rules = [];
  const flush = () => {
    if (agents.length) groups.push({ agents: agents.slice(), rules: rules.slice() });
    agents = []; rules = [];
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (rules.length) flush();
      agents.push(value.toLowerCase());
    } else if ((key === "allow" || key === "disallow") && agents.length && value) {
      rules.push({ type: key, value });
    }
  }
  flush();
  return groups
    .filter(group => group.agents.includes("*") || group.agents.includes(USER_AGENT.toLowerCase()))
    .flatMap(group => group.rules);
}
function robotsAllows(pathname, rules) {
  let best = null;
  const slash = String.fromCharCode(92);
  const meta = ".+?^$()|[]{}" + slash;
  for (const rule of rules) {
    const anchored = rule.value.endsWith("$");
    const raw = anchored ? rule.value.slice(0, -1) : rule.value;
    const escaped = raw.split("*").map(part => [...part]
      .map(char => meta.includes(char) ? slash + char : char)
      .join("")).join(".*");
    const pattern = new RegExp("^" + escaped + (anchored ? "$" : ""));
    if (pattern.test(pathname) && (!best || rule.value.length > best.value.length ||
      (rule.value.length === best.value.length && rule.type === "allow"))) best = rule;
  }
  return !best || best.type === "allow";
}
function decodeEntities(value) {
  return value.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)));
}
function attribute(tag, name) {
  const escaped = name.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
  const match = tag.match(new RegExp("\\b" + escaped + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i"));
  return match ? decodeEntities(match[1] || match[2] || match[3] || "").trim() : "";
}
function parsePage(html, pageUrl) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeEntities(titleMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim() : "";
  let description = "";
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  const canonicalTag = linkTags.find(item => attribute(item, "rel").toLowerCase().split(/\s+/).includes("canonical"));
  let canonical = "";
  if (canonicalTag) {
    try { canonical = new URL(attribute(canonicalTag, "href"), pageUrl).href; } catch { /* Invalid canonical is ignored. */ }
  }
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const key = (attribute(tag, "name") || attribute(tag, "property")).toLowerCase();
    if (key === "description" || key === "og:description") {
      description = attribute(tag, "content");
      if (description) break;
    }
  }
  const headings = [];
  for (const match of html.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const text = decodeEntities(match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
    if (text) headings.push({ level: Number(match[1]), text: text.slice(0, 240) });
    if (headings.length >= 20) break;
  }
  const jsonLd = [];
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { jsonLd.push(JSON.parse(match[1].trim())); } catch { /* Invalid JSON-LD is ignored. */ }
    if (jsonLd.length >= 8) break;
  }
  const links = [];
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = decodeEntities(match[1] || match[2] || match[3] || "").trim();
    const label = decodeEntities((match[4] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).trim();
    if (!href || /^(?:#|mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    try {
      const target = new URL(href, pageUrl);
      if (target.protocol === "https:" && target.hostname === new URL(pageUrl).hostname) {
        target.hash = ""; target.search = "";
        links.push({ url: target.href, label: label.slice(0, 120) });
      }
    } catch { /* Invalid links are ignored. */ }
    if (links.length >= 100) break;
  }
  const text = decodeEntities(html.replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(header|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|section|article|h[1-6]|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/[ \t\f\v]+/g, " ").replace(/\n\s+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")).trim().slice(0, 12_000);
  return { url: pageUrl, title: title.slice(0, 300), description: description.slice(0, 700),
    canonical, headings, text, structured_data: jsonLd, links };
}
function rankInternalLinks(links, originHost, alreadySeen) {
  const scores = new Map();
  const keywords = [
    ["price", 6], ["pricing", 6], ["цены", 6], ["стоимость", 6], ["тариф", 6],
    ["service", 5], ["services", 5], ["услуг", 5], ["каталог", 5], ["product", 5], ["товар", 5],
    ["about", 4], ["о-нас", 4], ["компан", 4], ["контакт", 3], ["contact", 3],
    ["delivery", 2], ["достав", 2], ["faq", 1], ["blog", 1]
  ];
  for (const link of links) {
    try {
      const url = new URL(link.url);
      if (url.hostname !== originHost || alreadySeen.has(url.href)) continue;
      if (/\.(?:pdf|jpg|jpeg|png|gif|webp|svg|zip|mp4|mp3|docx?|xlsx?)$/i.test(url.pathname)) continue;
      const haystack = (url.pathname + " " + link.label).toLowerCase();
      let score = 0;
      for (const [word, weight] of keywords) if (haystack.includes(word)) score += weight;
      if (url.pathname === "/" || url.pathname.length < 2) score = -1;
      if (score > 0) scores.set(url.href, Math.max(scores.get(url.href) || 0, score));
    } catch { /* Ignore malformed URLs. */ }
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(entry => entry[0]);
}
async function readRobots(origin, fetchImpl) {
  const { response, clearTimeout } = await fetchSameHost(new URL("/robots.txt", origin).href, new URL(origin).hostname, fetchImpl,
    { accept: "text/plain,*/*;q=0.1" });
  try {
    if (response.status === 404 || response.status === 410) return [];
    if (!response.ok) throw new Error("Не удалось прочитать robots.txt; сбор остановлен.");
    return parseRobotsRules(await readLimitedText(response, MAX_ROBOTS_CHARS));
  } finally { clearTimeout(); }
}
async function collectSite(input, options = {}) {
  const fetchImpl = options.fetchImpl || fetch;
  const now = options.now || (() => new Date().toISOString());
  const startUrl = validateTargetUrl(input);
  const originHost = startUrl.hostname.toLowerCase();
  await assertPublicHost(originHost, fetchImpl);
  const rules = await readRobots(startUrl.origin, fetchImpl);
  const queue = [startUrl.href];
  const seen = new Set();
  const pages = [];
  const warnings = [];
  while (queue.length && pages.length < MAX_PAGES) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    const pathname = new URL(url).pathname || "/";
    if (!robotsAllows(pathname, rules)) {
      warnings.push("Страница закрыта правилами robots.txt: " + pathname);
      continue;
    }
    try {
      const { response, finalUrl, clearTimeout } = await fetchSameHost(url, originHost, fetchImpl);
      let parsed;
      try {
        if (!response.ok) {
          warnings.push("Страница вернула HTTP " + response.status + ": " + url);
          continue;
        }
        const contentType = (response.headers.get("content-type") || "").toLowerCase();
        if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
          warnings.push("Пропущен не-HTML ресурс: " + url);
          continue;
        }
        const html = await readLimitedText(response, MAX_HTML_CHARS);
        parsed = parsePage(html, finalUrl);
      } finally {
        clearTimeout();
      }
      pages.push({ source_id: "source-" + (pages.length + 1), fetched_at: now(), ...parsed });
      const candidates = rankInternalLinks(parsed.links, originHost, seen);
      for (const candidate of candidates) {
        if (!queue.includes(candidate) && !seen.has(candidate) && queue.length < MAX_PAGES) queue.push(candidate);
      }
    } catch (error) {
      warnings.push("Не удалось получить " + url + ": " + (error?.message || "ошибка запроса"));
    }
  }
  if (!pages.length) throw new Error(warnings[0] || "Не удалось получить доступные HTML-страницы сайта.");
  return {
    status: "collected_with_limitations",
    input_url: startUrl.href,
    checked_at: now(),
    pages_collected: pages.length,
    page_limit: MAX_PAGES,
    sources: pages.map(page => ({
      id: page.source_id,
      url: page.url,
      title: page.title,
      fetched_at: page.fetched_at
    })),
    pages,
    warnings
  };
}
function corsHeaders(origin, env) {
  const configured = (env.ALLOWED_ORIGINS || "https://goreevm.github.io,http://localhost:4173")
    .split(",").map(value => value.trim()).filter(Boolean);
  if (!origin || !configured.includes(origin)) return null;
  return { "access-control-allow-origin": origin, "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type", "access-control-max-age": "600", vary: "Origin" };
}
function constantTimeEqual(left, right) {
  const a = new TextEncoder().encode(String(left));
  const b = new TextEncoder().encode(String(right));
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i++) difference |= (a[i] || 0) ^ (b[i] || 0);
  return difference === 0;
}
async function handleRequest(request, env = {}) {
  const origin = request.headers.get("origin") || "";
  const cors = corsHeaders(origin, env);
  if (origin && !cors) return json({ error: "Запрос с этого домена не разрешён." }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors || {} });
  if (request.method !== "POST") return json({ error: "Используйте POST-запрос." }, 405, cors || {});
  if (typeof env.COLLECTOR_TOKEN !== "string" || !env.COLLECTOR_TOKEN) {
    return json({ error: "Сборщик не настроен: отсутствует серверный токен доступа." }, 503, cors || {});
  }
  const suppliedToken = request.headers.get("x-clickai-token") || "";
  if (!constantTimeEqual(suppliedToken, env.COLLECTOR_TOKEN)) {
    return json({ error: "Доступ к сборщику не разрешён." }, 401, cors || {});
  }
  if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
    return json({ error: "Ожидается JSON-запрос." }, 415, cors || {});
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_REQUEST_CHARS) return json({ error: "Слишком большой запрос." }, 413, cors || {});
  let bodyText;
  try {
    bodyText = await readLimitedText(request, MAX_REQUEST_CHARS);
    if (bodyText.length > MAX_REQUEST_CHARS) return json({ error: "Слишком большой запрос." }, 413, cors || {});
  } catch { return json({ error: "Не удалось прочитать запрос." }, 400, cors || {}); }
  let body;
  try { body = JSON.parse(bodyText); } catch { return json({ error: "Проверьте формат отправленных данных." }, 400, cors || {}); }
  if (!body || typeof body.url !== "string" || !body.url.trim()) {
    return json({ error: "Укажите URL официального сайта конкурента." }, 400, cors || {});
  }
  try {
    const result = await collectSite(body.url.trim());
    return json(result, 200, cors || {});
  } catch (error) {
    return json({ error: error?.message || "Не удалось выполнить сбор." }, 422, cors || {});
  }
}
export { assertPublicHost, collectSite, handleRequest, isPublicIpv4, isPublicIpv6,
  parseRobotsRules, robotsAllows, validateTargetUrl };
export default { async fetch(request, env) { return handleRequest(request, env); } };
