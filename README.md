# news-digest

個人用的繁體中文新聞日報。每天早上 6 點（台北時間）由 Claude Code 排程任務產生日報 JSON，網頁放在 GitHub Pages。

- 規格：[SPEC.md](SPEC.md)
- 計畫與任務：[tasks/plan.md](tasks/plan.md)、[tasks/todo.md](tasks/todo.md)

## 常用指令

```
本機預覽：  npx --yes serve@14.2.4 .   （或 python -m http.server 8000）
執行測試：  node --test tests/
驗證資料：  node scripts/validate.mjs
```

需要 Node.js 20 以上，不需要安裝任何套件。

## 每日排程任務

日報由 Claude Code 雲端排程任務產生，完整步驟寫在 [routine/PROMPT.md](routine/PROMPT.md)。設定方式：

1. 在 claude.ai 連結 GitHub，並在這個 repo 安裝 Claude GitHub App（push 需要）。
2. 建立雲端環境，網路權限選 **Full**（預設的 Limited 會擋新聞網站）。不需要 setup script。
3. 建立排程任務：選這個 repo 和上面的環境，模型 Sonnet，不附加 connector。提示詞只寫：

   ```
   依照 repo 裡的 routine/PROMPT.md 執行，完成後 push 到 main。
   ```

4. 排程設在台北時間每天 05:37。網頁介面可以用 `CRON_TZ=Asia/Taipei 37 5 * * *`；用 API 設定時 cron 一律是 UTC，要寫 `37 21 * * *`。

要調整每個領域讀幾則，改 `data/limits.json`；要調整新聞來源，改 `routine/sources.json`。
