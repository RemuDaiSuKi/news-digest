import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { toEntry, toggleFavorite, removeFavorite, isFavorite } from "../assets/favorites.js";
import { validateFavorites } from "../scripts/validate.mjs";

const item = { title: "精讀", one_liner: "說明", source: "Reuters", url: "https://example.com/1", published: "2026-12-18", region: "intl" };
const brief = { title: "快訊", source: "中央社", url: "https://example.com/2", published: "2026-12-17", region: "tw" };
const empty = { favorites: [], updated_at: "2026-12-18T05:00:00+08:00" };

describe("favorites", () => {
  test("toEntry keeps the one-liner for items and drops it for briefs", () => {
    assert.equal(toEntry(item, "AI", "item").one_liner, "說明");
    assert.equal(toEntry(brief, "AI", "brief").one_liner, null);
  });

  test("toggleFavorite adds newest first with saved_at, and passes validation", () => {
    const one = toggleFavorite(empty, toEntry(item, "AI", "item"));
    const two = toggleFavorite(one, toEntry(brief, "國際", "brief"));
    assert.deepEqual(two.favorites.map((f) => f.url), ["https://example.com/2", "https://example.com/1"]);
    assert.match(two.favorites[0].saved_at, /\+08:00$/);
    assert.deepEqual(validateFavorites(two), []);
  });

  test("toggleFavorite on a saved url removes it", () => {
    const one = toggleFavorite(empty, toEntry(item, "AI", "item"));
    const back = toggleFavorite(one, toEntry(item, "AI", "item"));
    assert.equal(isFavorite(back, item.url), false);
  });

  test("removeFavorite drops only that url", () => {
    const two = toggleFavorite(toggleFavorite(empty, toEntry(item, "AI", "item")), toEntry(brief, "AI", "brief"));
    assert.deepEqual(removeFavorite(two, item.url).favorites.map((f) => f.url), [brief.url]);
  });

  test("validateFavorites rejects a non-https url and duplicates", () => {
    const bad = { favorites: [{ ...toEntry(item, "AI", "item"), url: "javascript:alert(1)", saved_at: "2026-12-18T05:00:00+08:00" }], updated_at: "2026-12-18T05:00:00+08:00" };
    assert.match(validateFavorites(bad).join("\n"), /https/);
    const one = toggleFavorite(empty, toEntry(item, "AI", "item"));
    const dup = { ...one, favorites: [...one.favorites, ...one.favorites] };
    assert.match(validateFavorites(dup).join("\n"), /重複/);
  });
});
