import { test } from "node:test";
import assert from "node:assert/strict";
import { probeFeeds } from "../scripts/probe-feeds.mjs";

const NOW = new Date("2026-11-28T00:00:00Z");
const RSS = `<rss><channel>
  <item><title>A</title><link>https://ok.example.com/a</link><pubDate>Fri, 27 Nov 2026 21:00:00 GMT</pubDate></item>
  <item><title>B</title><link>https://ok.example.com/b</link><pubDate>Fri, 27 Nov 2026 20:00:00 GMT</pubDate></item>
</channel></rss>`;
const ARTICLE = `<article><p>${"內文".repeat(150)}</p></article>`;

const routes = {
  "https://ok.example.com/feed": () => new Response(RSS),
  "https://ok.example.com/a": () => new Response(ARTICLE, { headers: { "content-type": "text/html" } }),
  "https://blocked.example.com/feed": () => new Response("", { status: 403 }),
};
const fetchImpl = async (url) => (routes[url] ?? (() => new Response("", { status: 404 })))();

const sources = {
  topics: {
    國際: [
      { name: "能用的媒體", region: "intl", feeds: ["https://ok.example.com/feed"] },
      { name: "被擋的媒體", region: "intl", feeds: ["https://blocked.example.com/feed"] },
      { name: "沒有 feed", region: "intl", feeds: [] },
    ],
  },
};

test("reports feed status, candidate count and whether the newest article is readable", async () => {
  const rows = await probeFeeds(sources, { now: NOW, fetchImpl });
  assert.deepEqual(rows, [
    { source: "能用的媒體", feed: "ok", candidates: 2, article: "300 字" },
    { source: "被擋的媒體", feed: "HTTP 403", candidates: 0, article: "-" },
  ]);
});

test("reports an article that cannot be read", async () => {
  const blockedArticle = async (url) => (url.endsWith("/a") ? new Response("", { status: 403 }) : fetchImpl(url));
  const [row] = await probeFeeds(sources, { now: NOW, fetchImpl: blockedArticle });
  assert.equal(row.article, "讀不到：HTTP 403");
});
