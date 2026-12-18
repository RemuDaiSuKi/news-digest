import { createClient, setTier, removeTopic, addTopic, loadToken, storeToken } from "./topics.js";

const $ = (id) => document.getElementById(id);
let client = null;

function showStatus(text, isError = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", isError);
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function showTokenForm() {
  $("token-section").hidden = false;
  $("token-set-section").hidden = true;
  $("topics-section").hidden = true;
}

function setBusy(busy) {
  for (const b of document.querySelectorAll("#topics-section button")) b.disabled = busy;
}

// 修改成功回傳 true；失敗時顯示錯誤訊息
async function change(mutate, message, done) {
  setBusy(true);
  showStatus("儲存中…");
  try {
    renderTopics(await client.update(mutate, message));
    showStatus(done);
    return true;
  } catch (e) {
    showStatus(e.message, true);
    return false;
  } finally {
    setBusy(false);
  }
}

function renderTopics(data) {
  const heavy = data.topics.filter((t) => t.tier === "heavy").length;
  $("heavy-count").textContent = `目前有 ${heavy} 個重領域、${data.topics.length - heavy} 個輕領域。重領域會多讀新聞、多放快訊，重領域越多，每天用掉的額度越多。`;

  $("topic-list").replaceChildren(
    ...data.topics.map((t) => {
      const other = t.tier === "heavy" ? "light" : "heavy";
      const otherName = other === "heavy" ? "重領域" : "輕領域";
      return el(
        "li",
        { className: "topic-row" },
        el("span", { className: "topic-name", textContent: t.name }),
        // 重／輕標籤本身就是開關，點一下切換
        el("button", {
          type: "button",
          className: `tier-badge ${t.tier}`,
          textContent: t.tier === "heavy" ? "重" : "輕",
          ariaLabel: `「${t.name}」目前是${t.tier === "heavy" ? "重" : "輕"}領域，點一下改為${otherName}`,
          title: `改為${otherName}`,
          onclick: () => change((d) => setTier(d, t.name, other), `topics: 「${t.name}」改為${otherName}`, `已把「${t.name}」改為${otherName}，明天生效。`),
        }),
        el("button", {
          type: "button",
          className: "danger",
          textContent: "刪除",
          ariaLabel: `刪除「${t.name}」`,
          onclick: () => {
            if (!confirm(`確定刪除「${t.name}」嗎？明天起日報不會再有這個領域。`)) return;
            change((d) => removeTopic(d, t.name), `topics: 刪除「${t.name}」`, `已刪除「${t.name}」，明天生效。`);
          },
        }),
      );
    }),
  );
}

async function start(token) {
  const next = createClient({ token });
  showStatus("讀取領域中…");
  const { data } = await next.read();
  client = next;
  $("token-section").hidden = true;
  $("token-set-section").hidden = false;
  $("topics-section").hidden = false;
  renderTopics(data);
  showStatus("");
}

$("add-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("add-input").value.trim();
  if (await change((d) => addTopic(d, name), `topics: 新增「${name}」`, `已新增「${name}」（輕領域），明天生效。`)) {
    $("add-input").value = "";
  }
});

$("token-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const token = $("token-input").value.trim();
  try {
    await start(token); // 先確認權杖能用，再存起來
    $("token-input").value = "";
    if (!storeToken(token)) showStatus("這個瀏覽器不允許儲存資料，重新整理後要再貼一次權杖。", true);
  } catch (e) {
    showStatus(e.message, true);
  }
});

$("clear-token").addEventListener("click", () => {
  storeToken(null);
  client = null;
  showTokenForm();
  showStatus("已清除這台裝置上的權杖。");
});

$("theme").value = document.documentElement.dataset.theme ?? "system";
$("theme").addEventListener("change", (event) => {
  const theme = event.target.value;
  try {
    if (theme === "system") localStorage.removeItem("news-digest.theme");
    else localStorage.setItem("news-digest.theme", theme);
  } catch {
    showStatus("這個瀏覽器不允許儲存資料，重新整理後外觀會恢復。", true);
  }
  applyTheme(theme); // 定義在 settings.html 的內嵌 script
});

const saved = loadToken();
if (saved) {
  start(saved).catch((e) => {
    showTokenForm();
    showStatus(e.message, true);
  });
} else {
  showTokenForm();
}
