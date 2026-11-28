// 刪除超過保留天數的日報，並依剩下的檔案重寫 index.json（新的在前）。
//
//   node scripts/prune.mjs                              今天（台北時間），保留 7 天
//   node scripts/prune.mjs --today 2026-11-22 --keep 7
//   node scripts/prune.mjs --data DIR                   處理其他資料夾

import { readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isValidDate } from "./validate.mjs";

const DIGEST_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;

export function taipeiToday(now = new Date()) {
  // en-CA 的日期格式剛好是 YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(now);
}

export function prune(dataDir, today, keep) {
  if (!isValidDate(today)) throw new Error(`--today 必須是 YYYY-MM-DD 的有效日期，目前是 ${JSON.stringify(today)}`);
  if (!Number.isInteger(keep) || keep < 1) throw new Error(`--keep 必須是正整數，目前是 ${JSON.stringify(keep)}`);

  const [y, m, d] = today.split("-").map(Number);
  const oldestKept = new Date(Date.UTC(y, m - 1, d - (keep - 1))).toISOString().slice(0, 10);

  const digestDir = join(dataDir, "digests");
  const dates = readdirSync(digestDir)
    .map((name) => DIGEST_RE.exec(name)?.[1])
    .filter((date) => date && isValidDate(date))
    .sort();
  const removed = dates.filter((date) => date < oldestKept);
  const kept = dates.filter((date) => date >= oldestKept).reverse();

  for (const date of removed) unlinkSync(join(digestDir, `${date}.json`));
  writeFileSync(join(dataDir, "index.json"), JSON.stringify({ dates: kept }, null, 2) + "\n");
  return { removed, kept };
}

function arg(argv, name) {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
}

function main(argv) {
  const dataDir = resolve(arg(argv, "--data") ?? "data");
  const today = arg(argv, "--today") ?? taipeiToday();
  const keep = Number(arg(argv, "--keep") ?? 7);
  try {
    const { removed, kept } = prune(dataDir, today, keep);
    console.log(`今天 ${today}，保留 ${keep} 天：刪除 ${removed.length} 份（${removed.join("、") || "無"}），保留 ${kept.length} 份`);
    return 0;
  } catch (e) {
    console.error(e.message);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
