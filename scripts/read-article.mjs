// WebFetch 被擋時用：抓一篇文章，只輸出標題、發布時間和內文，不把整頁 HTML 塞進上下文。
//
//   node scripts/read-article.mjs https://www.bbc.co.uk/news/articles/...
//
// 成功時印出 { url, final_url, status, title, published, text, truncated }；失敗時印出 { url, error }，exit code 1。

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isHttpsUrl } from "./validate.mjs";
import { decodeEntities, toText } from "./fetch-feeds.mjs";

const TIMEOUT_MS = 15_000;
const MAX_CHARS = 6000;
const USER_AGENT = "Mozilla/5.0 (compatible; news-digest/1.0)";
// 不刪 <noscript>：有些網站（例如 4Gamers）把伺服器端產生的內文放在裡面
const NOISE = /<(head|title|script|style|template|nav|header|footer|aside|form|svg|figure)\b[\s\S]*?<\/\1>/gi;
const MIN_LINE = 20; // 沒有 <article> 時，短於這個字數的段落視為選單或按鈕

function* jsonLdNodes(value) {
  if (Array.isArray(value)) for (const v of value) yield* jsonLdNodes(v);
  else if (value && typeof value === "object") {
    yield value;
    if (value["@graph"]) yield* jsonLdNodes(value["@graph"]);
  }
}

function jsonLd(html) {
  const nodes = [];
  for (const [, body] of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      nodes.push(...jsonLdNodes(JSON.parse(body)));
    } catch {
      // 格式壞掉的 JSON-LD 直接略過，改用 <p>
    }
  }
  return nodes;
}

function metaContent(html, key) {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const name = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (name?.toLowerCase() === key) return decodeEntities(/\bcontent\s*=\s*(["'])([\s\S]*?)\1/i.exec(tag)?.[2] ?? "").trim() || null;
  }
  return null;
}

function paragraphs(html) {
  return [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => toText(m[1])).filter(Boolean);
}

// 用 <br> 和區塊結尾切段，給內文不放在 <p> 裡的網站（例如 NOWnews）。\u0000 當分隔記號，不會被 toText 合併掉。
function blockLines(html) {
  const marked = html.replace(/<br\s*\/?>|<\/(?:p|div|h[1-6]|li|blockquote|section|tr)>/gi, "\u0000");
  return toText(marked).split("\u0000").map((s) => s.trim()).filter(Boolean);
}

// <p> 的字數不到整個區塊的一半，代表內文不在 <p> 裡，改用 blockLines。
function articleLines(html) {
  const p = paragraphs(html);
  const blocks = blockLines(html);
  return p.join("").length * 2 >= blocks.join("").length ? p : blocks;
}

export function extractArticle(html) {
  const nodes = jsonLd(html);
  const article = nodes.find((n) => typeof n.articleBody === "string" && n.articleBody.trim());
  const published =
    article?.datePublished ?? nodes.find((n) => typeof n.datePublished === "string")?.datePublished ?? metaContent(html, "article:published_time");
  const title =
    (typeof article?.headline === "string" && article.headline.trim()) ||
    metaContent(html, "og:title") ||
    toText(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]) ||
    null;

  let text = article ? toText(article.articleBody) : "";
  if (!text) {
    const clean = html.replace(/<!--[\s\S]*?-->/g, " ").replace(NOISE, " ");
    // 有好幾個 <article>（例如延伸閱讀）時，取段落最多字的那個
    const best = [...clean.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)]
      .map((m) => articleLines(m[1]))
      .sort((a, b) => b.join("").length - a.join("").length)[0];
    // 沒有 <article> 時（例如巴哈姆特 GNN），<p> 和 <br> 兩種切法都試，去掉短行後取字數多的
    const fallback = [paragraphs(clean), blockLines(clean)]
      .map((lines) => lines.filter((l) => l.length >= MIN_LINE))
      .sort((a, b) => b.join("").length - a.join("").length)[0];
    text = (best?.length ? best : fallback).join("\n\n");
  }

  const truncated = text.length > MAX_CHARS;
  return { title, published: published ?? null, text: truncated ? text.slice(0, MAX_CHARS) : text, truncated };
}

export async function readArticle(url, { fetchImpl = fetch } = {}) {
  if (!isHttpsUrl(url)) throw new Error("只接受 https:// 網址");
  let res;
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": USER_AGENT } });
  } catch (e) {
    throw new Error(e.name === "TimeoutError" ? "timeout" : e.message);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const finalUrl = res.url || url;
  if (!isHttpsUrl(finalUrl)) throw new Error(`被轉址到非 https 網址：${finalUrl}`);
  const type = res.headers.get("content-type") ?? "";
  if (type && !/html/i.test(type)) throw new Error(`不是 HTML（${type}）`);

  // shortcut: 一律當 UTF-8 解碼；遇到 Big5 等舊編碼的網站時再依 charset 解碼。
  const article = extractArticle(await res.text());
  if (!article.text) throw new Error("找不到內文（沒有 articleBody 也沒有 <p>）");
  return { url, final_url: finalUrl, status: res.status, ...article };
}

async function main(argv) {
  const url = argv[0];
  try {
    console.log(JSON.stringify(await readArticle(url), null, 1));
    return 0;
  } catch (e) {
    console.log(JSON.stringify({ url: url ?? null, error: e.message }));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
