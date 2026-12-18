# Tasks: 個人新聞日報 V1

Source: `SPEC.md`、`tasks/plan.md`
大小：S = 1～2 個檔案，M = 3～5 個檔案

---

## Phase 0：先排除最大風險

### T1：建立 repo、啟用 Pages、放佔位頁（S，Claude 用 gh 做，使用者只需登入 gh）✅ 2026-11-28 完成

**Description:** 由 Claude 用 `gh` 建立公開 repo `news-digest`，放一個最簡單的 `index.html` 和 `README.md`，開啟 GitHub Pages（從 `main` 分支的根目錄發布），確認手機打得開。這台電腦還沒裝 gh，詳細步驟見 `tasks/plan.md` 的「T1 的具體做法」。安裝 gh、建立公開 repo、第一次 push 之前，都要先問使用者。

**Acceptance criteria:**
- [x] `https://remudaisuki.github.io/news-digest/` 顯示佔位頁
- [x] repo 是公開的，`main` 沒有分支保護

**Verification:**
- [x] 手動：手機和電腦都打得開網址（2026-11-28 使用者手機確認）

**Dependencies:** None
**Files:** `index.html`、`README.md`、`.gitignore`

### T2：實測雲端排程任務（S，需要你操作）✅ 2026-11-28 完成

**Description:** 建立網路權限為 Full 的雲端環境，再建一個一次性的排程任務，提示詞是：搜尋 1 則台灣 NBA 新聞和 1 則國際 AI 新聞，打開原文，把標題、網址和自己寫的 100 字內摘要寫進 `spike/test.json`，push 到 `main`。

**Acceptance criteria:**
- [x] `main` 上出現 `spike/test.json`，網址打得開而且內容相符
- [x] 記錄這次 run 用了多少額度（到 usage 頁面看）
- [x] 確認用了哪些工具：網路搜尋、讀取網頁，還是 `curl`
- [x] 在雲端用 `curl` 抓一個台灣和一個國際媒體的 RSS，確認 Full 網路下抓得到（T4b 的腳本要在雲端跑）

**Verification:**
- [x] 手動：檢查 GitHub 上的 commit，並打開 JSON 裡的網址

**實測結果（2026-11-28）：**
- 環境 `news-digest`（Full 網路，id `env_016xoBzCs96GntpkJYLURR7b`），排程任務 `trig_01X3yEQ5v5FRxH16HA5eUusW`（一次性，Sonnet，不附加 connector）。這個任務是用 RemoteTrigger API 建立的。
- **第 1 次執行（約 90 秒）：** 搜尋、讀網頁、curl、RSS 都正常，但 push 到 `main` 回傳 403：「Claude doesn't have GitHub access」。**要 push 就必須在 repo 安裝 Claude GitHub App**。只連結 GitHub 帳號不夠，plan.md 原本的說法是錯的。
- **安裝 Claude GitHub App 之後（只授權 `news-digest`），第 2 次執行成功 push**。commit 作者是 `Claude <noreply@anthropic.com>`，不會公開個人 email。
- 工具：WebSearch、WebFetch、Bash(curl) 都能用。雲端 Node 是 v22.23.5。
- **WebFetch 會擋部分網域：** `www.bbc.co.uk` 回「unable to fetch」，但同一個網址用 curl 可以抓到（HTTP 200）。改用 curl 時，任務只讀了 og:description，沒有讀全文，不符合精讀規則，所以新增了 T4c。
- RSS：iThome、BBC World 都回 200。
- 抽查：NOWnews（NBA 11/26 戰報）標題、日期、比分和人名都和原文相符；TechCrunch（Character.AI 聊天紀錄拍賣）的 42 州、2,100 萬帳號、12/1 拍賣也都相符。TechCrunch 擋本機的 curl（Cloudflare），但雲端的 WebFetch 讀得到。
- 用量：第 1 次執行前後，5 小時從 12% 升到 17%（+5），每週從 6% 升到 7%（+1）。但這段時間本機的 Claude Code 對話（Opus）也在扣同一個額度，所以 +5 是上限，不是雲端任務的實際用量。T8 要在沒有同時使用 Claude 時量。

**Dependencies:** T1
**Files:** `spike/test.json`（排程任務產生，驗證完刪除）

### Checkpoint 0
- [x] T1、T2 都通過
- [ ] 不通的話先停下來，討論 RSS 等替代方案再繼續

---

## Phase 1：資料核心

### T3：JSON 格式和驗證腳本（M）✅ 2026-11-28 完成

**Description:** 實作 `scripts/validate.mjs`，檢查 `data/topics.json`、`data/index.json`、`data/digests/*.json` 是否符合 SPEC 的格式，再放一份 7 個領域（4 重 3 輕）的範例日報給後面的頁面開發用。

**Acceptance criteria:**
- [x] 符合格式的範例資料通過驗證，exit code 0
- [x] `topics.json`：每個領域都要有 `name` 和 `tier`，`tier` 只能是 `heavy` 或 `light`，名稱不能重複
- [x] 以下情況會報錯：缺欄位、重領域精讀不在 1～5 則或快訊超過 5 則、輕領域精讀不在 1～4 則或有快訊、精讀少於 3 則卻沒有 `note`、網址不是 https、日期不是 `YYYY-MM-DD`、同一天有重複網址（精讀和快訊一起算）、`index.json` 和實際檔案對不上
- [x] 錯誤訊息指出是哪個檔案、哪個欄位

**Verification:**
- [x] `node --test tests/` 通過
- [x] `node scripts/validate.mjs` 對範例資料回報 OK

**Dependencies:** None（可以和 Phase 0 同時做）
**Files:** `scripts/validate.mjs`、`tests/validate.test.mjs`、`data/topics.json`、`data/index.json`、`data/digests/2026-11-22.json`（範例）

### T4：只保留 7 天的清理腳本（S）✅ 2026-11-28 完成

**Description:** 實作 `scripts/prune.mjs --today YYYY-MM-DD --keep 7`，刪掉超過範圍的日報，並重寫 `index.json`（日期新的在前）。沒帶 `--today` 時用台北時間的今天。

**Acceptance criteria:**
- [x] today=2026-11-22 時，保留 11/16～11/22，11/15 以前的刪除
- [x] 跨月、跨年也正確（例如 2027-01-03 保留 2026-12-28～2027-01-03）
- [x] 不足 7 天時不刪任何檔案

**Verification:**
- [x] `node --test tests/` 通過（用暫存資料夾測試）

**Dependencies:** T3
**Files:** `scripts/prune.mjs`、`tests/prune.test.mjs`

### T4b：來源清單和 RSS 候選腳本（M）✅ 2026-11-28 完成

**Description:** 建立 `routine/sources.json`，每個初始領域列出台灣和國際的優先媒體（草稿見下方），逐一查證 RSS 網址：實際抓一次，確認是 RSS 2.0 或 Atom、有發布時間、網址是 https。查不到或抓不到的，`feeds` 留空陣列；有付費牆的標 `brief_only: true`。實作 `scripts/fetch-feeds.mjs --hours 24`：讀 `sources.json`，用 Node 內建的 `fetch` 同時抓所有 feed（每個 10 秒逾時），解析 `<item>`／`<entry>`，只留時間範圍內的，依 SPEC 的格式輸出到 stdout。不使用任何套件。

來源清單草稿（2026-11-28 討論，可以再改）：

| 領域 | 台灣 | 國際 | 只放快訊 |
|---|---|---|---|
| AI | iThome、數位時代、科技新報 | The Verge、TechCrunch、MIT Technology Review、Reuters、OpenAI／Anthropic／Google DeepMind 官方部落格 | |
| 科技 | iThome、科技新報、數位時代 | The Verge、Ars Technica、Engadget、Reuters | |
| 國際 | 中央社、公視新聞、聯合新聞網 | Reuters、AP、BBC、The Guardian、Al Jazeera | NYT、FT |
| 股市 | 鉅亨網、經濟日報、工商時報、MoneyDJ | Reuters、CNBC、MarketWatch | Bloomberg、WSJ |
| NBA | 運動視界 | ESPN、NBA.com | The Athletic |
| F1 | | Formula1.com、The Race、Motorsport.com | |
| 遊戲 | 巴哈姆特 GNN、4Gamers | IGN、GameSpot、Eurogamer | |

**Acceptance criteria:**
- [x] 每個重領域台灣和國際都至少有 2 個可用的 feed
- [x] 腳本輸出符合 SPEC 的格式，`published` 換成台北時間
- [x] 某個 feed 逾時、404 或格式錯誤時，記在 `failed_feeds`，其他照常輸出，exit code 0
- [x] 每個 feed 最多取 15 則（原本 30 則，實測輸出太大後調降），輸出不含摘要內文（只要標題、網址、時間），控制 token 數
- [x] 同一網址出現在多個 feed 時只留一筆

**Verification:**
- [x] `node --test tests/` 通過（`tests/fetch-feeds.test.mjs`，用 `tests/fixtures/` 的 RSS 2.0、Atom、CDATA、HTML 實體範例和假的 `fetch`）
- [x] 手動：本機實跑一次，看每個領域的候選數量，以及總輸出大約幾 KB

**實測結果（2026-11-28，本機）：**
- 41 個候選 feed 中，以下抓不到，`sources.json` 裡 `feeds` 留空：數位時代（404）、鉅亨網（404）、工商時報（403）、The Guardian（本機 403，雲端沒測）、聯合新聞網（每一則都是空的）、Formula1.com（沒有日期）。Reuters 和 AP 沒有公開 RSS。
- 正式清單 33 個 feed：24 小時內共 293 則候選，輸出 87 KB、297 行，最長一行 481 字。每個領域都有台灣和國際來源（F1 沒有台灣媒體的 feed）。
- 重領域台灣和國際都至少有 2 個 feed：AI（台灣 3／國際 5）、科技（3／5）、國際（2／2）、股市（3／3）。
- 輸出還是約 3 萬 token。如果 T8 實測用量太高，可以再調降每個 feed 的則數，或刪掉重疊的 feed。

**雲端探測後調整（2026-11-28）：** 本機和雲端被擋的網站不同，用 `scripts/probe-feeds.mjs` 在雲端檢查（一次性任務 `news-digest feed probe`）。
- 雲端 403：The Verge、Ars Technica、BBC、Eurogamer、DW、NYT、Wired、ZDNet、CNET、Polygon（本機都正常）。前四個在 `sources.json` 的 `feeds` 清空。
- 新增（雲端 feed 和文章都讀得到）：The Decoder、Google AI Blog（AI）；The Register、TechRadar（科技）；NPR、France 24（國際）；CBS Sports（NBA）；PC Gamer、Kotaku、Video Games Chronicle（遊戲）。
- 只能當快訊：South China Morning Post、MarketWatch（雲端讀不到文章），標 `brief_only`。IGN、GameSpot 文章讀不到，遊戲又沒有快訊，`feeds` 清空。
- 之後 feed 壞掉時，在雲端跑 `node scripts/probe-feeds.mjs` 檢查。


**Dependencies:** None（可以和 T3、T4 同時做）
**Files:** `routine/sources.json`、`scripts/fetch-feeds.mjs`、`tests/fetch-feeds.test.mjs`、`tests/fixtures/*.xml`

### T4c：讀文章內文的腳本（S）✅ 2026-11-28 完成

**Description:** T2 發現 WebFetch 會擋部分網域（例如 `bbc.co.uk`），但 curl 抓得到。可是直接讀原始 HTML 太花 token，只讀描述又不算精讀。所以實作 `scripts/read-article.mjs <url>`：用 Node 內建的 `fetch` 抓網頁，取出標題、發布時間和內文，輸出精簡的 JSON。內文依序找：JSON-LD 的 `articleBody`、`<article>` 裡的 `<p>`，最後才用整頁的 `<p>`。去掉 script、style、nav、footer 等雜訊，內文上限約 6,000 字。不使用任何套件。Routine 在 WebFetch 失敗時才改用這支腳本。

**Acceptance criteria:**
- [x] 輸出 `{ url, final_url, status, title, published, text, truncated }`；抓不到或不是 HTML 時，輸出 `error` 並以 exit code 1 結束
- [x] 內文不含 HTML 標籤，HTML 實體已解碼，連續空白已合併
- [x] 有 JSON-LD `articleBody` 時優先用它；`published` 從 `datePublished` 或 `article:published_time` 取得
- [x] 只接受 `https://` 網址，逾時 15 秒

**Verification:**
- [x] `node --test tests/` 通過（`tests/read-article.test.mjs`，用 `tests/fixtures/` 的 HTML 範例和假的 `fetch`）
- [x] 手動：對一篇 BBC 和一篇台灣媒體的文章實跑，內文和網頁上看到的一致

**實測結果（2026-11-28，本機）：**
- BBC（T2 時 WebFetch 被擋的那篇）：從 JSON-LD 以外的 `<article>` 段落讀到全文，超過 6,000 字截斷。
- 中央社：從 JSON-LD 的 `articleBody` 讀到全文（659 字）。iThome：`<article>` 裡 8 段內文；iThome 頁面沒有標準的發布時間欄位，`published` 是 null，日期改看 RSS。
- NOWnews：內文用 `<br>` 分段、沒有 `<p>`，第一版只抓到記者簡介。已改成「`<p>` 字數不到區塊一半時改用 `<br>`／區塊結尾切段」，現在讀得到全文，但會混入廣告字樣、相關新聞標題、記者名等短行，Routine 寫摘要時忽略即可。
- HTML 註解裡有 `>` 時會殘留 `-->`，已修正並加測試。

**Dependencies:** None
**Files:** `scripts/read-article.mjs`、`tests/read-article.test.mjs`、`tests/fixtures/*.html`

### Checkpoint 1
- [ ] `node --test tests/` 全部通過

---

## Phase 2：閱讀頁面

### T5：顯示最新日報（M）✅ 2026-11-28 完成

**Description:** `index.html` 讀 `data/index.json`，再讀最新的日報 JSON，依領域顯示總結和新聞列表，最下方顯示延伸推薦（這一步先不放「+」按鈕）。渲染邏輯寫成純函式，方便在 Node 裡測試。

**Acceptance criteria:**
- [x] 7 個領域依 `topics` 順序顯示，每區有總結、每則精讀有標題連結、一句話說明、來源和日期
- [x] 重領域的精讀下面有「快訊・未精讀」區塊，每則只有標題連結、來源和日期，預設收合，點一下展開；`briefs` 是空陣列時不顯示這個區塊
- [x] 標題（精讀和快訊）含 `<script>` 時顯示成純文字；`javascript:` 開頭的網址不會變成可點的連結
- [x] 連結在新分頁開啟，加上 `rel="noopener noreferrer"`

**Verification:**
- [x] `node --test tests/` 通過（`tests/render.test.mjs`）
- [x] 手動：本機預覽，在瀏覽器 375px 寬下沒有水平捲動

**Dependencies:** T3
**Files:** `index.html`、`assets/app.js`、`assets/render.js`、`assets/style.css`、`tests/render.test.mjs`

### T6：切換日期和未更新提示（S）✅ 2026-11-28 完成

**Description:** 頁面上方列出最近 7 天的日期，點擊就切換。如果最新一份不是台北時間的今天，顯示「今天的日報還沒更新，以下是 MM/DD 的內容」。

**Acceptance criteria:**
- [x] 7 個日期都能切換，網址帶 `?d=YYYY-MM-DD`，重新整理或分享後仍停在同一天
- [x] 最新日期不是今天時才顯示提示

**Verification:**
- [x] `node --test tests/` 通過（日期判斷函式）
- [x] 手動：用 3 份範例資料切換日期

**Dependencies:** T5
**Files:** `assets/app.js`、`assets/dates.js`、`tests/dates.test.mjs`

### T7：主畫面圖示、manifest、noindex、深色模式（S）✅ 2026-11-28 完成

**Description:** 加上 `manifest.webmanifest` 和 192px、512px 圖示，`<meta name="robots" content="noindex">`，以及跟隨系統設定的深色模式。

**Acceptance criteria:**
- [x] 能「加入主畫面」，圖示和名稱正確（2026-11-28 使用者手機確認）
- [x] 深色模式下文字清楚可讀

**Verification:**
- [x] 手動：你的手機實際加入主畫面一次

**Dependencies:** T5
**Files:** `manifest.webmanifest`、`assets/icons/icon-192.png`、`assets/icons/icon-512.png`、`index.html`、`assets/style.css`

### Checkpoint 2
- [x] 用範例資料部署到 Pages
- [x] 你在手機上看過版面並同意，再進入 Phase 3（2026-11-28）

---

## Phase 3：每日產生

### T8：撰寫排程任務的提示詞，手動執行一次（M） ✅ 2026-11-28 完成

**Description:** 撰寫 `routine/PROMPT.md`，把 SPEC 的內容規則、資料格式和執行步驟寫成排程任務照著做的完整指示：

1. `git pull --rebase`
2. 讀取領域清單、`data/limits.json`（各讀幾則，PROMPT.md 不要寫死數字）和過去 7 天的網址，執行 `node scripts/fetch-feeds.mjs --hours 24 > /tmp/candidates.json` 再用 Read 讀（直接看 Bash 輸出會被截斷）
3. 從候選挑選，不夠的用網路搜尋補，打開要精讀的新聞
4. 撰寫內容
5. 寫入 JSON
6. 執行 `prune` 和 `validate`
7. 驗證失敗就修正，最多重試 2 次，還是失敗就不 push
8. commit 並 push 到 `main`

排程任務本身的提示詞只寫「依照 routine/PROMPT.md 執行」。

**Acceptance criteria:**
- [x] 手動執行一次後，`main` 上出現當天的日報，`validate` 通過
- [x] 每個領域都有繁中總結。重領域 5 則精讀加最多 5 則快訊，輕領域 3～4 則精讀（不足時有 `note`），台灣和國際來源都有
- [x] 總結只提到精讀過的新聞；快訊的標題和搜尋結果的原標題意思相符
- [x] 國際專有名詞有括號原文；7 天內和同一天都沒有重複網址
- [x] 抽查 5 則精讀和 5 則快訊的連結，都打得開而且內容相符
- [x] 大部分新聞來自 `sources.json` 的媒體；`brief_only` 的媒體沒有出現在精讀

**Verification:**
- [x] 手動：打開 Pages 看當天日報，並記錄這次的用量（預估 10～14%，上限 25%）

**實測結果（2026-11-28，第一次實跑）：**
- 排程任務 `news-digest daily`（`trig_01J3FY3vF4okpLmtgtZYKGCY`），一次性，Sonnet，不附加 connector。T9 直接把它改成每天的排程。
- 143 秒完成，validate 通過。精讀／快訊：NBA 2/0、F1 4/0、遊戲 4/0、AI 5/5、科技 4/5、國際 5/5、股市 4/5。用量見 `tasks/usage-log.md`（5 小時 +11 以內）。
- 抽查 10 則精讀和 5 則快訊：連結都存在、內容相符（Motorsport.com 只擋本機 curl）。
- 發現並修正：F1 總結有一處原文沒有的字詞（已刪除，PROMPT 加規則）；科技、股市 4 則卻寫了 note（規則改寫，已更正）；任務先讀了 `tasks/plan.md`（CLAUDE.md 和 PROMPT 已排除）；科技快訊混進醫學和遊戲新聞（PROMPT 要求快訊切題）。
- `read-article.mjs` 讀不到巴哈姆特和 4Gamers 的內文，遊戲 4 則只靠頁面簡述寫。已修正（4Gamers 內文在 `<noscript>`；巴哈姆特沒有 `<article>`）並加測試。
- **雲端抓不到的 feed（HTTP 403，本機正常）：** The Verge ×2、Ars Technica、BBC ×3、Eurogamer。國際的國際來源只剩 Al Jazeera，遊戲幾乎沒有國際媒體。待找雲端可用的替代 feed。
- 台灣／國際來源：遊戲全是台灣媒體、F1 全是國際媒體（沒有台灣 F1 feed），其餘都有兩邊。

**Dependencies:** T2、T4、T4b、T4c、T5
**Files:** `routine/PROMPT.md`、`README.md`（加上排程設定步驟）

### T9：設定每天 05:37 的排程，觀察第一週（XS，需要你操作）（排程已設定 2026-11-28，觀察中）

**Description:** 把排程任務改成 cron `CRON_TZ=Asia/Taipei 37 5 * * *`，模型選 Sonnet。第一週每天記錄完成時間和用量。

**Acceptance criteria:**
- [ ] 連續 3 天自動產生日報，06:30 前出現在網頁上
- [ ] 每次用量低於 5 小時額度的 25%，超過就調整提示詞

**Verification:**
- [ ] 手動：`tasks/usage-log.md` 記錄每天的完成時間和用量

**設定（2026-11-28）：** `news-digest daily`（`trig_01J3FY3vF4okpLmtgtZYKGCY`）改成 cron `37 21 * * *`（API 用 UTC，等於台北 05:37），第一次執行是 2026-11-29 05:37。

**第 1 天（2026-11-29）：** 05:37 開始，05:40 push，`validate` 通過，8 個領域都有內容（含只靠搜尋的「台灣選舉」）。用量待記錄。

**Dependencies:** T8
**Files:** `tasks/usage-log.md`

### Checkpoint 3
- [ ] 連續 3 天自動產生，`validate` 都通過
- [ ] 抽查 10 則連結都正確

---

## Phase 4：領域管理

### T10：設定頁，設定權杖、列出和刪除領域、切換重／輕（M） ✅ 2026-11-28 完成

**Description:** `settings.html` 第一次打開時請你貼上 fine-grained 權杖，存在 localStorage，並提供「清除權杖」按鈕。用 GitHub Contents API 讀取 `data/topics.json`，列出所有領域，每個都可以刪除，也可以用「重／輕」切換鈕改 `tier`。寫入時帶 `sha`；遇到衝突（409）就重新讀取再試一次。頁面上附建立權杖的步驟說明，並說明重領域和輕領域差在哪（則數、快訊、用量）。

**Acceptance criteria:**
- [x] 刪除一個領域後，幾秒內 GitHub 上的 `topics.json` 就更新了，commit 訊息清楚（2026-11-28 使用者在手機和電腦實測新增、刪除）
- [x] 把一個領域從輕切成重（或反過來）後，`topics.json` 的 `tier` 幾秒內更新（2026-11-28 使用者在電腦和手機實測，另一台裝置重新整理就看得到），隔天的日報照新設定產生
- [x] 頁面顯示目前有幾個重領域，提醒重領域越多用量越高
- [x] 權杖錯誤或過期時，顯示清楚的錯誤訊息，不會讓頁面壞掉
- [x] 權杖不會出現在網址、console 或任何檔案裡

**Verification:**
- [x] `node --test tests/` 通過（用假的 `fetch` 測試 `topics.js` 的請求格式、切換 `tier` 和衝突重試）
- [x] 手動：你在手機上貼權杖，把一個領域切成重再切回輕，並刪除、新增測試領域（2026-11-28）

**Dependencies:** T3
**Files:** `settings.html`、`assets/topics.js`、`tests/topics.test.mjs`、`assets/style.css`

### T11：推薦的「+」按鈕，以及自己打字新增（S） ✅ 2026-11-29 完成

**Description:** 日報底部每個延伸推薦旁加「+」按鈕。設定頁加一個輸入框，可以自己打字新增領域。兩者都呼叫 `topics.js` 的同一個新增函式。沒有權杖時，點「+」會帶你到設定頁。

**Acceptance criteria:**
- [x] 點「+」後按鈕變成「已加入，明天生效」，`topics.json` 已更新，新領域的 `tier` 是 `light`
- [x] 自己打字新增時，空白和重複的名稱會被擋下，並顯示原因
- [x] 隔天的日報出現新領域（11/29 日報有「台灣選舉」，4 則精讀，延伸推薦沒有重複；只靠網路搜尋也能產生）

**Verification:**
- [x] `node --test tests/` 通過（新增時去除空白、重複檢查）
- [x] 手動：加一個推薦領域、自己打一個領域，隔天確認兩個都出現（2026-11-28 手機和電腦都能用「+」和手打新增、刪除；保留「台灣選舉」（輕領域，不在 sources.json，要靠網路搜尋），11/29 使用者確認通過後刪除「台灣選舉」）

**Dependencies:** T10
**Files:** `assets/app.js`、`assets/render.js`、`settings.html`、`assets/topics.js`、`tests/topics.test.mjs`

### T12：深淺模式開關、領域標題放大和收合（S）（2026-12-10 新增）

**Description:** 設定頁加「外觀」選單：跟隨系統／淺色／深色，存在 localStorage，兩個頁面載入前就套用（避免閃一下）。日報每個領域的標題放大，整個領域可以點標題收起來，預設展開。

**Acceptance criteria:**
- [x] 瀏覽器是深色時，選「淺色」後兩個頁面都是淺色，重新整理後還在
- [x] 選「跟隨系統」恢復原本的行為
- [x] 點領域標題可以收起和展開整個領域，標題比原本大

**Verification:**
- [x] `node --test tests/` 通過（領域包在預設展開的 `details` 裡）（瀏覽器模擬深色手機畫面已測）
- [ ] 手動：手機和電腦各試一次

**Files:** `assets/style.css`、`assets/render.js`、`assets/settings.js`、`index.html`、`settings.html`、`tests/render.test.mjs`

### T13：收藏夾（M）（2026-12-18 新增）

**Description:** 日報每則精讀和快訊旁加收藏鈕，收藏存在 `data/favorites.json`（格式見 SPEC），用跟領域一樣的權杖寫入，手機和電腦同步。頂端「設定」旁加「收藏」連結，到獨立的 `favorites.html`，照收藏時間新到舊列出，每則可以取消收藏。收藏的新聞不受 7 天清除影響。

**Acceptance criteria:**
- [ ] 點收藏鈕後幾秒內 `data/favorites.json` 更新，按鈕變成已收藏；再點一次取消
- [ ] 一台裝置收藏的，另一台重新整理就看得到
- [ ] 原本的日報被 `prune.mjs` 刪掉後，收藏頁還看得到那則新聞
- [ ] 沒有權杖時點收藏，帶到設定頁
- [x] 收藏的文字一律用 `textContent`，連結只接受 https

**Verification:**
- [x] `node --test tests/` 通過（新增、重複、取消收藏、`validate` 檢查 `favorites.json`）
- [ ] 手動：手機收藏一則精讀、一則快訊，電腦上取消其中一則

**Files:** `data/favorites.json`、`assets/topics.js`（共用的 GitHub 讀寫）、`assets/render.js`、`assets/app.js`、`favorites.html`、`assets/favorites.js`、`scripts/validate.mjs`、`tests/`

### T14：用 impeccable 重新設計前端（M）（2026-12-18 新增，T13 之後做）

**Description:** 用 impeccable 先評一輪日報頁、設定頁、收藏頁，提出改版方向給你確認，再改。仍然是原生 HTML/CSS/JS，不裝套件。

**Acceptance criteria:**
- [x] 你確認改版方向後才動手（2026-12-18 選「剪報簿」）
- [ ] 三個頁面套同一套設計，深淺模式、收合、收藏都照常運作
- [ ] 每則精讀和快訊旁邊有收藏圖示（2026-12-18 使用者要求）
- [ ] 「設定」和「回日報」改成圖示按鈕，保留無障礙標籤（2026-12-18）
- [ ] 日報頁的設定圖示固定在畫面最上方，捲動時不會消失（2026-12-18）
- [ ] 每個領域面板底部也有收起按鈕，讀完一個收一個（2026-12-18）

### T15：今日目錄、整體統一、畫面減量（S）（2026-12-19 新增）

**Description:** 使用者覺得畫面太花、東西太多，尤其日報第一屏同時有日期和第一個領域。用 impeccable 的 layout／distill 整理：

- 頂部：正在看的那天放大成一段黃膠帶，旁邊寫星期和更新時間；其他天收成一排可以橫向滑的小膠帶；拿掉重複的日期那一行。
- 今日目錄：一行文字索引列出當天所有領域，點了跳到那一區（收起的會自動展開）。
- 整體統一：標題只有一種（報紙紙條）、區塊只有一種（大頁紙，含延伸推薦、收藏清單、設定面板）、按鈕只有兩種（細框，加上送出表單的墨色實心）、輸入框用白紙色、「+」改成「＋ 加入」、快訊展開列跟「收起」同一種細框。
- 減量：新聞不再是大頁紙裡的白紙片（卡片套卡片），改成大頁紙上用虛線分開的列；連結底線變細。

**Acceptance criteria:**
- [x] 日期只出現一次，第一屏看得到今日目錄
- [x] 點目錄跳到對應領域，頁首不擋標題
- [x] 三個頁面的標題、區塊、按鈕樣式一致
- [ ] 使用者在手機上確認畫面不再太花

**Files:** `assets/render.js`、`assets/app.js`、`assets/style.css`、`tests/render.test.mjs`、`DESIGN.md`

### T16：配色優化與點標題回頂端（S）（2026-12-19 新增）

**Description:** 用 impeccable 的 colorize 原則優化剪報簿配色，修正淺色書籤／焦點框與深色膠帶文字的 WCAG 對比，拉開牛皮紙底、大頁紙、標題紙條的三層紙張亮度，並讓日報頁頂端懸浮列的「新聞日報」可點擊回到最頂端。

**Acceptance criteria:**
- [x] 淺深兩套主題的文字、書籤圖示、焦點框與膠帶皆通過 WCAG AA 對比
- [x] 點日報頁懸浮列的「新聞日報」會捲回畫面最頂端
- [ ] 使用者在手機上確認新配色和回頂端操作

**Files:** `assets/style.css`、`index.html`、`settings.html`、`favorites.html`、`assets/app.js`、`DESIGN.md`

### Checkpoint 4（完成）
- [ ] SPEC.md 的 10 條成功標準逐條打勾
- [ ] 你確認 V1 完成
