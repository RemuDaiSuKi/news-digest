import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseFeed, fetchFeeds, validateSources } from "../scripts/fetch-feeds.mjs";

const RSS = readFileSync(new URL("./fixtures/rss2.xml", import.meta.url), "utf8");
const ATOM = readFileSync(new URL("./fixtures/atom.xml", import.meta.url), "utf8");
const NOW = new Date("2026-11-28T00:00:00Z"); // 台北 11/28 08:00

// 依網址回傳固定內容的假 fetch；值是字串就當 200 回應，是數字就當 HTTP 狀態碼，是 Error 就拒絕。
function fakeFetch(routes, calls = []) {
  return async (url) => {
    calls.push(url);
    const route = routes[url];
    if (route instanceof Error) throw route;
    if (typeof route === "number") return new Response("", { status: route });
    if (route === undefined) return new Response("", { status: 404 });
    return new Response(route, { status: 200 });
  };
}

function sources(topics) {
  return { topics };
}

describe("parseFeed", () => {
  test("reads RSS 2.0 titles, links and dates, decoding CDATA and entities", () => {
    const entries = parseFeed(RSS);
    assert.equal(entries.length, 5);
    assert.equal(entries[0].title, "AI 晶片 需求 大增");
    assert.equal(entries[0].url, "https://example.com/news/1?utm=rss&a=1");
    assert.equal(entries[0].published.toISOString(), "2026-11-27T21:00:00.000Z");
    assert.equal(entries[1].title, 'Apple & Google 簽約 — "合作"');
    assert.equal(entries[1].url, "https://example.com/news/2");
    assert.equal(entries[1].published.toISOString(), "2026-11-27T19:00:00.000Z");
  });

  test("leaves published empty when an item has no date", () => {
    assert.equal(parseFeed(RSS)[4].published, null);
  });

  test("reads Atom entries, preferring the alternate link and the published date", () => {
    const entries = parseFeed(ATOM);
    assert.equal(entries.length, 2);
    assert.equal(entries[0].title, "Model launch today");
    assert.equal(entries[0].url, "https://atom.example.com/a/1");
    assert.equal(entries[0].published.toISOString(), "2026-11-27T12:00:00.000Z");
  });

  test("falls back to the updated date and a link without rel in Atom", () => {
    const [, second] = parseFeed(ATOM);
    assert.equal(second.url, "https://atom.example.com/a/2");
    assert.equal(second.published.toISOString(), "2026-11-27T23:30:00.000Z");
  });

  test("returns null for a page that is not a feed", () => {
    assert.equal(parseFeed("<html><body>Not a feed</body></html>"), null);
  });
});

describe("fetchFeeds", () => {
  const oneFeed = sources({
    AI: [{ name: "範例媒體", region: "tw", feeds: ["https://example.com/feed"] }],
  });

  test("keeps only https items inside the time window, in Taipei time", async () => {
    const result = await fetchFeeds(oneFeed, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": RSS }) });
    assert.equal(result.since, "2026-11-27T08:00:00+08:00");
    assert.deepEqual(
      result.candidates.map((c) => [c.url, c.published]),
      [
        ["https://example.com/news/1?utm=rss&a=1", "2026-11-28T05:00:00+08:00"],
        ["https://example.com/news/2", "2026-11-28T03:00:00+08:00"],
      ],
    );
    assert.deepEqual(result.failed_feeds, []);
  });

  test("outputs the source, region, topics and brief_only of each candidate, without the description", async () => {
    const result = await fetchFeeds(oneFeed, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": RSS }) });
    assert.deepEqual(result.candidates[0], {
      topics: ["AI"],
      source: "範例媒體",
      region: "tw",
      brief_only: false,
      title: "AI 晶片 需求 大增",
      url: "https://example.com/news/1?utm=rss&a=1",
      published: "2026-11-28T05:00:00+08:00",
    });
  });

  test("fetches a feed shared by two topics once and lists both topics", async () => {
    const calls = [];
    const shared = sources({
      AI: [{ name: "範例媒體", region: "tw", feeds: ["https://example.com/feed"] }],
      科技: [{ name: "範例媒體", region: "tw", feeds: ["https://example.com/feed"] }],
    });
    const result = await fetchFeeds(shared, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": RSS }, calls) });
    assert.equal(calls.length, 1);
    assert.deepEqual(result.candidates[0].topics, ["AI", "科技"]);
  });

  test("lists an article once when two feeds contain it", async () => {
    const twoFeeds = sources({
      AI: [{ name: "範例媒體", region: "tw", feeds: ["https://example.com/feed", "https://example.com/feed-ai"] }],
    });
    const fetchImpl = fakeFetch({ "https://example.com/feed": RSS, "https://example.com/feed-ai": RSS });
    const result = await fetchFeeds(twoFeeds, { now: NOW, hours: 24, fetchImpl });
    assert.equal(result.candidates.length, 2);
  });

  test("records a feed that returns an HTTP error and still outputs the others", async () => {
    const mixed = sources({
      AI: [
        { name: "壞掉的媒體", region: "intl", feeds: ["https://broken.example.com/feed"] },
        { name: "範例媒體", region: "tw", feeds: ["https://example.com/feed"] },
      ],
    });
    const fetchImpl = fakeFetch({ "https://broken.example.com/feed": 404, "https://example.com/feed": RSS });
    const result = await fetchFeeds(mixed, { now: NOW, hours: 24, fetchImpl });
    assert.deepEqual(result.failed_feeds, [{ source: "壞掉的媒體", url: "https://broken.example.com/feed", error: "HTTP 404" }]);
    assert.equal(result.candidates.length, 2);
  });

  test("records a timeout as timeout", async () => {
    const timeout = Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    const result = await fetchFeeds(oneFeed, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": timeout }) });
    assert.deepEqual(result.failed_feeds, [{ source: "範例媒體", url: "https://example.com/feed", error: "timeout" }]);
  });

  test("records a page that is not a feed", async () => {
    const fetchImpl = fakeFetch({ "https://example.com/feed": "<html><body>Not a feed</body></html>" });
    const result = await fetchFeeds(oneFeed, { now: NOW, hours: 24, fetchImpl });
    assert.match(result.failed_feeds[0].error, /RSS|Atom/);
  });

  test("records a feed whose items have no usable title, https link and date", async () => {
    const empty = "<rss><channel><item><title><![CDATA[]]></title><link></link><pubDate>Thu, 01 Jan 1970 08:00:00 +0800</pubDate></item></channel></rss>";
    const undated = "<rss><channel><item><title>A</title><link>https://example.com/a</link></item></channel></rss>";
    for (const body of [empty, undated]) {
      const result = await fetchFeeds(oneFeed, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": body }) });
      assert.match(result.failed_feeds[0]?.error ?? "", /沒有可用/);
    }
  });

  test("does not treat a quiet feed with only old items as failed", async () => {
    const old = "<rss><channel><item><title>A</title><link>https://example.com/a</link><pubDate>Mon, 23 Nov 2026 08:00:00 GMT</pubDate></item></channel></rss>";
    const result = await fetchFeeds(oneFeed, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": old }) });
    assert.deepEqual(result.failed_feeds, []);
    assert.deepEqual(result.candidates, []);
  });

  test("keeps at most 15 items per feed, newest first", async () => {
    const items = Array.from({ length: 40 }, (_, i) => {
      const time = new Date(NOW.getTime() - (i + 1) * 60_000).toUTCString();
      return `<item><title>n${i}</title><link>https://example.com/n/${i}</link><pubDate>${time}</pubDate></item>`;
    });
    const big = `<rss><channel>${items.join("")}</channel></rss>`;
    const result = await fetchFeeds(oneFeed, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": big }) });
    assert.equal(result.candidates.length, 15);
    assert.equal(result.candidates[0].title, "n0");
  });

  test("does not fetch a source whose feeds list is empty", async () => {
    const calls = [];
    const noFeed = sources({ 股市: [{ name: "Bloomberg", region: "intl", feeds: [], brief_only: true }] });
    const result = await fetchFeeds(noFeed, { now: NOW, hours: 24, fetchImpl: fakeFetch({}, calls) });
    assert.equal(calls.length, 0);
    assert.deepEqual(result, { since: "2026-11-27T08:00:00+08:00", candidates: [], failed_feeds: [] });
  });

  test("marks candidates from a brief_only source", async () => {
    const paywalled = sources({ AI: [{ name: "付費媒體", region: "intl", feeds: ["https://example.com/feed"], brief_only: true }] });
    const result = await fetchFeeds(paywalled, { now: NOW, hours: 24, fetchImpl: fakeFetch({ "https://example.com/feed": RSS }) });
    assert.equal(result.candidates[0].brief_only, true);
  });
});

describe("validateSources", () => {
  test("accepts a valid sources file", () => {
    const valid = sources({ AI: [{ name: "iThome", region: "tw", feeds: ["https://www.ithome.com.tw/rss"] }] });
    assert.deepEqual(validateSources(valid), []);
  });

  test("rejects a feed that is not https", () => {
    const bad = sources({ AI: [{ name: "iThome", region: "tw", feeds: ["http://www.ithome.com.tw/rss"] }] });
    assert.match(validateSources(bad).join("\n"), /AI\[0\]\.feeds\[0\]/);
  });

  test("rejects an unknown region", () => {
    const bad = sources({ AI: [{ name: "iThome", region: "asia", feeds: [] }] });
    assert.match(validateSources(bad).join("\n"), /AI\[0\]\.region/);
  });
});
