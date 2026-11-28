// 抓 routine/sources.json 裡各媒體的 RSS／Atom，輸出時間範圍內的候選新聞（只有標題、網址、時間，不含摘要）。
//
//   node scripts/fetch-feeds.mjs --hours 24
//   node scripts/fetch-feeds.mjs --hours 24 --sources other.json
//
// 某個 feed 失敗時記在 failed_feeds，其他照常輸出，exit code 仍是 0；sources.json 格式錯誤時 exit code 1。

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isHttpsUrl, normalizeUrl } from "./validate.mjs";

const TIMEOUT_MS = 10_000;
const PER_FEED = 15; // 30 則時 41 個 feed 輸出約 137 KB，太佔 token
const REGIONS = ["tw", "intl"];
const USER_AGENT = "Mozilla/5.0 (compatible; news-digest/1.0)";
const NAMED_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, e) => {
    if (e[0] !== "#") return NAMED_ENTITIES[e.toLowerCase()] ?? match;
    const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

// 標籤內容轉成純文字：去掉 CDATA、解碼實體、去掉 HTML 標籤、合併空白。
export function toText(raw) {
  if (!raw) return "";
  const unwrapped = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  return decodeEntities(unwrapped).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function tagContent(block, name) {
  return block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "i"))?.[1];
}

function atomLink(block) {
  for (const [tag] of block.matchAll(/<link\b[^>]*>/gi)) {
    const rel = /\brel\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? "alternate";
    const href = /\bhref\s*=\s*"([^"]*)"/i.exec(tag)?.[1];
    if (rel === "alternate" && href) return decodeEntities(href.trim());
  }
  return "";
}

function parseDate(block) {
  for (const name of ["pubDate", "dc:date", "published", "updated"]) {
    const text = toText(tagContent(block, name));
    const time = Date.parse(text);
    if (text && !Number.isNaN(time)) return new Date(time);
  }
  return null;
}

// shortcut: 用正規表達式解析，不處理巢狀或非 UTF-8 編碼的 feed；遇到解析錯誤的 feed 再換成真正的 XML parser。
export function parseFeed(xml) {
  const blocks = [...xml.matchAll(/<item\b[\s\S]*?<\/item>|<entry\b[\s\S]*?<\/entry>/gi)].map((m) => m[0]);
  if (blocks.length === 0) return null;
  return blocks.map((block) => {
    const guid = toText(tagContent(block, "guid"));
    const url = toText(tagContent(block, "link")) || atomLink(block) || (isHttpsUrl(guid) ? guid : "");
    return { title: toText(tagContent(block, "title")), url, published: parseDate(block) };
  });
}

function toTaipeiIso(date) {
  return new Date(date.getTime() + 8 * 3600_000).toISOString().slice(0, 19) + "+08:00";
}

export function validateSources(data) {
  const errors = [];
  if (!data || typeof data.topics !== "object" || Array.isArray(data.topics)) return ["topics: 必須是 { 領域: [媒體…] } 物件"];
  for (const [topic, list] of Object.entries(data.topics)) {
    if (!Array.isArray(list)) {
      errors.push(`${topic}: 必須是陣列`);
      continue;
    }
    list.forEach((s, i) => {
      const path = `${topic}[${i}]`;
      if (typeof s?.name !== "string" || !s.name.trim()) errors.push(`${path}.name: 必須是非空字串`);
      if (!REGIONS.includes(s?.region)) errors.push(`${path}.region: 必須是 ${REGIONS.join(" 或 ")}`);
      if (!Array.isArray(s?.feeds)) errors.push(`${path}.feeds: 必須是陣列（沒有 RSS 時用 []）`);
      else s.feeds.forEach((url, j) => isHttpsUrl(url) || errors.push(`${path}.feeds[${j}]: 必須是 https 網址`));
      if (s?.brief_only !== undefined && typeof s.brief_only !== "boolean") errors.push(`${path}.brief_only: 必須是 true 或 false`);
    });
  }
  return errors;
}

export async function fetchFeeds(sources, { now = new Date(), hours = 24, fetchImpl = fetch } = {}) {
  const since = new Date(now.getTime() - hours * 3600_000);

  // 同一個 feed 被多個領域列出時只抓一次，候選新聞列出所有領域。
  const feeds = new Map();
  for (const [topic, list] of Object.entries(sources.topics)) {
    for (const s of list) {
      for (const url of s.feeds) {
        const feed = feeds.get(url) ?? { url, source: s.name, region: s.region, brief_only: s.brief_only === true, topics: [] };
        if (!feed.topics.includes(topic)) feed.topics.push(topic);
        feeds.set(url, feed);
      }
    }
  }

  const results = await Promise.all(
    [...feeds.values()].map(async (feed) => {
      try {
        const res = await fetchImpl(feed.url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": USER_AGENT } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const entries = parseFeed(await res.text());
        if (!entries) throw new Error("不是 RSS 或 Atom（找不到 <item> 或 <entry>）");
        const usable = entries.filter((e) => e.title && isHttpsUrl(e.url) && e.published && e.published.getFullYear() > 1970);
        if (usable.length === 0) throw new Error("沒有可用的項目（每一則都缺標題、https 網址或日期）");
        return { feed, entries: usable };
      } catch (e) {
        return { feed, error: e.name === "TimeoutError" ? "timeout" : e.message };
      }
    }),
  );

  const candidates = new Map();
  const failed_feeds = [];
  for (const { feed, entries, error } of results) {
    if (error) {
      failed_feeds.push({ source: feed.source, url: feed.url, error });
      continue;
    }
    entries
      .filter((e) => e.published >= since && e.published <= now)
      .sort((a, b) => b.published - a.published)
      .slice(0, PER_FEED)
      .forEach((e) => {
        const key = normalizeUrl(e.url);
        const existing = candidates.get(key);
        if (existing) {
          for (const t of feed.topics) if (!existing.topics.includes(t)) existing.topics.push(t);
          return;
        }
        candidates.set(key, {
          topics: [...feed.topics],
          source: feed.source,
          region: feed.region,
          brief_only: feed.brief_only,
          title: e.title,
          url: e.url,
          published: toTaipeiIso(e.published),
          time: e.published.getTime(),
        });
      });
  }

  return {
    since: toTaipeiIso(since),
    candidates: [...candidates.values()].sort((a, b) => b.time - a.time).map(({ time, ...c }) => c),
    failed_feeds,
  };
}

function arg(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

async function main(argv) {
  const hours = Number(arg(argv, "--hours") ?? 24);
  const file = resolve(arg(argv, "--sources") ?? "routine/sources.json");
  if (!(hours > 0)) {
    console.error("--hours 必須是正數");
    return 1;
  }
  let sources;
  try {
    sources = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    console.error(`無法讀取 ${file}：${e.message}`);
    return 1;
  }
  const errors = validateSources(sources);
  if (errors.length) {
    console.error(`${file} 格式錯誤：\n  - ${errors.join("\n  - ")}`);
    return 1;
  }
  const { since, candidates, failed_feeds } = await fetchFeeds(sources, { hours });
  // 一則一行：仍是合法 JSON，而且 Read 工具不會因為單行太長而截斷
  const lines = candidates.map((c) => JSON.stringify(c)).join(",\n");
  console.log(`{"since":${JSON.stringify(since)},\n"candidates":[\n${lines}\n],\n"failed_feeds":${JSON.stringify(failed_feeds)}}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
