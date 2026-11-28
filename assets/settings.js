import { createClient, setTier, removeTopic } from "./topics.js";

const TOKEN_KEY = "news-digest.github-token";
const $ = (id) => document.getElementById(id);

// localStorage 在私密瀏覽或被封鎖時會丟例外
function loadToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function storeToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
    return true;
  } catch {
    return false;
  }
}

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
  for (const b of document.querySelectorAll("#topic-list button")) b.disabled = busy;
}

function renderTopics(client, data) {
  const heavy = data.topics.filter((t) => t.tier === "heavy").length;
  $("heavy-count").textContent = `目前有 ${heavy} 個重領域、${data.topics.length - heavy} 個輕領域。重領域會多讀新聞、多放快訊，重領域越多，每天用掉的額度越多。`;

  const change = async (mutate, message, done) => {
    setBusy(true);
    showStatus("儲存中…");
    try {
      renderTopics(client, await client.update(mutate, message));
      showStatus(done);
    } catch (e) {
      showStatus(e.message, true);
      setBusy(false);
    }
  };

  $("topic-list").replaceChildren(
    ...data.topics.map((t) => {
      const other = t.tier === "heavy" ? "light" : "heavy";
      const otherName = other === "heavy" ? "重領域" : "輕領域";
      return el(
        "li",
        { className: "topic-row" },
        el("span", { className: "topic-name", textContent: t.name }),
        el("span", { className: `tier-badge ${t.tier}`, textContent: t.tier === "heavy" ? "重" : "輕" }),
        el("button", {
          type: "button",
          className: "secondary",
          textContent: `改為${otherName}`,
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
  const client = createClient({ token });
  showStatus("讀取領域中…");
  const { data } = await client.read();
  $("token-section").hidden = true;
  $("token-set-section").hidden = false;
  $("topics-section").hidden = false;
  renderTopics(client, data);
  showStatus("");
}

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
  showTokenForm();
  showStatus("已清除這台裝置上的權杖。");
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
