// 把日報 JSON 轉成畫面。renderDigest 只產生普通物件 { tag, attrs, children }，可以在 Node 裡測試；
// toDom 才轉成真正的元素，而且只用 createElement／createTextNode 和白名單屬性，AI 的文字永遠是純文字。

const TAGS = new Set(["div", "section", "nav", "h2", "p", "ul", "li", "a", "span", "details", "summary", "button"]);
const ATTRS = new Set(["class", "href", "target", "rel", "aria-current", "aria-label", "type", "data-topic", "open", "aria-pressed", "aria-hidden", "data-url", "data-kind", "id"]);
const DATE_LINK = /^\?d=\d{4}-\d{2}-\d{2}$/; // 切換日期的站內連結
const TOPIC_LINK = /^#t-\d+$/; // 今日目錄跳到領域的錨點
const WEEKDAYS = "日一二三四五六";

export function isSafeUrl(url) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function h(tag, attrs, ...children) {
  return { tag, attrs, children: children.flat().filter((c) => c !== null && c !== undefined && c !== false) };
}

function link(title, url) {
  const attrs = isSafeUrl(url) ? { href: url, target: "_blank", rel: "noopener noreferrer" } : {};
  return h("a", attrs, String(title ?? ""));
}

function shortDate(date) {
  return typeof date === "string" ? date.slice(5).replace("-", "/") : "";
}

function meta(article) {
  return h("span", { class: "meta" }, `${article.source} · ${shortDate(article.published)}`);
}

function icon(name) {
  return h("span", { class: `icon icon-${name}`, "aria-hidden": "true" });
}

// 收藏鈕；app.js 依 data-url 找回這則新聞，載入收藏清單後再設定 aria-pressed
function favButton(article, topicName, kind) {
  if (!isSafeUrl(article.url)) return null;
  return h(
    "button",
    { type: "button", class: "fav", "aria-pressed": "false", "aria-label": `收藏「${article.title}」`, "data-url": article.url, "data-kind": kind, "data-topic": topicName },
    icon("bookmark"),
  );
}

function article(a, topicName, kind) {
  return h(
    "li",
    { class: kind === "item" ? "item" : "brief" },
    h("div", { class: "clip" }, link(a.title, a.url), kind === "item" ? h("p", { class: "one-liner" }, a.one_liner) : null, meta(a)),
    favButton(a, topicName, kind),
  );
}

function renderTopic(topic, i) {
  const briefs = Array.isArray(topic.briefs) ? topic.briefs : [];
  return h(
    "section",
    { class: `topic ${topic.tier === "heavy" ? "heavy" : "light"}`, id: `t-${i}` },
    h(
      "details",
      { class: "topic-body", open: "" },
      h("summary", { class: "topic-head" }, h("h2", {}, topic.name)),
      String(topic.summary ?? "")
        .split("\n")
        .filter((p) => p.trim())
        .map((p) => h("p", { class: "summary" }, p)),
    topic.note ? h("p", { class: "note" }, topic.note) : null,
    h("ul", { class: "items" }, (topic.items ?? []).map((item) => article(item, topic.name, "item"))),
    briefs.length
      ? h(
          "details",
          { class: "briefs" },
          h("summary", {}, `快訊・未精讀（${briefs.length}）`),
          h("ul", {}, briefs.map((b) => article(b, topic.name, "brief"))),
        )
      : null,
      h("button", { type: "button", class: "collapse", "aria-label": `收起「${topic.name}」` }, icon("chevron-up"), "收起"),
    ),
  );
}

export function formatDateLine(digest) {
  const [y, m, d] = digest.date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const time = typeof digest.generated_at === "string" ? digest.generated_at.slice(11, 16) : "";
  return `星期${weekday}・${time} 更新`;
}

export function renderDigest(digest) {
  const suggestions = digest.suggestions ?? [];
  return h(
    "div",
    { class: "digest" },
    h("nav", { class: "toc", "aria-label": "今日目錄" }, digest.topics.map((t, i) => h("a", { href: `#t-${i}` }, t.name))),
    digest.topics.map(renderTopic),
    suggestions.length
      ? h(
          "section",
          { class: "suggestions" },
          h("h2", {}, "延伸推薦"),
          h(
            "ul",
            {},
            suggestions.map((s) =>
              h(
                "li",
                {},
                h("span", { class: "suggestion-name" }, s.name),
                h("span", { class: "reason" }, s.reason),
                h("button", { type: "button", class: "add-topic", "data-topic": s.name, "aria-label": `加入「${s.name}」` }, "＋ 加入"),
              ),
            ),
          ),
        )
      : null,
  );
}

// 收藏頁：最新收藏的在最前面；有權杖才顯示取消收藏
export function renderFavorites(favorites, { canEdit }) {
  if (!favorites.length) return renderMessage("還沒有收藏。在日報裡點新聞旁的書籤圖示就能收藏。");
  return h(
    "ul",
    { class: "favorites" },
    favorites.map((f) =>
      h(
        "li",
        { class: f.kind === "item" ? "item" : "brief" },
        h("div", { class: "clip" }, h("span", { class: "fav-topic" }, f.topic), link(f.title, f.url), f.one_liner ? h("p", { class: "one-liner" }, f.one_liner) : null, meta(f)),
        canEdit && isSafeUrl(f.url) ? h("button", { type: "button", class: "fav", "aria-pressed": "true", "aria-label": `取消收藏「${f.title}」`, "data-url": f.url }, icon("bookmark")) : null,
      ),
    ),
  );
}

export function renderMessage(text) {
  return h("p", { class: "message" }, text);
}

export function renderNotice(text) {
  return h("p", { class: "notice" }, text);
}

// 正在看的那天是一大段膠帶，旁邊寫星期和更新時間；其他天收成一排可以橫向滑動的小膠帶
export function renderDateNav(dates, shown, note = "") {
  return h(
    "nav",
    { class: "date-nav", "aria-label": "切換日期" },
    h("div", { class: "today" }, h("a", { href: `?d=${shown}`, "aria-current": "page" }, shortDate(shown)), note ? h("span", { class: "day-note" }, note) : null),
    h("div", { class: "past" }, dates.filter((d) => d !== shown).map((d) => h("a", { href: `?d=${d}` }, shortDate(d)))),
  );
}

export function toDom(node, doc = document) {
  if (typeof node === "string") return doc.createTextNode(node);
  if (!TAGS.has(node.tag)) throw new Error(`不允許的標籤：${node.tag}`);
  const el = doc.createElement(node.tag);
  for (const [key, value] of Object.entries(node.attrs)) {
    if (!ATTRS.has(key) || (key === "href" && !isSafeUrl(value) && !DATE_LINK.test(value) && !TOPIC_LINK.test(value))) continue;
    el.setAttribute(key, value);
  }
  el.append(...node.children.map((c) => toDom(c, doc)));
  return el;
}
