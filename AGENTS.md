# news-digest

個人用的繁中新聞日報：排程任務每天產生 `data/digests/*.json`，GitHub Pages 上的靜態網頁負責顯示。

- **每日排程任務：** 只照 `routine/PROMPT.md` 做，不要讀 `SPEC.md` 或 `tasks/`（浪費額度）。
- **開發 session：** 開始工作前先讀 `SPEC.md`（規格）和 `tasks/plan.md`（目前狀態、決定事項），任務清單在 `tasks/todo.md`。做完一個任務就在 todo 和 plan 勾掉。
- 每天產生日報的步驟寫在 `routine/PROMPT.md`，不要寫在這裡。

## 指令

```
node --test tests/          執行測試
node scripts/validate.mjs   驗證 data/
node scripts/prune.mjs      刪除超過 7 天的日報
```

## 規則

- 不裝任何套件，只用 Node 20+ 內建功能和原生 HTML/CSS/JS，不需要建置。
- AI 產生的文字一律用 `textContent` 放進頁面，連結只接受 `https://`。
- 介面文字、日報內容、文件都用繁體中文。
- 每個領域讀幾則寫在 `data/limits.json`，不要在程式或提示詞裡寫死數字。
- 改 JSON 格式、加套件或外部服務、改排程時間之前，先問使用者。
- repo 是公開的：不要把權杖、個人資料或本機路徑寫進任何檔案。

## yunstack

- 開關：`.yunstack/workflow.yaml`；崗位：`.yunstack/roles.yaml`；專案限制：`.yunstack/constitution.md`；審查規則：`REVIEW.md`。
- 改動直接 commit 並 push 到 `main`，不開 PR（`git.remote_mode: local-only`）。
- hook 接線在 `.claude/settings.json` 和 `.agents/hooks.json`，含本機路徑，不進 repo。
