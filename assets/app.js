import { renderDigest, renderDateNav, renderNotice, renderMessage, toDom, formatDateLine } from "./render.js";
import { taipeiToday, pickDate, staleNotice } from "./dates.js";
import { createClient, addTopic, loadToken } from "./topics.js";
import { FAVORITES_PATH, toEntry, toggleFavorite } from "./favorites.js";

const app = document.getElementById("app");
let digest = null;
let shown = null;

// 收合了哪些領域、捲到哪裡，存在這個分頁的 sessionStorage；去設定頁再回來時還原，換一天就不套用
const VIEW_KEY = "news-digest.view";

function loadView() {
  try {
    const view = JSON.parse(sessionStorage.getItem(VIEW_KEY));
    return view?.date === shown ? view : null;
  } catch {
    return null;
  }
}

function saveView() {
  if (!shown) return;
  const collapsed = [...app.querySelectorAll("details.topic-body:not([open]) h2")].map((h) => h.textContent);
  try {
    sessionStorage.setItem(VIEW_KEY, JSON.stringify({ date: shown, collapsed, scrollY: Math.round(scrollY) }));
  } catch {} // 不能存只是回來時全部展開
}

app.addEventListener("toggle", saveView, true); // toggle 不會冒泡，用捕獲階段
addEventListener("pagehide", saveView);

document.getElementById("back-to-top")?.addEventListener("click", () => {
  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  scrollTo({ top: 0, behavior });
});

// 從日報找回 data-url 對應的那則新聞
function findArticle(url, kind) {
  for (const topic of digest.topics) {
    const list = kind === "item" ? topic.items ?? [] : topic.briefs ?? [];
    const found = list.find((a) => a.url === url);
    if (found) return toEntry(found, topic.name, kind);
  }
  return null;
}

function markFavorites(urls) {
  for (const b of app.querySelectorAll("button.fav")) {
    const on = urls.has(b.dataset.url);
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", `${on ? "取消收藏" : "收藏"}「${b.closest("li").querySelector("a").textContent}」`);
  }
}

async function onFavorite(button) {
  const token = loadToken();
  if (!token) {
    location.href = "settings.html";
    return;
  }
  const entry = findArticle(button.dataset.url, button.dataset.kind);
  if (!entry) return;
  button.disabled = true;
  try {
    const data = await createClient({ token, path: FAVORITES_PATH }).update((d) => toggleFavorite(d, entry), `favorites: ${button.getAttribute("aria-pressed") === "true" ? "取消收藏" : "收藏"}「${entry.title}」`);
    markFavorites(new Set(data.favorites.map((f) => f.url)));
  } catch (e) {
    alert(`收藏沒有成功：${e.message}`);
  } finally {
    button.disabled = false;
  }
}

async function onAddTopic(button) {
  const token = loadToken();
  if (!token) {
    location.href = "settings.html";
    return;
  }
  const name = button.dataset.topic;
  button.disabled = true;
  button.textContent = "加入中…";
  try {
    await createClient({ token }).update((d) => addTopic(d, name), `topics: 新增「${name}」`);
    button.textContent = "已加入，明天生效";
  } catch (e) {
    button.disabled = false;
    button.textContent = "+";
    alert(`沒有加入「${name}」：${e.message}`);
  }
}

app.addEventListener("click", (event) => {
  // 今日目錄跳到收起來的領域時先展開
  const tocLink = event.target.closest(".toc a");
  if (tocLink) document.querySelector(tocLink.getAttribute("href") + " details.topic-body")?.setAttribute("open", "");
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  if (button.classList.contains("fav")) onFavorite(button);
  else if (button.classList.contains("add-topic")) onAddTopic(button);
  else if (button.classList.contains("collapse")) {
    // 底部的收起：收起後把標題捲回畫面，接著讀下一個領域
    const details = button.closest("details");
    details.open = false;
    details.scrollIntoView({ block: "start" });
  }
});

// 加時間戳和 no-store，避免 Pages 或瀏覽器快取給出舊的日報
async function getJson(path) {
  const res = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path}：HTTP ${res.status}`);
  return res.json();
}

// 有權杖就從 GitHub API 讀（剛收藏的馬上看得到），沒有就讀 Pages 上的檔案
async function loadFavorites() {
  const token = loadToken();
  if (token) return (await createClient({ token, path: FAVORITES_PATH }).read()).data;
  return getJson(FAVORITES_PATH);
}

try {
  const { dates } = await getJson("data/index.json");
  if (!dates?.length) throw new Error("還沒有任何日報");
  shown = pickDate(dates, new URLSearchParams(location.search).get("d"));
  digest = await getJson(`data/digests/${shown}.json`);
  const notice = staleNotice(shown, dates[0], taipeiToday());
  app.replaceChildren(
    toDom(renderDateNav(dates, shown, formatDateLine(digest))),
    ...(notice ? [toDom(renderNotice(notice))] : []),
    toDom(renderDigest(digest)),
  );
  const view = loadView();
  if (view) {
    for (const details of app.querySelectorAll("details.topic-body")) {
      if (view.collapsed.includes(details.querySelector("h2").textContent)) details.open = false;
    }
    scrollTo(0, view.scrollY);
  }
  loadFavorites()
    .then((d) => markFavorites(new Set(d.favorites.map((f) => f.url))))
    .catch(() => {}); // 讀不到收藏只是書籤不亮，日報照常顯示
} catch (e) {
  app.replaceChildren(toDom(renderMessage(`讀不到日報：${e.message}`)));
}
