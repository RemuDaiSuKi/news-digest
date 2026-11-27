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
