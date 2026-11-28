import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extractArticle, readArticle } from "../scripts/read-article.mjs";

const JSONLD = readFileSync(new URL("./fixtures/article-jsonld.html", import.meta.url), "utf8");
const PLAIN = readFileSync(new URL("./fixtures/article-plain.html", import.meta.url), "utf8");

function htmlResponse(body, status = 200, type = "text/html; charset=utf-8") {
  return new Response(body, { status, headers: { "content-type": type } });
}

describe("extractArticle", () => {
  test("prefers the JSON-LD articleBody, headline and datePublished", () => {
    const a = extractArticle(JSONLD);
    assert.equal(a.text, "The company said on Thursday it would pause shipments & review its partners. Analysts expect a short delay.");
    assert.equal(a.title, "Chip maker pauses exports to Southeast Asia");
    assert.equal(a.published, "2026-11-26T20:03:54Z");
    assert.equal(a.truncated, false);
  });

  test("reads paragraphs inside <article> when there is no JSON-LD body", () => {
    const a = extractArticle(PLAIN);
    assert.equal(
      a.text,
      "勇士在 柯瑞 缺陣下，以 129：110 擊敗國王。\n\n首節狂進 44 分 & 9 記三分球， 刷新 本季紀錄。\n\n國王第三節一度追近， 但勇士第四節再度拉開。",
    );
  });

  test("leaves out nav, header, footer, aside and script text", () => {
    const text = extractArticle(PLAIN).text;
    for (const noise of ["首頁", "網站標題列", "版權所有", "延伸閱讀", "script 裡"]) {
      assert.ok(!text.includes(noise), `should not include ${noise}`);
    }
  });

  test("takes the title from og:title and the date from article:published_time", () => {
    const a = extractArticle(PLAIN);
    assert.equal(a.title, "勇士擊敗國王奪 2 連勝");
    assert.equal(a.published, "2026-11-26T13:27:35+08:00");
  });

  test("reads <br>-separated text when the <p> in <article> is only a short author bio", () => {
    const html = `<article itemprop="articleBody">
      <!-- 社群分享 <div class="share">pc</div> -->
      <div id="articleContent">勇士首節投進 9 顆三分，爆轟 44 分。<br><br>
        <div class="ad">我是廣告</div>
        國王後續兩節持續追分，一度追到只有 5 分。<br>勇士第四節回穩，終場 129：110 獲勝。</div>
      <div class="author"><p>熱愛運動的體育記者。</p></div>
    </article>`;
    const text = extractArticle(html).text;
    assert.ok(text.includes("勇士首節投進 9 顆三分，爆轟 44 分。"));
    assert.ok(text.includes("國王後續兩節持續追分，一度追到只有 5 分。\n\n勇士第四節回穩，終場 129：110 獲勝。"));
    assert.ok(!text.includes("-->") && !text.includes("社群分享"), "HTML comments should be removed");
  });

  test("falls back to every <p> on the page when there is no <article>", () => {
    const html =
      "<html><head><title>T</title></head><body><nav><p>選單</p></nav><div><p>這是第一段內文，長度超過二十個字的句子。</p><p>這是第二段內文，同樣超過二十個字的句子。</p></div></body></html>";
    const a = extractArticle(html);
    assert.equal(a.text, "這是第一段內文，長度超過二十個字的句子。\n\n這是第二段內文，同樣超過二十個字的句子。");
    assert.equal(a.title, "T");
    assert.equal(a.published, null);
  });

  test("reads <br>-separated body in a plain div when the only <p> are short menu items (GNN)", () => {
    const html = `<body><p>首頁</p><p>追蹤內容</p><p>GNN新聞</p><p>哈啦區</p>
      <div class="gnn-detail-cont"><h1>標題</h1>
        研發團隊 Team Cherry 於今日稍早的線上發表會中宣布首個大型更新的上線日期。<br><br>
        在影片中，玩家將跟著主角來到新場景，面對各種新敵人並體驗新地圖機制。<br>
      </div></body>`;
    const text = extractArticle(html).text;
    assert.equal(text, "研發團隊 Team Cherry 於今日稍早的線上發表會中宣布首個大型更新的上線日期。\n\n在影片中，玩家將跟著主角來到新場景，面對各種新敵人並體驗新地圖機制。");
  });

  test("keeps article text that a site puts inside <noscript> (4Gamers)", () => {
    const html = `<body><div id="app"></div><noscript><main><article class="render-content">
      <p>國產遊戲的兩名創作者遭檢方起訴，並建請法院沒收犯罪所得。</p></article></main></noscript></body>`;
    assert.equal(extractArticle(html).text, "國產遊戲的兩名創作者遭檢方起訴，並建請法院沒收犯罪所得。");
  });

  test("cuts the text at 6000 characters and marks it truncated", () => {
    const html = `<article><p>${"字".repeat(7000)}</p></article>`;
    const a = extractArticle(html);
    assert.equal(a.text.length, 6000);
    assert.equal(a.truncated, true);
  });
});

describe("readArticle", () => {
  test("returns the extracted article with status and final url", async () => {
    const result = await readArticle("https://example.com/a", { fetchImpl: async () => htmlResponse(PLAIN) });
    assert.equal(result.url, "https://example.com/a");
    assert.equal(result.final_url, "https://example.com/a");
    assert.equal(result.status, 200);
    assert.equal(result.title, "勇士擊敗國王奪 2 連勝");
    assert.ok(result.text.startsWith("勇士在"));
  });

  test("refuses a url that is not https without fetching it", async () => {
    let called = false;
    const fetchImpl = async () => ((called = true), htmlResponse(PLAIN));
    await assert.rejects(readArticle("http://example.com/a", { fetchImpl }), /https/);
    assert.equal(called, false);
  });

  test("reports an HTTP error status", async () => {
    await assert.rejects(readArticle("https://example.com/a", { fetchImpl: async () => htmlResponse("", 403) }), /HTTP 403/);
  });

  test("reports a response that is not HTML", async () => {
    const fetchImpl = async () => htmlResponse("%PDF-1.7", 200, "application/pdf");
    await assert.rejects(readArticle("https://example.com/a", { fetchImpl }), /HTML/);
  });

  test("reports a timeout as timeout", async () => {
    const fetchImpl = async () => {
      throw Object.assign(new Error("aborted"), { name: "TimeoutError" });
    };
    await assert.rejects(readArticle("https://example.com/a", { fetchImpl }), /timeout/);
  });

  test("reports a page with no article text", async () => {
    const fetchImpl = async () => htmlResponse("<html><body><div>只有 div</div></body></html>");
    await assert.rejects(readArticle("https://example.com/a", { fetchImpl }), /內文/);
  });
});
