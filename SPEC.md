# Spec: 個人新聞日報 — V1

> 狀態：已核准（2026-11-22），含公開 repo 與每次用量上限約 25%。2026-11-28 修訂：領域分重／輕，重領域加快訊
> 最後更新：2026-11-28

## 我先做的假設（請確認或修正）

1. 你有（或願意開）一個 GitHub 帳號。網頁放在 GitHub Pages，程式碼和每天的日報都存在同一個 repo。
2. 免費帳號的 GitHub Pages 只能用公開 repo，所以**知道網址的人都看得到你的領域清單和日報**。頁面會加上 `noindex`，不讓搜尋引擎收錄，但不是私密的。（要私密就需要 GitHub Pro，每月約 4 美元。）
3. 每天由 Claude Code Routine 在雲端執行一次，扣你的 Pro 額度。Routine 的 cron 用 UTC 時間，台北早上 6:00 等於 UTC 前一天 22:00。
4. 從網頁新增或刪除領域，是用 GitHub API 直接改 repo 裡的 `data/topics.json`。每台裝置第一次使用時，要你自己貼上一個**只限這個 repo、只能改檔案內容**的 GitHub 權杖（fine-grained token），存在那台裝置的瀏覽器裡。權杖要你自己建立和貼上，我不會經手。
5. 「當天新聞」指台北時間前一天早上 6 點到當天早上 6 點之間發布的新聞。不夠 3 則時，有幾則就放幾則，並註明「今日相關新聞較少」。
6. 同一則新聞（同網址）在 7 天內不重複出現，同一天也不會同時出現在兩個領域（例如「AI」和「科技」重疊時，只放在比較相關的那一區）。精讀和快訊都適用這條規則。

## 已決定事項（2026-11-22）

- **初始領域：** NBA、F1、遊戲、AI、科技、國際、股市（共 7 個）。
- **GitHub：** 你有帳號。使用免費的公開 repo（待你確認可以接受公開，見最後）。
- **網頁改領域的方式：** 用權杖（假設 4）。
- **領域分重／輕（2026-11-28）：** 重領域是 AI、科技、國際、股市，輕領域是 NBA、F1、遊戲。在設定頁可以隨時切換，隔天的日報生效。新加入的領域預設是輕領域。
- **重領域加快訊（2026-11-28）：** 重領域除了精讀 5 則，再加最多 5 則只有標題和連結的快訊（見內容規則）。
- **LINE 聊天室裡的 AI 問答：** 不做（2026-11-28）。
- **新聞來源（2026-11-28）：** 每個領域維護一份優先來源清單（`routine/sources.json`）。每次執行先用 RSS 腳本列出清單內媒體過去 24 小時的新聞當候選，不夠的再用網路搜尋補。

## Objective

**做什麼：** 一個只有你自己用的新聞日報網頁。每天早上 6 點（台北時間）自動更新，手機加到主畫面、電腦存成書籤，點開就能看。

**為什麼：** 你想每天早上花幾分鐘掌握自己關心的領域發生了什麼，想深入時點來源就能看原文，還能順著推薦慢慢擴大關注範圍。

**使用者：** 只有你一個人。

**使用者故事：**

- 早上打開手機主畫面上的圖示，看到今天的日報。每個領域先讀一段總結，再往下看各則新聞的一句話說明和來源。重領域下面還有一串快訊，只有標題和來源，想多看就點開。
- 想看原文時，點來源連結，在新分頁打開。
- 看到底部推薦的延伸領域，覺得有興趣就點「+」，明天的日報就會有它。
- 想到一個推薦裡沒有的領域，自己打字新增。不想看的領域可以刪掉。
- 覺得某個領域的新聞太少或太多，在設定頁把它切成重領域或輕領域，隔天生效。
- 想回頭看前幾天的內容，用日期切換最近 7 天的日報。
- 不想看的領域可以點領域標題收起來。在設定頁選淺色、深色或跟隨系統，不受瀏覽器主題影響（2026-12-10）。

**內容規則：**

| 項目 | 規則 |
|---|---|
| 分區 | 依你的領域清單，每個領域一區 |
| 領域總結 | 繁體中文（全部約 100～200 字），把當天幾則精讀新聞串起來，講發生了什麼、為什麼重要。有關聯的新聞放同一段、沒關聯的各自一段，段落在 `summary` 字串裡用 `\n` 分隔（2026-12-10）。只根據精讀過的新聞寫，不引用快訊 |
| 精讀新聞 | 實際打開讀過。標題、一句話說明（繁中）、來源媒體名稱、原文連結、發布日期 |
| 快訊 | 沒有打開讀過，只有標題、來源媒體名稱、原文連結、發布日期，沒有說明。標題根據搜尋結果的原標題翻成繁中，不加入原標題沒有的資訊。頁面上標示「快訊・未精讀」 |
| 重領域則數 | 預設精讀 5 則（不夠時最少 3 則）＋快訊 0～5 則。數字在 `data/limits.json`，改那個檔案就好 |
| 輕領域則數 | 預設精讀 3～4 則，沒有快訊。數字同樣在 `data/limits.json` |
| 重／輕的設定 | 每個領域在 `topics.json` 記一個 `tier`，設定頁可以切換。新領域預設輕領域 |
| 來源 | 台灣與國際都要，國際多為英文媒體。優先用 `routine/sources.json` 裡該領域的媒體；清單外的來源只用在清單內找不到的消息 |
| 選哪幾則 | 同一件事有 2 家以上媒體報導的優先。重領域最重要的 5 則精讀，其餘放快訊 |
| 付費牆媒體 | 打不開的媒體（例如 Bloomberg、WSJ、FT）不精讀，可以放快訊。在 `sources.json` 標為 `brief_only` |
| 用詞 | 國際新聞的專有名詞用括號保留原文，例如「大型語言模型（LLM）」 |
| 延伸推薦 | 每天 3～5 個你還沒訂閱的相關領域，各附一句推薦理由 |
| 保留天數 | 最近 7 天（含今天）。11/22 時保留 11/16～11/22，11/15 以前的自動刪除 |

## Tech Stack

- **網頁：** 純 HTML + CSS + 原生 JavaScript，沒有框架，不需要建置步驟。
- **主畫面圖示：** `manifest.webmanifest` 加圖示，讓手機可以「加入主畫面」。
- **託管：** GitHub Pages，從 `main` 分支的根目錄發布。
- **每日產生：** Claude Code Routine（雲端排程），用 Claude 內建的網路搜尋和讀網頁能力找新聞、寫統整，產出 JSON 後 commit 並 push。
- **輔助腳本：** Node.js 20+ 內建功能，不裝任何套件。用來驗證 JSON 格式和刪除過期日報。
- **測試：** Node 內建的 `node --test`。

**設計原則：** AI 只產生「資料」（JSON），網頁的呈現由固定、測試過的程式碼負責。這樣 AI 的輸出再怎麼變，頁面都不會壞，也不會把網頁內容當成程式碼執行。

## Commands

```
本機預覽：     npx --yes serve@14.2.4 .          （或 python -m http.server 8000）
執行測試：     node --test tests/
驗證資料：     node scripts/validate.mjs
列出候選新聞： node scripts/fetch-feeds.mjs --hours 24   （讀 routine/sources.json，輸出精簡的 JSON）
刪除過期日報： node scripts/prune.mjs --today 2026-11-22 --keep 7
```

Routine 每次執行的步驟（寫在 `routine/PROMPT.md`，Routine 的提示詞只寫「依照 routine/PROMPT.md 執行」）：

1. 讀 `data/topics.json` 取得領域清單，讀最近 7 天的日報取得已出現過的網址。執行 `node scripts/fetch-feeds.mjs --hours 24` 取得清單內媒體的候選新聞。
2. 每個領域從候選新聞挑選，台灣或國際不夠時再用網路搜尋補，篩出時間範圍內、未重複的新聞，精讀的實際打開讀過再寫說明。重領域依重要程度選 5 則精讀，其餘符合條件的放快訊（最多 5 則）。輕領域精讀 3～4 則。
3. 寫各領域總結、每則精讀的一句話說明、延伸推薦。
4. 寫入 `data/digests/YYYY-MM-DD.json`，更新 `data/index.json`。
5. 執行 `node scripts/prune.mjs` 和 `node scripts/validate.mjs`，驗證通過才 commit、push 到 `main`。

## Project Structure

```
index.html               → 日報頁面（讀 JSON 後渲染）
settings.html            → 領域管理：新增、刪除、切換重／輕、設定權杖
assets/app.js            → 讀取日報 JSON、切換日期
assets/render.js         → 日報 JSON 轉成畫面的純函式（可在 Node 測試）與只用 textContent 的 toDom
package.json             → 只有 "type": "module"，讓 Node 把 assets/*.js 當 ES module；沒有任何套件
assets/topics.js         → 透過 GitHub API 讀寫 topics.json
assets/settings.js       → 設定頁的畫面和操作（權杖、刪除、切換重／輕）
assets/style.css         → 樣式（手機優先，支援深色模式）
manifest.webmanifest     → 主畫面圖示設定
assets/icons/            → 192px、512px（manifest 用）、180px（iOS apple-touch-icon）圖示
data/topics.json         → 你的領域清單
data/limits.json         → 重／輕領域各讀幾則精讀和快訊
data/index.json          → 目前保留的日報日期列表
data/digests/            → 每天一個 YYYY-MM-DD.json
routine/PROMPT.md        → Routine 每天要照著做的完整指示
routine/sources.json     → 每個領域的優先來源和 RSS 網址
scripts/validate.mjs     → 檢查 JSON 格式、則數、網址、日期
scripts/prune.mjs        → 刪除超過 7 天的日報並更新 index.json
scripts/fetch-feeds.mjs  → 抓 sources.json 的 RSS，輸出時間範圍內的候選新聞
scripts/read-article.mjs → WebFetch 被擋時，抓網頁並只輸出標題、發布時間和內文
tests/                   → validate、prune、fetch-feeds、渲染邏輯的測試
CLAUDE.md                → 給 Claude 的精簡工作規則（指令、硬規則）
SPEC.md                  → 本文件
```

## Data Format

`data/topics.json`

```json
{
  "topics": [
    { "name": "NBA", "tier": "light" },
    { "name": "F1", "tier": "light" },
    { "name": "遊戲", "tier": "light" },
    { "name": "AI", "tier": "heavy" },
    { "name": "科技", "tier": "heavy" },
    { "name": "國際", "tier": "heavy" },
    { "name": "股市", "tier": "heavy" }
  ],
  "updated_at": "2026-11-28T08:30:00+08:00"
}
```

`tier` 只能是 `"heavy"`（重領域）或 `"light"`（輕領域）。

`data/limits.json`（2026-11-28 新增：每個領域最多讀幾則，要調整數量只改這裡）

```json
{
  "heavy": { "items": 5, "briefs": 5 },
  "light": { "items": 4, "briefs": 0 }
}
```

- `items` 是精讀上限（1～10），`briefs` 是快訊上限（0～10）。上限 10 是為了擋掉打錯的數字，避免一次用光額度。
- Routine 照這個檔案決定要讀幾則；`validate.mjs` 用它檢查**最新一份**日報。舊日報只檢查格式，所以調低數字不會讓前幾天的日報驗證失敗。
- 精讀少於 3 則（或少於 `items`，取比較小的）時要寫 `note`。

`data/digests/2026-11-22.json`

```json
{
  "date": "2026-11-22",
  "generated_at": "2026-11-22T06:04:12+08:00",
  "topics": [
    {
      "name": "AI",
      "tier": "heavy",
      "summary": "今天 AI 領域的重點是……",
      "note": null,
      "items": [
        {
          "title": "某公司發表新一代大型語言模型（LLM）",
          "one_liner": "推理能力提升，價格比前一代低三成。",
          "source": "Reuters",
          "url": "https://www.reuters.com/...",
          "published": "2026-11-21",
          "region": "intl"
        }
      ],
      "briefs": [
        {
          "title": "歐盟公布 AI 法案（AI Act）施行細則草案",
          "source": "Politico Europe",
          "url": "https://www.politico.eu/...",
          "published": "2026-11-21",
          "region": "intl"
        }
      ]
    }
  ],
  "suggestions": [
    { "name": "半導體", "reason": "AI 晶片需求是今天多則新聞的共同背景。" }
  ]
}
```

- `items` 是精讀新聞，`briefs` 是快訊。輕領域的 `briefs` 是空陣列 `[]`。
- `tier` 記錄產生當天這個領域是重還是輕，之後改設定不會影響舊日報。

`routine/sources.json`（RSS 網址在 T4b 實際查證後才填）

```json
{
  "topics": {
    "股市": [
      { "name": "鉅亨網", "region": "tw", "feeds": ["https://..."] },
      { "name": "Reuters", "region": "intl", "feeds": ["https://..."] },
      { "name": "Bloomberg", "region": "intl", "feeds": [], "brief_only": true }
    ]
  }
}
```

- `feeds` 可以是空陣列，代表這個媒體沒有可用的 RSS，只在搜尋時優先考慮。
- `brief_only: true` 代表有付費牆，只能放快訊。
- 沒有出現在這裡的領域（例如新加入的），就只用網路搜尋。

`fetch-feeds.mjs` 的輸出（印到 stdout，一則候選新聞一行）

```json
{"since":"2026-11-27T06:00:00+08:00",
"candidates":[
{"topics":["AI","科技"],"source":"iThome","region":"tw","brief_only":false,"title":"……","url":"https://...","published":"2026-11-28T05:12:00+08:00"}
],
"failed_feeds":[{"source":"某媒體","url":"https://...","error":"timeout"}]}
```

- `topics` 是陣列：同一個 feed 被多個領域列出時（例如 iThome 同時在 AI 和科技），只抓一次，並列出所有領域。
- 每個 feed 最多取時間範圍內最新的 15 則。2026-11-28 實測，41 個 feed 每個取 30 則時輸出約 137 KB，改成 15 則後約 87 KB、不到 300 行。
- Routine 要先把輸出存成檔案再用 Read 讀（`node scripts/fetch-feeds.mjs --hours 24 > /tmp/candidates.json`），直接看 Bash 輸出會被截斷。
- 在 `failed_feeds` 記成失敗的情況：HTTP 錯誤、逾時、不是 RSS／Atom，以及每一則都缺標題、https 網址或日期。只是 24 小時內沒有新文章的 feed 不算失敗。

`data/index.json`

```json
{ "dates": ["2026-11-22", "2026-11-21", "2026-11-20"] }
```

`data/favorites.json`（2026-12-18 新增：收藏夾。存一份新聞的副本，不受 7 天清除影響，取消收藏才會刪掉。用跟 `topics.json` 一樣的權杖和 GitHub API 寫入，手機和電腦同步。repo 是公開的，所以收藏清單別人看得到）

```json
{
  "favorites": [
    {
      "url": "https://example.com/news/123",
      "title": "標題",
      "one_liner": "一句話說明（快訊沒有，存 null）",
      "source": "Reuters",
      "published": "2026-11-21",
      "topic": "AI",
      "kind": "item",
      "saved_at": "2026-11-22T08:10:00+08:00"
    }
  ],
  "updated_at": "2026-11-22T08:10:00+08:00"
}
```

- `kind` 是 `item`（精讀）或 `brief`（快訊）。同一個網址只收一次，最新收藏的排最前面。
- 排程任務和 `prune.mjs` 不讀也不改這個檔案。

## Code Style

所有來自 AI 的文字一律用 `textContent` 放進頁面，不用 `innerHTML`，連結只接受 `https://` 開頭：

```js
function renderItem(item) {
  const li = document.createElement("li");
  const title = document.createElement("a");
  title.textContent = item.title;
  if (isSafeUrl(item.url)) {
    title.href = item.url;
    title.target = "_blank";
    title.rel = "noopener noreferrer";
  }
  const line = document.createElement("p");
  line.textContent = item.one_liner;
  const meta = document.createElement("span");
  meta.className = "meta";
  meta.textContent = `${item.source} · ${item.published}`;
  li.append(title, line, meta);
  return li;
}

function isSafeUrl(url) {
  try { return new URL(url).protocol === "https:"; } catch { return false; }
}
```

- 檔名用 kebab-case，函式和變數用 camelCase。
- 介面文字用繁體中文。
- 不引入任何第三方套件。

## Testing Strategy

| 層級 | 測什麼 | 怎麼測 |
|---|---|---|
| 單元 | `validate.mjs`：`limits.json` 不是 1～10（快訊 0～10）的整數、缺欄位、最新日報的精讀或快訊超過 `limits.json` 的上限、調低上限後舊日報仍通過、`tier` 不是 heavy／light、非 https 網址、日期錯誤、精讀和快訊之間網址重複，都要報錯 | `node --test tests/` |
| 單元 | `prune.mjs`：today=11/22、keep=7 時，留下 11/16～11/22，刪掉 11/15 以前，`index.json` 同步更新 | `node --test tests/` |
| 單元 | 渲染：含 `<script>` 的標題（精讀和快訊都要測）顯示成純文字，`javascript:` 連結不會變成可點的連結 | `node --test tests/`（不靠瀏覽器的純函式測試） |
| 單元 | `topics.js`：切換重／輕會送出正確的 `topics.json`，新增的領域預設 `light` | `node --test tests/`（用假的 `fetch`） |
| 單元 | `fetch-feeds.mjs`：RSS 2.0 和 Atom 都能解析（含 CDATA、HTML 實體），只留時間範圍內的、網址是 https 的，某個 feed 逾時或格式錯誤時記在 `failed_feeds`，其他照常輸出 | `node --test tests/`（用本機的範例 XML 和假的 `fetch`） |
| 手動 | 手機 375px 寬沒有水平捲動，可以加入主畫面，深色模式看得清楚 | 瀏覽器窄螢幕模式加真機各看一次 |
| 實跑 | Routine 手動觸發一次，檢查 commit 內容與頁面 | 第一週每天看一次產出和用量 |

## Boundaries

- **一定要做：**
  - push 前執行 `validate.mjs`，失敗就不 push
  - 每則精讀新聞的網址必須是這次執行實際打開讀過的頁面
  - 每則快訊的網址必須來自這次執行的 RSS 候選或搜尋結果，頁面上標示「未精讀」，不寫原標題以外的內容
  - AI 文字一律當純文字渲染
  - 日期一律用台北時間（Asia/Taipei）
- **先問你：**
  - 新增任何套件或外部服務
  - 改排程時間或每天執行次數
  - 把 repo 改成私密或公開
  - 改 JSON 格式
- **絕對不做：**
  - 把權杖寫進 repo 或任何檔案
  - 編造新聞或連結
  - 把原文整段複製進日報（只寫自己的摘要）
  - 讓我代你建立或輸入權杖、密碼

## Success Criteria

1. 每天台北時間 06:00 後 30 分鐘內，網頁出現當天日期的日報（Routine 偶爾可能延遲，第一週觀察實際時間）。
2. 每個領域有一段繁體中文總結。重領域有 5 則精讀（不足時最少 3 則並註明）加最多 5 則快訊，輕領域有 3～4 則精讀。每則精讀都有一句話說明、來源名稱、可點開的 https 連結；每則快訊有標題、來源名稱、可點開的 https 連結，並標示「未精讀」。
3. 國際新聞的專有名詞至少在第一次出現時附括號原文。
4. 連結都是真實存在的頁面：抽查 10 則，全部打得開、內容和說明相符。
5. `data/digests/` 永遠最多 7 個檔案，11/22 時最舊的是 11/16。
6. 頁面上可以切換最近 7 天的日報。
7. 在網頁點「+」或自己打字新增領域後，`data/topics.json` 幾秒內更新，隔天的日報就有這個領域。刪除、切換重／輕也一樣。
8. 手機（iOS Safari、Android Chrome）和電腦瀏覽器都能正常看，手機沒有水平捲動，可以加入主畫面。
9. Routine 某天失敗時，頁面顯示最近一份日報，並標示「今天的日報還沒更新」。
10. 單次執行用量：第一週實測，每次不超過 5 小時額度的約 25%。用本機的用量預測模型估算（只留在本機，不進 repo），4 重 3 輕約 10～14%，但這個模型沒有算到 thinking 和讀網頁時用的 Haiku，實際可能多一倍。超過上限時改 `data/limits.json`：先把 `heavy.briefs` 減到 3，再把 `heavy.items` 降到 3。

## Out of Scope (Deferred)

- **LINE 早上提醒**（3～5 行重點加網頁連結）：V2 第一個要做的。
- **LINE 聊天室裡的 AI 問答**：討論過（2026-11-28）。可以用排程任務的 API 觸發來做，但回覆慢、每題都要扣額度，決定不做。
- **即時新聞、一天多次更新**：你要的是每天一次的早報。
- **原生 App**：主畫面捷徑已經夠方便。
- **多人共用、帳號系統**：只有你自己用。
- **付費 API**：只用 Pro 額度。
- **離線閱讀（service worker）**：等實際使用後覺得需要再加。
- **保留超過 7 天、搜尋舊日報**：目前不需要。

## Open Questions

1. ~~公開性~~：已確認接受公開 repo（2026-11-22）。
2. ~~Routine 能否 push 到 `main`~~：已查證（2026-11-22）。預設推到 `claude/` 開頭的分支，但提示詞可以指定 `main`，限制只取決於 GitHub 的分支保護。詳見 `tasks/plan.md`。
3. ~~新聞來源怎麼選~~：已決定（2026-11-28）。用來源清單加 RSS 腳本，見內容規則和 `routine/sources.json`。
