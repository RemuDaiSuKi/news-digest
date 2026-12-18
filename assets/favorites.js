// 收藏夾的資料操作。data/favorites.json 用跟 topics.json 一樣的 createClient 讀寫。
import { taipeiNow } from "./topics.js";

export const FAVORITES_PATH = "data/favorites.json";

// 從日報的一則精讀或快訊做出收藏項目；快訊沒有一句話說明
export function toEntry(article, topic, kind) {
  return {
    url: article.url,
    title: article.title,
    one_liner: kind === "item" ? article.one_liner : null,
    source: article.source,
    published: article.published,
    topic,
    kind,
  };
}

export function isFavorite(data, url) {
  return data.favorites.some((f) => f.url === url);
}

// 已收藏就取消，沒收藏就加到最前面
export function toggleFavorite(data, entry) {
  if (isFavorite(data, entry.url)) return removeFavorite(data, entry.url);
  const now = taipeiNow();
  return { ...data, favorites: [{ ...entry, saved_at: now }, ...data.favorites], updated_at: now };
}

export function removeFavorite(data, url) {
  return { ...data, favorites: data.favorites.filter((f) => f.url !== url), updated_at: taipeiNow() };
}
