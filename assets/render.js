// 把日報 JSON 轉成畫面。renderDigest 只產生普通物件 { tag, attrs, children }，可以在 Node 裡測試；
// toDom 才轉成真正的元素，而且只用 createElement／createTextNode 和白名單屬性，AI 的文字永遠是純文字。

const TAGS = new Set(["div", "section", "nav", "h2", "p", "ul", "li", "a", "span", "details", "summary", "button"]);
const ATTRS = new Set(["class", "href", "target", "rel", "aria-current", "aria-label", "type", "data-topic", "open"]);
const DATE_LINK = /^\?d=\d{4}-\d{2}-\d{2}$/; // 切換日期的站內連結，唯一允許的非 https href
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

function renderTopic(topic) {
  const briefs = Array.isArray(topic.briefs) ? topic.briefs : [];
  return h(
    "section",
    { class: `topic ${topic.tier === "heavy" ? "heavy" : "light"}` },
    h(
      "details",
      { class: "topic-body", open: "" },
      h("summary", { class: "topic-head" }, h("h2", {}, topic.name)),
      String(topic.summary ?? "")
        .split("\n")
        .filter((p) => p.trim())
        .map((p) => h("p", { class: "summary" }, p)),
    topic.note ? h("p", { class: "note" }, topic.note) : null,
    h("ul", { class: "items" }, (topic.items ?? []).map((item) => h("li", { class: "item" }, link(item.title, item.url), h("p", { class: "one-liner" }, item.one_liner), meta(item)))),
    briefs.length
      ? h(
          "details",
          { class: "briefs" },
          h("summary", {}, `快訊・未精讀（${briefs.length}）`),
          h("ul", {}, briefs.map((b) => h("li", { class: "brief" }, link(b.title, b.url), meta(b)))),
        )
      : null,
    ),
  );
}

export function formatDateLine(digest) {
  const [y, m, d] = digest.date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const time = typeof digest.generated_at === "string" ? digest.generated_at.slice(11, 16) : "";
  return `${digest.date.replaceAll("-", "/")}（${weekday}）・${time} 更新`;
}

export function renderDigest(digest) {
  const suggestions = digest.suggestions ?? [];
  return h(
    "div",
    { class: "digest" },
    h("p", { class: "date-line" }, formatDateLine(digest)),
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
                h("button", { type: "button", class: "add-topic", "data-topic": s.name, "aria-label": `加入「${s.name}」` }, "+"),
              ),
            ),
          ),
        )
      : null,
  );
}

export function renderMessage(text) {
  return h("p", { class: "message" }, text);
}

export function renderNotice(text) {
  return h("p", { class: "notice" }, text);
}

export function renderDateNav(dates, shown) {
  return h(
    "nav",
    { class: "date-nav", "aria-label": "切換日期" },
    dates.map((d) => h("a", d === shown ? { href: `?d=${d}`, "aria-current": "page" } : { href: `?d=${d}` }, shortDate(d))),
  );
}

export function toDom(node, doc = document) {
  if (typeof node === "string") return doc.createTextNode(node);
  if (!TAGS.has(node.tag)) throw new Error(`不允許的標籤：${node.tag}`);
  const el = doc.createElement(node.tag);
  for (const [key, value] of Object.entries(node.attrs)) {
    if (!ATTRS.has(key) || (key === "href" && !isSafeUrl(value) && !DATE_LINK.test(value))) continue;
    el.setAttribute(key, value);
  }
  el.append(...node.children.map((c) => toDom(c, doc)));
  return el;
}
