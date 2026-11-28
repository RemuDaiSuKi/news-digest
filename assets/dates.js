// 日期相關的純函式，網頁和 scripts/prune.mjs 共用。日期一律用台北時間的 YYYY-MM-DD 字串。

export function taipeiToday(now = new Date()) {
  // en-CA 的日期格式剛好是 YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(now);
}

// 網址帶的 ?d= 不在保留清單裡（被刪掉了或亂打的）就顯示最新一天
export function pickDate(dates, requested) {
  return dates.includes(requested) ? requested : dates[0];
}

export function staleNotice(shown, latest, today) {
  if (shown !== latest || latest >= today) return null;
  return `今天的日報還沒更新，以下是 ${latest.slice(5).replace("-", "/")} 的內容`;
}
