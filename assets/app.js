import { renderDigest, renderDateNav, renderNotice, renderMessage, toDom } from "./render.js";
import { taipeiToday, pickDate, staleNotice } from "./dates.js";
import { createClient, addTopic, loadToken } from "./topics.js";

const app = document.getElementById("app");

// 延伸推薦的「+」：沒有權杖就到設定頁，有權杖就直接加入 topics.json
app.addEventListener("click", async (event) => {
  const button = event.target.closest("button.add-topic");
  if (!button || button.disabled) return;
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
});

// 加時間戳和 no-store，避免 Pages 或瀏覽器快取給出舊的日報
async function getJson(path) {
  const res = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path}：HTTP ${res.status}`);
  return res.json();
}

try {
  const { dates } = await getJson("data/index.json");
  if (!dates?.length) throw new Error("還沒有任何日報");
  const shown = pickDate(dates, new URLSearchParams(location.search).get("d"));
  const digest = await getJson(`data/digests/${shown}.json`);
  const notice = staleNotice(shown, dates[0], taipeiToday());
  app.replaceChildren(
    toDom(renderDateNav(dates, shown)),
    ...(notice ? [toDom(renderNotice(notice))] : []),
    toDom(renderDigest(digest)),
  );
} catch (e) {
  app.replaceChildren(toDom(renderMessage(`讀不到日報：${e.message}`)));
}
