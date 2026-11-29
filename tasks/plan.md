# Implementation Plan: 個人新聞日報 V1

Source spec: `SPEC.md`（2026-11-22 核准）
任務細節與勾選清單：`tasks/todo.md`

## Overview

做一個放在 GitHub Pages 的靜態網頁，每天由 Claude Code 雲端排程任務（原名 Routines，官方文件已改稱「scheduled tasks」）產生 7 個領域的繁中日報 JSON，再 push 到 repo。網頁只負責讀 JSON 顯示，另有設定頁，可以用 GitHub 權杖直接修改 `data/topics.json`。

2026-11-28 修訂：領域分成重領域（精讀 5 則＋快訊最多 5 則）和輕領域（精讀 3～4 則），在設定頁可以切換。快訊只有標題和連結，不打開讀，所以加量的成本很低。LINE 聊天室裡的 AI 問答決定不做。

## 查證官方文件後確定的事（2026-11-22）

來源：code.claude.com/docs/en/routines、/docs/en/cloud-environments

| 項目 | 文件怎麼說 | 對計畫的影響 |
|---|---|---|
| push 到 `main` | 預設推到 `claude/` 開頭的分支，但「除非提示詞指定其他分支」。限制靠 GitHub 的分支保護設定，排程任務本身沒有這類設定 | 提示詞直接指定 push 到 `main`，`main` 不設分支保護。規格的 Open Question 2 已解決 |
| 排程時間 | 有每天等預設選項，也能自訂 cron。cron 用 UTC，可加 `CRON_TZ=` 指定時區。整點啟動可能晚幾分鐘 | 用 `CRON_TZ=Asia/Taipei 37 5 * * *`，05:37 開始跑，06:00 前後就能看到 |
| 方案與額度 | Pro 可用，扣訂閱額度的方式和互動式 session 一樣。額度用完、又沒開額外用量時，執行會被拒 | 和規格一致。文件沒寫每天執行次數上限 |
| 網路 | 預設環境是「Limited」，只開放套件庫、GitHub 等網域，新聞網站很可能被擋。可以改成「Full」（任何網域） | **要建立一個 Full 網路的環境**。網路搜尋工具在雲端能不能用，文件沒寫，所以 T2 要先實測 |
| repo 存取 | 需要連結 GitHub 身分，在任務的進階設定選 repo | **T2 實測更正（2026-11-28）：** 只連結 GitHub 可以 clone，但 push 會被拒（403）。必須在 repo 安裝 Claude GitHub App。已安裝，只授權 `news-digest` |
| 手動測試 | 任務頁有「Run now」 | T2、T8 都用它測試 |
| Node | 雲端環境預裝 Node 22 | 腳本不需要 setup script |

## Architecture Decisions

- **AI 只產生資料，畫面由固定程式負責。** 日報是 JSON，網頁用 `textContent` 渲染，避免 AI 輸出的文字被當成程式碼執行，也讓 AI 的輸出格式能用 `validate.mjs` 自動檢查。
- **不用框架、不需要建置、不裝套件。** 一個人用的小網頁，越少零件越不會壞。測試用 Node 內建的 `node --test`。
- **讀資料走 Pages，改設定走 GitHub API。** 日報 JSON 從 Pages 讀（加 `?t=` 避開快取）。設定頁讀寫 `topics.json` 一律走 GitHub Contents API，才能拿到最新版本和 `sha`，避免覆蓋掉別人的修改。
- **排程任務 push 前先 `git pull --rebase`。** 你可能半夜在手機上改過領域，這樣才不會衝突。
- **05:37 開始跑，不是 06:00。** 官方建議避開整點，加上一次執行要花 10 到 20 分鐘，提早開始，6 點左右就能看到。新聞的時間範圍以實際執行時間往前推 24 小時。
- **模型選 Sonnet。** 統整品質夠，用量又比 Opus 省很多。第一週看用量再調整。
- **先用 RSS 列候選，再用搜尋補（2026-11-28）。** 每個領域在 `routine/sources.json` 維護優先媒體和 RSS 網址。`fetch-feeds.mjs` 只輸出過去 24 小時內的標題、網址、時間，每則幾十個 token，比搜尋結果省，發布時間也準確。清單內找不到的消息才用網路搜尋。
- **則數放在 `data/limits.json`（2026-11-28）。** 重／輕領域的精讀和快訊上限都寫在這個檔案，Routine 和 `validate.mjs` 都讀它，要調整只改一個地方。`validate.mjs` 只用它檢查最新一份日報，調低數字不會讓舊日報驗證失敗。
- **重領域靠快訊加量，不靠多讀。** 用量主要花在「打開讀了幾篇」：每讀一篇，內容就進到上下文，之後每一步都要再讀一次。快訊只用搜尋結果的標題，幾乎不增加用量。總結只根據精讀，避免寫出沒讀過的內容。

## Task List

### Phase 0：先排除最大風險
- [x] T1：建立 repo、啟用 GitHub Pages，放一個佔位頁 *（需要你操作）*
- [x] T2：實測雲端排程任務能不能搜尋、打開新聞網站，並 push 到 `main` *（需要你操作）*，結果見 `tasks/todo.md` 的 T2

### Checkpoint 0
- [x] 手機打得開佔位網址
- [x] 測試 run 有 push 一個檔案到 `main`，而且從台灣和國際新聞網站都抓得到內容
- [ ] 不通的話先停下來，和你討論替代方案

### Phase 1：資料核心
- [x] T3：定義 JSON 格式和 `validate.mjs`，加上範例資料和測試
- [x] T4：`prune.mjs`，只保留 7 天並更新 `index.json`，加上測試
- [x] T4b：`routine/sources.json` 來源清單（查證 RSS 網址）和 `fetch-feeds.mjs` 候選腳本，加上測試
- [x] T4c：`read-article.mjs`，WebFetch 被擋時用來讀文章內文，加上測試

### Checkpoint 1
- [ ] `node --test tests/` 全部通過

### Phase 2：閱讀頁面
- [x] T5：`index.html` 顯示最新一份日報（用範例資料），含跳脫處理的測試
- [x] T6：切換 7 天日期，以及「今天的日報還沒更新」的提示
- [x] T7：主畫面圖示、manifest、`noindex`、深色模式

### Checkpoint 2
- [x] 用範例資料部署到 Pages，在你的手機上加入主畫面，看起來正常
- [x] 請你看過一次版面，再進入產生日報的階段

### Phase 3：每日產生
- [x] T8：撰寫 `routine/PROMPT.md`，手動執行一次，產出真實日報
- [ ] T9：設定每天 05:37 的排程，觀察第一週

### Checkpoint 3
- [ ] 連續 3 天自動出現日報，`validate` 都通過
- [ ] 抽查 10 則連結都正確
- [ ] 記錄每次的用量，確認低於 5 小時額度的 25%

### Phase 4：領域管理
- [x] T10：`settings.html`，設定權杖、列出和刪除領域
- [x] T11：底部推薦的「+」按鈕，以及自己打字新增

### Checkpoint 4（完成）
- [ ] SPEC.md 的 10 條成功標準逐條檢查
- [ ] 請你確認 V1 完成

Phase 4 只依賴 Phase 1，可以和 Phase 3 同時進行。但 Phase 3 要等每天的實際結果，所以實際做法是：T8 做完、排程設好後，等結果的那幾天做 Phase 4。

## 需要你親手做的事

這些涉及你的帳號、權杖或對外發布，必須由你操作，或由你明確同意後我才做：

1. 建立公開 repo（或同意我用 `gh` 幫你建立和 push），並在設定裡開啟 Pages。
2. 在 claude.ai 連結 GitHub，建立一個網路權限為 Full 的雲端環境。
3. 建立排程任務：選 repo、選環境、選 Sonnet、貼上提示詞、設定 cron。
4. 建立 fine-grained 權杖：只限這個 repo，權限只開 Contents 的讀寫。然後在每台裝置的設定頁貼一次。我會寫步驟說明，但不會經手權杖。

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| 雲端 session 不能用網路搜尋，或新聞網站被擋 | High | T2 先實測。改成 Full 網路。真的不行就改讀各媒體的 RSS（Full 網路可以直接 `curl`） |
| 有些新聞網站擋爬蟲或要付費（例如部分股市、國際媒體） | Med | 提示詞要求選打得開的來源，打不開就換一篇，不可以只根據標題寫 |
| AI 編造連結 | High | 提示詞規定精讀只能放實際打開過的網址，快訊只能放這次搜尋結果裡的網址。`validate` 檢查網址格式。Checkpoint 3 抽查 |
| 媒體的 RSS 網址改了或停用 | Med | 腳本把失敗的 feed 記在 `failed_feeds`，Routine 改用搜尋補。第一週看 `failed_feeds`，壞掉的就更新 `sources.json` |
| 快訊標題翻譯走樣 | Low | 提示詞規定只翻原標題，不加入原標題沒有的資訊；頁面標「未精讀」。T8 抽查 |
| 7 個領域用量超出預期 | Med | 第一週記錄用量。超過 25% 就每領域降到 3 則，或改成只讀摘要段落 |
| 排程任務還是預覽功能，規則可能變 | Med | 提示詞和腳本都放在 repo 裡，平台變了只要重設排程 |
| Pages 快取讓你看到舊資料 | Low | 抓 JSON 時加時間戳參數，`fetch` 用 `cache: "no-store"` |
| 你在手機改領域時，排程任務剛好在 push | Low | 排程任務 push 前先 `git pull --rebase`。設定頁寫入時帶 `sha`，衝突就重新讀取再試 |
| 權杖存在瀏覽器 localStorage | Low | 權杖只限這個 repo 的 Contents 權限。頁面不載入任何第三方程式碼。設定頁提供「清除權杖」按鈕 |

## Open Questions

1. ~~建 repo 的方式~~：使用者不想自己 push，要由 Claude 建立 repo 並 push（2026-11-22）。
2. ~~repo 名稱~~：維持 `news-digest`。

---

# 給下一個 session 的交接（2026-11-22）

下一個 session 只要讀這份檔案、`SPEC.md`、`tasks/todo.md`，就能接著做，不需要先前的對話紀錄。

## 目前狀態

- **已完成：** 需求訪談 → `SPEC.md` 已核准 → 本計畫已寫好。
- **已完成（2026-11-28）：** T1、T2、T3。
  - repo：https://github.com/RemuDaiSuKi/news-digest（公開，`main` 沒有分支保護，已安裝 Claude GitHub App）
  - 網頁：https://remudaisuki.github.io/news-digest/
  - gh 2.106.0 已安裝並登入（`C:\Program Files\GitHub CLI\gh.exe`）
  - 這個 repo 的 commit email 設成 GitHub noreply（只設在 repo 的 local config，全域設定不動），避免公開個人 email。之後在這個 repo commit 都會用它。
  - 雲端環境 `news-digest`（Full 網路）已建立。T2 的一次性測試任務已經跑完，不會再執行；要刪除的話到 https://claude.ai/code/routines 。
- **已完成：** Phase 1、Phase 2（T4～T7），Checkpoint 2 使用者已在手機確認（2026-11-28）。
- **T8 完成（2026-11-28）：** 第一份真實日報已上線，排程任務 `news-digest daily`（`trig_01J3FY3vF4okpLmtgtZYKGCY`）目前是一次性的。
- **T9 排程已設定（2026-11-28）：** `news-digest daily` 每天台北 05:37 執行（API cron `37 21 * * *`，UTC），第一次是 11/29。要連續 3 天成功、每天記錄用量到 `tasks/usage-log.md`。
- **雲端被擋的 feed 已替換（2026-11-28）**，細節見 `tasks/todo.md` 的 T4b。
- **Phase 4 完成（2026-11-29）：** T10、T11 都通過實測。
- **下一步：** T9 觀察到連續 3 天（11/29 第 1 天成功），然後做 Checkpoint 3、4。

## 使用者偏好（訪談時確認的）

- 用繁體中文溝通，所有介面文字和日報內容都用繁體中文。
- 想要的是：手機、電腦都能開；每天第一次開手機就有整理好的日報；主要是自己點進網頁看，之後再加 LINE 提醒。
- 統整的形式：每個領域一段總結（把當天的新聞串起來，講發生了什麼、為什麼重要），每則新聞再加一句話說明和來源連結。
- 來源要台灣和國際都有。國際新聞的專有名詞用括號保留原文。
- 用 Claude Pro 額度，裝置關著也要能跑，不付費用 API。
- 保留 7 天日報（11/22 時保留 11/16～11/22）。
- 初始領域：NBA、F1、遊戲、AI、科技、國際、股市。
- 網頁改領域的方式：用 GitHub fine-grained 權杖。
- 領域分重／輕（2026-11-28）：重領域 AI、科技、國際、股市，精讀 5 則＋快訊最多 5 則；輕領域 NBA、F1、遊戲，精讀 3～4 則。設定頁可以切換，新領域預設輕。
- 不做 LINE 聊天室裡的 AI 問答（2026-11-28）。V2 的 LINE 只做早上提醒。
- 新聞來源用「來源清單＋RSS 腳本」（2026-11-28），清單草稿在 `tasks/todo.md` 的 T4b。
- 用量預測模型的資料夾改名為 `usage_prediction/`（2026-11-28）。使用者不想公開，已加進 `.gitignore`，只留在本機。2026-11-28 改寫了 git 歷史並強制 push，`main` 的所有 commit 都不含它；但用舊 commit ID 直接查，GitHub 上仍查得到舊版本。使用者評估風險低，決定不刪掉重建 repo，也不聯絡 GitHub 客服。
- 接受公開 repo，也接受每次執行用掉 5 小時額度的約 25%。
- **不想自己 push：** 建 repo、commit、push 都由 Claude 做。但這是對外發布的動作，下一個 session 第一次建立公開 repo、第一次 push 前，要再跟使用者確認一次。
- 使用者要在其他 session 繼續做，所以所有決定都要寫進這幾份文件。

## 這台電腦的環境（2026-11-22 檢查）

| 工具 | 狀態 |
|---|---|
| git | 2.55.0（Git for Windows，內含 Git Credential Manager） |
| node | 2026-11-28 發現沒裝，用 winget 裝了 LTS v26.13.1（`C:Program Files
odejs`，新開的終端機才會在 PATH 裡）。腳本設計成 Node 20 以上就能跑；雲端是 Node 22 |
| gh（GitHub CLI） | **沒有安裝** |
| 作業系統 | Windows 11，預設 shell 是 PowerShell 5.1 |

## T1 的具體做法（Claude 用 gh 建立並 push）

1. **安裝 gh**（先問使用者，同意才裝）：
   ```powershell
   winget install --id GitHub.cli -e
   ```
   裝完要重開終端機，PATH 才會更新。
2. **登入 gh**（使用者自己做，Claude 不經手帳密或驗證碼）：請使用者在終端機執行下面這行，再依照瀏覽器上的步驟完成。
   ```powershell
   gh auth login --web --git-protocol https
   ```
   完成後 Claude 執行 `gh auth status` 確認。
3. **在這個專案資料夾初始化**：`git init -b main`，加上 `README.md`、`.gitignore`、佔位的 `index.html`，然後 commit。
4. **建立公開 repo 並 push**（先跟使用者確認一次）：
   ```powershell
   gh repo create news-digest --public --source . --remote origin --push
   ```
5. **開啟 Pages**（從 `main` 的根目錄發布）：
   ```powershell
   gh api -X POST repos/{owner}/news-digest/pages -f "source[branch]=main" -f "source[path]=/"
   ```
   `{owner}` 用 `gh api user --jq .login` 取得。大約 1 分鐘後，`https://<owner>.github.io/news-digest/` 就能打開。
6. 確認 `main` 沒有分支保護（新建的 repo 預設沒有）。

## T2 的設定步驟（使用者在 claude.ai 操作，Claude 在旁說明）

1. 在 claude.ai 的 Claude Code 設定裡連結 GitHub 帳號（排程任務 clone repo 用），並在 repo 安裝 Claude GitHub App（push 需要，T2 實測確認）。
2. 建立一個雲端環境，例如命名為 `news-digest`：
   - 網路權限選 **Full**（任何網域）。預設的 Limited 只開放 GitHub、套件庫等網站，新聞網站會被擋，回傳 403 或 ENOTFOUND。
   - 不需要 setup script，雲端已經預裝 Node 22。
3. 建立排程任務（官方文件已把 Routines 改稱「scheduled tasks」）：
   - Repository：`news-digest`
   - Environment：上一步建立的環境
   - 模型：Sonnet
   - T2 的提示詞見 `tasks/todo.md` 的 T2
   - 先用一次性任務，再按「Run now」
4. 到 `claude.ai/settings/usage` 記錄這次 run 用掉多少額度。

## T9 正式排程的設定

- Custom cron：`CRON_TZ=Asia/Taipei 37 5 * * *`（台北時間每天 05:37）。
- 排程任務的提示詞只寫：「依照 repo 裡的 `routine/PROMPT.md` 執行，完成後 push 到 `main`。」
- 提示詞必須明確寫「push 到 `main`」，否則會推到 `claude/` 開頭的分支。

## T10 建立權杖的步驟（使用者自己做，Claude 寫在設定頁上當說明）

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token。
2. Repository access 選 **Only select repositories → news-digest**。
3. Permissions → Repository permissions → **Contents: Read and write**，其他都不開。
4. 期限建議 1 年，到期前會收到 GitHub 的提醒。
5. 複製權杖，貼到每台裝置的 `settings.html`。權杖只存在那台裝置的瀏覽器裡。

## 用量估算（給使用者的說明，非官方數字）

- Anthropic 沒有公布 Pro 的 5 小時和每週額度的具體數字。
- 原本以 3 到 5 個領域估計，每次約用掉 5 小時額度的 5～15%，每週合計約 5～15%。現在是 7 個領域，所以上限放寬到約 25%。T2、T8、T9 要實測。
- 2026-11-28 用 `usage_prediction/usage_model.py` 重新估算（Sonnet，假設每次搜尋結果約 3k token、每篇文章約 2k token）：7 × 5 則全部精讀約 9～13%；4 重（精讀 5＋快訊 5）3 輕（精讀 4）約 10～14%；全部精讀 8 則約 15～16%。這個模型的權重是在 `--effort low`、不帶工具時量的，沒有算到 thinking 和讀網頁時用的 Haiku，實際可能多一倍。
- 05:37 開始跑會開啟一個 5 小時的額度窗口，使用者 05:37 到 10:37 之間自己用 Claude 時，可用額度會少一點。

## 參考來源

- 排程任務（Routines）：https://code.claude.com/docs/en/routines
- 雲端環境與網路權限：https://code.claude.com/docs/en/cloud-environments
- Pro 方案額度：https://support.claude.com/en/articles/8324991-about-claude-s-pro-plan-usage
- GitHub Pages REST API：https://docs.github.com/en/rest/pages/pages
