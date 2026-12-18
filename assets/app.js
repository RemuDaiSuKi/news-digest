import { renderDigest, renderDateNav, renderNotice, renderMessage, toDom } from "./render.js";
import { taipeiToday, pickDate, staleNotice } from "./dates.js";
import { createClient, addTopic, loadToken } from "./topics.js";
import { FAVORITES_PATH, toEntry, toggleFavorite } from "./favorites.js";

const app = document.getElementById("app");
let digest = null;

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
  const shown = pickDate(dates, new URLSearchParams(location.search).get("d"));
  digest = await getJson(`data/digests/${shown}.json`);
  const notice = staleNotice(shown, dates[0], taipeiToday());
  app.replaceChildren(
    toDom(renderDateNav(dates, shown)),
    ...(notice ? [toDom(renderNotice(notice))] : []),
    toDom(renderDigest(digest)),
  );
  loadFavorites()
    .then((d) => markFavorites(new Set(d.favorites.map((f) => f.url))))
    .catch(() => {}); // 讀不到收藏只是書籤不亮，日報照常顯示
} catch (e) {
  app.replaceChildren(toDom(renderMessage(`讀不到日報：${e.message}`)));
}
