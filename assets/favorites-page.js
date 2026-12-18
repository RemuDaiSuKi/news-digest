import { renderFavorites, renderMessage, toDom } from "./render.js";
import { createClient, loadToken } from "./topics.js";
import { FAVORITES_PATH, removeFavorite } from "./favorites.js";

const app = document.getElementById("app");
const token = loadToken();
const client = token ? createClient({ token, path: FAVORITES_PATH }) : null;

function show(data) {
  app.replaceChildren(toDom(renderFavorites(data.favorites, { canEdit: Boolean(client) })));
}

app.addEventListener("click", async (event) => {
  const button = event.target.closest("button.fav");
  if (!button || button.disabled || !client) return;
  const title = button.closest("li").querySelector("a").textContent;
  if (!confirm(`取消收藏「${title}」嗎？`)) return;
  button.disabled = true;
  try {
    show(await client.update((d) => removeFavorite(d, button.dataset.url), `favorites: 取消收藏「${title}」`));
  } catch (e) {
    button.disabled = false;
    alert(`沒有取消：${e.message}`);
  }
});

try {
  // 有權杖就讀 GitHub API（另一台裝置剛收藏的也看得到），沒有就讀 Pages 上的檔案
  const data = client
    ? (await client.read()).data
    : await (await fetch(`${FAVORITES_PATH}?t=${Date.now()}`, { cache: "no-store" })).json();
  show(data);
} catch (e) {
  app.replaceChildren(toDom(renderMessage(`讀不到收藏：${e.message}`)));
}
