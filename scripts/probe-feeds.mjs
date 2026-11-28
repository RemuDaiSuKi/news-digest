// 檢查來源清單：每個媒體的 feed 抓不抓得到、最近有幾則，以及最新一篇文章讀不讀得到內文。
// 本機和雲端被擋的網站不一樣，要確認雲端能不能用，就在雲端跑這支。
//
//   node scripts/probe-feeds.mjs                        檢查 routine/sources.json
//   node scripts/probe-feeds.mjs --sources other.json --hours 48

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fetchFeeds, validateSources } from "./fetch-feeds.mjs";
import { readArticle } from "./read-article.mjs";

export async function probeFeeds(sources, { now = new Date(), hours = 48, fetchImpl = fetch } = {}) {
  const { candidates, failed_feeds } = await fetchFeeds(sources, { now, hours, fetchImpl });
  const names = [...new Set(Object.values(sources.topics).flat().filter((s) => s.feeds.length).map((s) => s.name))];
  return Promise.all(
    names.map(async (source) => {
      const failed = failed_feeds.find((f) => f.source === source);
      const mine = candidates.filter((c) => c.source === source);
      let article = "-";
      if (mine.length) {
        try {
          article = `${(await readArticle(mine[0].url, { fetchImpl })).text.length} 字`;
        } catch (e) {
          article = `讀不到：${e.message}`;
        }
      }
      return { source, feed: failed ? failed.error : "ok", candidates: mine.length, article };
    }),
  );
}

async function main(argv) {
  const arg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const sources = JSON.parse(readFileSync(resolve(arg("--sources") ?? "routine/sources.json"), "utf8"));
  const errors = validateSources(sources);
  if (errors.length) {
    console.error(errors.join("\n"));
    return 1;
  }
  for (const r of await probeFeeds(sources, { hours: Number(arg("--hours") ?? 48) })) {
    console.log(`${r.feed === "ok" ? "OK  " : "FAIL"} | ${r.source} | feed: ${r.feed} | ${r.candidates} 則 | 文章: ${r.article}`);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2));
}
