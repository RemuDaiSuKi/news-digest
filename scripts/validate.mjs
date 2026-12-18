// 檢查 data/ 底下的 topics.json、limits.json、index.json、favorites.json、digests/*.json 是否符合 SPEC.md 的格式。
// 則數上限來自 limits.json，只套用在最新一份日報；舊日報只檢查格式，所以調低上限不會讓舊日報驗證失敗。
//
//   node scripts/validate.mjs              檢查 ./data
//   node scripts/validate.mjs --data DIR   檢查其他資料夾
//
// 全部通過時印出 OK、exit code 0；有錯誤時逐行列出、exit code 1。

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const TIERS = ["heavy", "light"];
const REGIONS = ["tw", "intl"];
const MAX_PER_TOPIC = 10; // 擋掉 limits.json 打錯成 50 這種會吃光額度的值
const MIN_ITEMS_WITHOUT_NOTE = 3;
const SUGGESTIONS = { min: 3, max: 5 };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export function isValidDate(value) {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function isValidDateTime(value) {
  return typeof value === "string" && DATETIME_RE.test(value) && !Number.isNaN(Date.parse(value));
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

export function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

// 去掉 #片段 後比較，避免同一篇文章因錨點不同而重複出現。
export function normalizeUrl(value) {
  const url = new URL(value);
  url.hash = "";
  return url.href;
}

export function validateTopics(data, file = "topics.json") {
  const errors = [];
  const err = (path, msg) => errors.push(`${file}: ${path}: ${msg}`);

  if (!data || !Array.isArray(data.topics)) {
    err("topics", "必須是陣列");
    return errors;
  }
  const seen = new Set();
  data.topics.forEach((topic, i) => {
    if (!topic || typeof topic !== "object") {
      err(`topics[${i}]`, "必須是 { name, tier } 物件");
      return;
    }
    if (!isNonEmptyString(topic.name)) {
      err(`topics[${i}].name`, "必須是非空字串");
    } else if (seen.has(topic.name.trim())) {
      err(`topics[${i}].name`, `領域「${topic.name}」重複`);
    } else {
      seen.add(topic.name.trim());
    }
    if (!TIERS.includes(topic.tier)) {
      err(`topics[${i}].tier`, `必須是 ${TIERS.join(" 或 ")}，目前是 ${JSON.stringify(topic.tier)}`);
    }
  });
  if (!isValidDateTime(data.updated_at)) {
    err("updated_at", "必須是含時區的 ISO 時間，例如 2026-11-28T08:30:00+08:00");
  }
  return errors;
}

const FAVORITE_KINDS = ["item", "brief"];

export function validateFavorites(data, file = "favorites.json") {
  const errors = [];
  const err = (path, msg) => errors.push(`${file}: ${path}: ${msg}`);
  if (!data || !Array.isArray(data.favorites)) {
    err("favorites", "必須是陣列");
    return errors;
  }
  const seen = new Set();
  data.favorites.forEach((fav, i) => {
    const p = `favorites[${i}]`;
    if (!fav || typeof fav !== "object") return err(p, "必須是物件");
    if (!isHttpsUrl(fav.url)) err(`${p}.url`, "必須是 https 網址");
    else if (seen.has(normalizeUrl(fav.url))) err(`${p}.url`, `網址重複：${fav.url}`);
    else seen.add(normalizeUrl(fav.url));
    for (const key of ["title", "source", "topic"]) if (!isNonEmptyString(fav[key])) err(`${p}.${key}`, "必須是非空字串");
    if (fav.one_liner !== null && !isNonEmptyString(fav.one_liner)) err(`${p}.one_liner`, "必須是非空字串或 null");
    if (!isValidDate(fav.published)) err(`${p}.published`, "必須是 YYYY-MM-DD");
    if (!FAVORITE_KINDS.includes(fav.kind)) err(`${p}.kind`, "必須是 item 或 brief");
    if (!isValidDateTime(fav.saved_at)) err(`${p}.saved_at`, "必須是含時區的 ISO 時間");
  });
  if (!isValidDateTime(data.updated_at)) err("updated_at", "必須是含時區的 ISO 時間");
  return errors;
}

export function validateLimits(data, file = "limits.json") {
  const errors = [];
  for (const tier of TIERS) {
    for (const [key, min] of [["items", 1], ["briefs", 0]]) {
      const value = data?.[tier]?.[key];
      if (!Number.isInteger(value) || value < min || value > MAX_PER_TOPIC) {
        errors.push(`${file}: ${tier}.${key}: 必須是 ${min}～${MAX_PER_TOPIC} 的整數，目前是 ${JSON.stringify(value)}`);
      }
    }
  }
  return errors;
}

function validateArticle(article, path, kind, digestDate, err) {
  if (!article || typeof article !== "object") {
    err(path, "必須是物件");
    return;
  }
  const fields = kind === "item" ? ["title", "one_liner", "source"] : ["title", "source"];
  for (const field of fields) {
    if (!isNonEmptyString(article[field])) err(`${path}.${field}`, "必須是非空字串");
  }
  if (!isHttpsUrl(article.url)) {
    err(`${path}.url`, `必須是 https:// 開頭的網址，目前是 ${JSON.stringify(article.url)}`);
  }
  if (!isValidDate(article.published)) {
    err(`${path}.published`, `必須是 YYYY-MM-DD 的有效日期，目前是 ${JSON.stringify(article.published)}`);
  } else if (isValidDate(digestDate) && article.published > digestDate) {
    err(`${path}.published`, `${article.published} 晚於日報日期 ${digestDate}`);
  }
  if (!REGIONS.includes(article.region)) {
    err(`${path}.region`, `必須是 ${REGIONS.join(" 或 ")}，目前是 ${JSON.stringify(article.region)}`);
  }
}

function validateTopicSection(topic, i, digestDate, limits, err) {
  const path = `topics[${i}]`;
  if (!topic || typeof topic !== "object") {
    err(path, "必須是物件");
    return;
  }
  if (!isNonEmptyString(topic.name)) err(`${path}.name`, "必須是非空字串");
  if (!isNonEmptyString(topic.summary)) err(`${path}.summary`, "必須是非空字串");
  if (topic.note !== null && !isNonEmptyString(topic.note)) {
    err(`${path}.note`, "必須是 null 或非空字串");
  }

  const tierOk = TIERS.includes(topic.tier);
  if (!tierOk) err(`${path}.tier`, `必須是 ${TIERS.join(" 或 ")}，目前是 ${JSON.stringify(topic.tier)}`);
  const limit = limits && tierOk ? limits[topic.tier] : null; // null：舊日報，不檢查則數
  const tierName = topic.tier === "light" ? "輕領域" : "重領域";

  if (!Array.isArray(topic.items)) {
    err(`${path}.items`, "必須是陣列");
  } else {
    const n = topic.items.length;
    if (n < 1) err(`${path}.items`, "至少要有 1 則精讀");
    if (limit && n > limit.items) err(`${path}.items`, `${tierName}精讀最多 ${limit.items} 則，目前 ${n} 則`);
    const minWithoutNote = limit ? Math.min(MIN_ITEMS_WITHOUT_NOTE, limit.items) : 0;
    if (n < minWithoutNote && !isNonEmptyString(topic.note)) {
      err(`${path}.note`, `精讀少於 ${minWithoutNote} 則時必須註明原因`);
    }
    topic.items.forEach((item, j) => validateArticle(item, `${path}.items[${j}]`, "item", digestDate, err));
  }

  if (!Array.isArray(topic.briefs)) {
    err(`${path}.briefs`, "必須是陣列（沒有快訊時用 []）");
  } else {
    if (limit && topic.briefs.length > limit.briefs) {
      err(`${path}.briefs`, `${tierName}快訊最多 ${limit.briefs} 則，目前 ${topic.briefs.length} 則`);
    }
    topic.briefs.forEach((b, j) => validateArticle(b, `${path}.briefs[${j}]`, "brief", digestDate, err));
  }
}

// 列出日報裡所有新聞的 [路徑, 正規化網址]，網址無效的略過（已另外報錯）。
export function digestUrls(data) {
  const urls = [];
  if (!data || !Array.isArray(data.topics)) return urls;
  data.topics.forEach((topic, i) => {
    for (const kind of ["items", "briefs"]) {
      if (!Array.isArray(topic?.[kind])) continue;
      topic[kind].forEach((article, j) => {
        if (isHttpsUrl(article?.url)) urls.push([`topics[${i}].${kind}[${j}]`, normalizeUrl(article.url)]);
      });
    }
  });
  return urls;
}

// limits 是 limits.json 的內容；傳 null 代表舊日報，只檢查格式、不檢查則數。
export function validateDigest(data, file, limits) {
  const errors = [];
  const err = (path, msg) => errors.push(`${file}: ${path}: ${msg}`);

  if (!data || typeof data !== "object") {
    err("(root)", "必須是物件");
    return errors;
  }
  const expectedDate = file.replace(/^.*[\\/]/, "").replace(/\.json$/, "");
  if (!isValidDate(data.date)) {
    err("date", `必須是 YYYY-MM-DD 的有效日期，目前是 ${JSON.stringify(data.date)}`);
  } else if (data.date !== expectedDate) {
    err("date", `${data.date} 和檔名 ${expectedDate} 不一致`);
  }
  if (!isValidDateTime(data.generated_at)) {
    err("generated_at", "必須是含時區的 ISO 時間，例如 2026-11-22T06:04:12+08:00");
  }

  if (!Array.isArray(data.topics)) {
    err("topics", "必須是陣列");
  } else {
    const names = new Set();
    data.topics.forEach((topic, i) => {
      validateTopicSection(topic, i, data.date, limits, err);
      if (isNonEmptyString(topic?.name)) {
        if (names.has(topic.name)) err(`topics[${i}].name`, `領域「${topic.name}」重複`);
        names.add(topic.name);
      }
    });

    const firstSeen = new Map();
    for (const [path, url] of digestUrls(data)) {
      if (firstSeen.has(url)) {
        err(`${path}.url`, `網址和 ${firstSeen.get(url)} 重複：${url}`);
      } else {
        firstSeen.set(url, path);
      }
    }
  }

  if (!Array.isArray(data.suggestions)) {
    err("suggestions", "必須是陣列");
  } else {
    const n = data.suggestions.length;
    if (n < SUGGESTIONS.min || n > SUGGESTIONS.max) {
      err("suggestions", `延伸推薦要 ${SUGGESTIONS.min}～${SUGGESTIONS.max} 個，目前 ${n} 個`);
    }
    const topicNames = new Set(Array.isArray(data.topics) ? data.topics.map((t) => t?.name) : []);
    data.suggestions.forEach((s, i) => {
      if (!isNonEmptyString(s?.name)) {
        err(`suggestions[${i}].name`, "必須是非空字串");
      } else if (topicNames.has(s.name)) {
        err(`suggestions[${i}].name`, `「${s.name}」已經是訂閱的領域`);
      }
      if (!isNonEmptyString(s?.reason)) err(`suggestions[${i}].reason`, "必須是非空字串");
    });
  }
  return errors;
}

export function validateIndex(data, fileDates, file = "index.json") {
  const errors = [];
  const err = (path, msg) => errors.push(`${file}: ${path}: ${msg}`);

  if (!data || !Array.isArray(data.dates)) {
    err("dates", "必須是陣列");
    return errors;
  }
  data.dates.forEach((date, i) => {
    if (!isValidDate(date)) err(`dates[${i}]`, `必須是 YYYY-MM-DD 的有效日期，目前是 ${JSON.stringify(date)}`);
  });
  const sorted = [...data.dates].sort().reverse();
  if (new Set(data.dates).size !== data.dates.length) {
    err("dates", "有重複的日期");
  } else if (sorted.join() !== data.dates.join()) {
    err("dates", "排序必須是新的在前");
  }
  const files = new Set(fileDates);
  const listed = new Set(data.dates);
  for (const date of listed) {
    if (!files.has(date)) err("dates", `列了 ${date}，但沒有 digests/${date}.json`);
  }
  for (const date of files) {
    if (!listed.has(date)) err("dates", `有 digests/${date}.json，但沒有列在 index.json`);
  }
  return errors;
}

function readJson(path, label, errors) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    errors.push(`${label}: 無法讀取或不是有效的 JSON（${e.message}）`);
    return undefined;
  }
}

export function validateDataDir(dataDir) {
  const errors = [];

  const topics = readJson(join(dataDir, "topics.json"), "topics.json", errors);
  if (topics !== undefined) errors.push(...validateTopics(topics));

  let limits = readJson(join(dataDir, "limits.json"), "limits.json", errors);
  if (limits !== undefined) {
    const limitErrors = validateLimits(limits);
    errors.push(...limitErrors);
    if (limitErrors.length) limits = undefined;
  }

  const digestDir = join(dataDir, "digests");
  const files = existsSync(digestDir) ? readdirSync(digestDir).filter((f) => f.endsWith(".json")).sort() : [];
  const newest = files.filter((f) => isValidDate(f.replace(/\.json$/, ""))).at(-1);
  const fileDates = [];
  const seenAcrossDays = new Map();

  for (const name of files) {
    const label = `digests/${name}`;
    const date = name.replace(/\.json$/, "");
    if (!isValidDate(date)) {
      errors.push(`${label}: 檔名必須是 YYYY-MM-DD.json`);
      continue;
    }
    fileDates.push(date);
    const digest = readJson(join(digestDir, name), label, errors);
    if (digest === undefined) continue;
    errors.push(...validateDigest(digest, label, name === newest ? (limits ?? null) : null));

    for (const [path, url] of digestUrls(digest)) {
      const earlier = seenAcrossDays.get(url);
      if (earlier) {
        errors.push(`${label}: ${path}.url: 網址在 7 天內重複（${earlier} 已經出現過）：${url}`);
      } else {
        seenAcrossDays.set(url, `digests/${name}`);
      }
    }
  }

  // 收藏不受 7 天清除影響，也不參與跨日重複檢查
  if (existsSync(join(dataDir, "favorites.json"))) {
    const favorites = readJson(join(dataDir, "favorites.json"), "favorites.json", errors);
    if (favorites !== undefined) errors.push(...validateFavorites(favorites));
  }

  const index = readJson(join(dataDir, "index.json"), "index.json", errors);
  if (index !== undefined) errors.push(...validateIndex(index, fileDates));

  return errors;
}

function main(argv) {
  const i = argv.indexOf("--data");
  const dataDir = resolve(i >= 0 && argv[i + 1] ? argv[i + 1] : "data");
  const errors = validateDataDir(dataDir);
  if (errors.length === 0) {
    console.log(`OK：${dataDir} 全部通過驗證`);
    return 0;
  }
  console.error(`驗證失敗，共 ${errors.length} 個錯誤：`);
  for (const e of errors) console.error(`  - ${e}`);
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
