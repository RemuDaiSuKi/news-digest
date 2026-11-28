import { renderDigest, renderMessage, toDom } from "./render.js";

const app = document.getElementById("app");

// 加時間戳和 no-store，避免 Pages 或瀏覽器快取給出舊的日報
async function getJson(path) {
  const res = await fetch(`${path}?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path}：HTTP ${res.status}`);
  return res.json();
}

try {
  const { dates } = await getJson("data/index.json");
  if (!dates?.length) throw new Error("還沒有任何日報");
  const digest = await getJson(`data/digests/${dates[0]}.json`);
  app.replaceChildren(toDom(renderDigest(digest)));
} catch (e) {
  app.replaceChildren(toDom(renderMessage(`讀不到日報：${e.message}`)));
}
