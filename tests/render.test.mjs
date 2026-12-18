import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderDigest, renderDateNav, renderNotice, toDom, isSafeUrl, formatDateLine } from "../assets/render.js";

const SAMPLE = JSON.parse(readFileSync(new URL("./fixtures/sample-digest.json", import.meta.url), "utf8"));

function digest(overrides = {}) {
  return {
    date: "2026-11-22",
    generated_at: "2026-11-22T06:04:12+08:00",
    topics: [
      {
        name: "AI",
        tier: "heavy",
        summary: "AI 總結",
        note: null,
        items: [{ title: "精讀一", one_liner: "說明一", source: "Reuters", url: "https://example.com/1", published: "2026-11-21", region: "intl" }],
        briefs: [
          { title: "快訊一", source: "BBC", url: "https://example.com/b1", published: "2026-11-21", region: "intl" },
          { title: "快訊二", source: "中央社", url: "https://example.com/b2", published: "2026-11-22", region: "tw" },
        ],
      },
      {
        name: "NBA",
        tier: "light",
        summary: "NBA 總結",
        note: "今日相關新聞較少",
        items: [{ title: "精讀二", one_liner: "說明二", source: "ESPN", url: "https://example.com/2", published: "2026-11-22", region: "intl" }],
        briefs: [],
      },
    ],
    suggestions: [{ name: "半導體", reason: "推薦理由" }],
    ...overrides,
  };
}

function all(node, pred, out = []) {
  if (typeof node === "string") return out;
  if (pred(node)) out.push(node);
  for (const c of node.children) all(c, pred, out);
  return out;
}

function textOf(node) {
  return typeof node === "string" ? node : node.children.map(textOf).join("");
}

const byClass = (cls) => (n) => (n.attrs.class ?? "").split(" ").includes(cls);

describe("renderDigest", () => {
  test("renders one section per topic in digest order with its name and summary", () => {
    const sections = all(renderDigest(digest()), byClass("topic"));
    assert.deepEqual(sections.map((s) => textOf(all(s, (n) => n.tag === "h2")[0])), ["AI", "NBA"]);
    assert.equal(textOf(all(sections[0], byClass("summary"))[0]), "AI 總結");
  });

  test("renders an item as a title link opening in a new tab, a one-liner and source · date", () => {
    const [item] = all(renderDigest(digest()), byClass("item"));
    const [link] = all(item, (n) => n.tag === "a");
    assert.deepEqual(link.attrs, { href: "https://example.com/1", target: "_blank", rel: "noopener noreferrer" });
    assert.equal(textOf(link), "精讀一");
    assert.equal(textOf(all(item, byClass("one-liner"))[0]), "說明一");
    assert.equal(textOf(all(item, byClass("meta"))[0]), "Reuters · 11/21");
  });

  test("lists every topic in the 今日目錄 and links it to its section", () => {
    const tree = renderDigest(digest());
    const [toc] = all(tree, byClass("toc"));
    assert.deepEqual(all(toc, (n) => n.tag === "a").map((a) => [a.attrs.href, textOf(a)]), [["#t-0", "AI"], ["#t-1", "NBA"]]);
    assert.deepEqual(all(tree, byClass("topic")).map((s) => s.attrs.id), ["t-0", "t-1"]);
  });

  test("wraps each topic in an open details whose summary is the topic title", () => {
    const [body] = all(renderDigest(digest()), byClass("topic-body"));
    assert.equal(body.tag, "details");
    assert.equal(body.attrs.open, "");
    assert.equal(body.children[0].tag, "summary");
    assert.equal(textOf(all(body.children[0], (n) => n.tag === "h2")[0]), "AI");
  });

  test("splits the summary into one paragraph per line, skipping blank lines", () => {
    const d = digest();
    d.topics[0].summary = "第一段。\n\n第二段。\n";
    const paras = all(renderDigest(d), byClass("summary"));
    assert.deepEqual(paras.map(textOf), ["第一段。", "第二段。", "NBA 總結"]);
  });

  test("puts briefs in a collapsed 快訊・未精讀 block with a count", () => {
    const [details] = all(renderDigest(digest()), byClass("briefs"));
    assert.equal(details.attrs.open, undefined);
    assert.equal(textOf(all(details, (n) => n.tag === "summary")[0]), "快訊・未精讀（2）");
    const briefs = all(details, byClass("brief"));
    assert.deepEqual(briefs.map((b) => textOf(all(b, (n) => n.tag === "a")[0])), ["快訊一", "快訊二"]);
    assert.equal(textOf(all(briefs[1], byClass("meta"))[0]), "中央社 · 11/22");
  });

  test("shows no brief block when briefs is empty", () => {
    const nba = all(renderDigest(digest()), byClass("topic"))[1];
    assert.equal(all(nba, byClass("briefs")).length, 0);
  });

  test("shows the note when a topic has one", () => {
    const nba = all(renderDigest(digest()), byClass("topic"))[1];
    assert.equal(textOf(all(nba, byClass("note"))[0]), "今日相關新聞較少");
  });

  test("lists suggestions with their reasons", () => {
    const [box] = all(renderDigest(digest()), byClass("suggestions"));
    assert.match(textOf(box), /半導體/);
    assert.match(textOf(box), /推薦理由/);
  });

  test("gives each suggestion a + button that carries the topic name", () => {
    const [button] = all(renderDigest(digest()), byClass("add-topic"));
    assert.equal(button.tag, "button");
    assert.deepEqual(button.attrs, { type: "button", class: "add-topic", "data-topic": "半導體", "aria-label": "加入「半導體」" });
    assert.equal(textOf(button), "＋ 加入");
  });

  test("keeps a title with <script> as plain text", () => {
    const d = digest();
    d.topics[0].items[0].title = '<script>alert("x")</script>';
    const tree = renderDigest(d);
    assert.equal(all(tree, (n) => n.tag === "script").length, 0);
    assert.equal(textOf(all(all(tree, byClass("item"))[0], (n) => n.tag === "a")[0]), '<script>alert("x")</script>');
  });

  test("gives each item and brief a bookmark button and each topic a bottom collapse button", () => {
    const tree = renderDigest(digest());
    const favs = all(tree, byClass("fav"));
    assert.deepEqual(favs.map((b) => [b.attrs["data-url"], b.attrs["data-kind"], b.attrs["aria-pressed"]]), [
      ["https://example.com/1", "item", "false"],
      ["https://example.com/b1", "brief", "false"],
      ["https://example.com/b2", "brief", "false"],
      ["https://example.com/2", "item", "false"],
    ]);
    const body = all(tree, byClass("topic-body"))[0];
    assert.equal(body.children.at(-1).attrs.class, "collapse");
    assert.equal(body.children.at(-1).attrs["aria-label"], "收起「AI」");
  });

  test("gives no bookmark button to a non-https link", () => {
    const d = digest();
    d.topics[0].items[0].url = "javascript:alert(1)";
    assert.equal(all(renderDigest(d), (n) => n.attrs?.["data-url"] === "javascript:alert(1)").length, 0);
  });

  test("does not make a javascript: url clickable", () => {
    const d = digest();
    d.topics[0].items[0].url = "javascript:alert(1)";
    d.topics[0].briefs[0].url = "JAVASCRIPT:alert(1)";
    const tree = renderDigest(d);
    const linkIn = (cls) => all(all(tree, byClass(cls))[0], (n) => n.tag === "a")[0];
    assert.equal(linkIn("item").attrs.href, undefined);
    assert.equal(linkIn("brief").attrs.href, undefined);
  });

  test("renders the sample digest with all 7 topics", () => {
    assert.equal(all(renderDigest(SAMPLE), byClass("topic")).length, 7);
  });
});

describe("renderDateNav", () => {
  test("links each date with ?d= and marks the one shown", () => {
    const nav = renderDateNav(["2026-11-22", "2026-11-21"], "2026-11-21", "星期六・06:04 更新");
    const links = all(nav, (n) => n.tag === "a");
    assert.deepEqual(links.map((a) => [a.attrs.href, textOf(a)]), [["?d=2026-11-21", "11/21"], ["?d=2026-11-22", "11/22"]]);
    assert.equal(links[0].attrs["aria-current"], "page");
    assert.equal(links[1].attrs["aria-current"], undefined);
    assert.equal(textOf(all(nav, byClass("day-note"))[0]), "星期六・06:04 更新");
  });
});

describe("renderNotice", () => {
  test("renders the text as a notice paragraph", () => {
    const n = renderNotice("今天的日報還沒更新");
    assert.equal(n.attrs.class, "notice");
    assert.equal(textOf(n), "今天的日報還沒更新");
  });
});

describe("formatDateLine", () => {
  test("shows the date with the weekday and the update time", () => {
    assert.equal(formatDateLine(digest()), "星期日・06:04 更新");
  });
});

describe("isSafeUrl", () => {
  test("accepts https only", () => {
    assert.equal(isSafeUrl("https://example.com"), true);
    assert.equal(isSafeUrl("http://example.com"), false);
    assert.equal(isSafeUrl("javascript:alert(1)"), false);
    assert.equal(isSafeUrl("not a url"), false);
  });
});

describe("toDom", () => {
  // 只記錄呼叫的假 document：確認 toDom 只用 createElement／createTextNode／setAttribute，不碰 innerHTML
  const fakeDoc = {
    createElement: (tag) => ({
      tag,
      attrs: {},
      kids: [],
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
      append(...c) {
        this.kids.push(...c);
      },
    }),
    createTextNode: (text) => ({ text }),
  };

  test("turns strings into text nodes, so HTML in AI text stays text", () => {
    const el = toDom({ tag: "p", attrs: {}, children: ["<img src=x onerror=alert(1)>"] }, fakeDoc);
    assert.deepEqual(el.kids, [{ text: "<img src=x onerror=alert(1)>" }]);
  });

  test("drops attributes outside the allow list and unsafe hrefs", () => {
    const el = toDom({ tag: "a", attrs: { href: "javascript:alert(1)", onclick: "alert(1)", class: "x" }, children: [] }, fakeDoc);
    assert.deepEqual(el.attrs, { class: "x" });
  });

  test("keeps a #t-N topic anchor but drops other fragments", () => {
    assert.equal(toDom({ tag: "a", attrs: { href: "#t-3" }, children: [] }, fakeDoc).attrs.href, "#t-3");
    assert.equal(toDom({ tag: "a", attrs: { href: "#x" }, children: [] }, fakeDoc).attrs.href, undefined);
  });

  test("keeps a ?d=YYYY-MM-DD date link but drops other relative hrefs", () => {
    assert.equal(toDom({ tag: "a", attrs: { href: "?d=2026-11-22" }, children: [] }, fakeDoc).attrs.href, "?d=2026-11-22");
    assert.equal(toDom({ tag: "a", attrs: { href: "?d=x&y=javascript:1" }, children: [] }, fakeDoc).attrs.href, undefined);
    assert.equal(toDom({ tag: "a", attrs: { href: "/evil" }, children: [] }, fakeDoc).attrs.href, undefined);
  });

  test("refuses tags outside the allow list", () => {
    assert.throws(() => toDom({ tag: "script", attrs: {}, children: [] }, fakeDoc), /script/);
  });
});
