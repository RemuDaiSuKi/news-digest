// 透過 GitHub Contents API 讀寫 data/ 裡的 JSON（topics.json、favorites.json）。權杖只放在 Authorization header，不會出現在網址或錯誤訊息。

const API_BASE = "https://api.github.com/repos/RemuDaiSuKi/news-digest/contents/";
const TIERS = ["heavy", "light"];
const MAX_NAME = 20;
const TOKEN_KEY = "news-digest.github-token";

// localStorage 在私密瀏覽或被封鎖時會丟例外
export function loadToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
    return true;
  } catch {
    return false;
  }
}

export { taipeiNow };

export function encodeContent(text) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(text)));
}

export function decodeContent(b64) {
  return new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
}

function taipeiNow() {
  return new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 19) + "+08:00";
}

function findIndex(data, name) {
  const i = data.topics.findIndex((t) => t.name === name);
  if (i < 0) throw new Error(`找不到領域「${name}」，可能已經在別的裝置上刪掉了`);
  return i;
}

export function setTier(data, name, tier) {
  if (!TIERS.includes(tier)) throw new Error(`tier 必須是 heavy 或 light，目前是 ${tier}`);
  const i = findIndex(data, name);
  const topics = data.topics.map((t, j) => (j === i ? { ...t, tier } : t));
  return { ...data, topics, updated_at: taipeiNow() };
}

export function addTopic(data, rawName) {
  const name = String(rawName ?? "").trim();
  if (!name) throw new Error("請輸入領域名稱");
  if (name.length > MAX_NAME) throw new Error(`領域名稱最多 ${MAX_NAME} 個字`);
  if (data.topics.some((t) => t.name.trim().toLowerCase() === name.toLowerCase())) throw new Error(`已經有「${name}」這個領域了`);
  return { ...data, topics: [...data.topics, { name, tier: "light" }], updated_at: taipeiNow() };
}

export function removeTopic(data, name) {
  const i = findIndex(data, name);
  return { ...data, topics: data.topics.filter((_, j) => j !== i), updated_at: taipeiNow() };
}

const ERRORS = {
  401: "權杖無效或已過期，請到下方重新設定",
  403: "權杖沒有寫入權限（需要 Contents: Read and write），或已達 GitHub API 次數上限",
  404: "找不到檔案，或權杖沒有這個 repo 的權限（建立權杖時要選 news-digest）",
};

export function createClient({ token, fetchImpl = fetch, path = "data/topics.json" }) {
  const API = API_BASE + path;
  const file = path.split("/").pop();
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  async function call(init) {
    const res = await fetchImpl(API, { ...init, headers, cache: "no-store" });
    if (res.ok) return res.json();
    const err = new Error(ERRORS[res.status] ?? `GitHub API 錯誤（HTTP ${res.status}）`);
    err.status = res.status;
    throw err;
  }

  async function read() {
    const { sha, content } = await call({ method: "GET" });
    return { data: JSON.parse(decodeContent(content)), sha };
  }

  // 寫入時帶 sha；別的裝置剛好也改了（409）就重新讀取、套用同樣的修改再寫一次
  async function update(mutate, message) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data, sha } = await read();
      const next = mutate(data);
      try {
        await call({ method: "PUT", body: JSON.stringify({ message, sha, content: encodeContent(JSON.stringify(next, null, 2) + "\n") }) });
        return next;
      } catch (e) {
        if (e.status !== 409) throw e;
      }
    }
    throw new Error(`寫入衝突：${file} 同時被別的地方修改，請重新整理後再試`);
  }

  return { read, update };
}
