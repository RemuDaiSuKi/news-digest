import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  validateTopics,
  validateDigest,
  validateIndex,
  validateLimits,
  validateDataDir,
} from "../scripts/validate.mjs";

const LIMITS = { heavy: { items: 5, briefs: 5 }, light: { items: 4, briefs: 0 } };

function item(n, extra = {}) {
  return {
    title: `精讀新聞 ${n}`,
    one_liner: `一句話說明 ${n}`,
    source: "範例來源",
    url: `https://example.com/item-${n}`,
    published: "2026-11-21",
    region: "intl",
    ...extra,
  };
}

function brief(n, extra = {}) {
  return {
    title: `快訊 ${n}`,
    source: "範例來源",
    url: `https://example.com/brief-${n}`,
    published: "2026-11-21",
    region: "tw",
    ...extra,
  };
}

function heavyTopic(name = "AI") {
  return {
    name,
    tier: "heavy",
    summary: "今天的重點是……",
    note: null,
    items: [1, 2, 3, 4, 5].map((n) => item(`${name}-${n}`)),
    briefs: [1, 2].map((n) => brief(`${name}-${n}`)),
  };
}

function lightTopic(name = "NBA") {
  return {
    name,
    tier: "light",
    summary: "今天的重點是……",
    note: null,
    items: [1, 2, 3].map((n) => item(`${name}-${n}`)),
    briefs: [],
  };
}

function digest() {
  return {
    date: "2026-11-22",
    generated_at: "2026-11-22T06:04:12+08:00",
    topics: [heavyTopic("AI"), lightTopic("NBA")],
    suggestions: [
      { name: "半導體", reason: "理由一" },
      { name: "電動車", reason: "理由二" },
      { name: "太空", reason: "理由三" },
    ],
  };
}

function hasError(errors, pattern) {
  return errors.some((e) => pattern.test(e));
}

describe("validateTopics", () => {
  test("accepts a valid topic list", () => {
    const topics = {
      topics: [
        { name: "AI", tier: "heavy" },
        { name: "NBA", tier: "light" },
      ],
      updated_at: "2026-11-28T08:30:00+08:00",
    };
    assert.deepEqual(validateTopics(topics), []);
  });

  test("rejects a tier that is not heavy or light", () => {
    const topics = { topics: [{ name: "AI", tier: "medium" }], updated_at: "2026-11-28T08:30:00+08:00" };
    assert.ok(hasError(validateTopics(topics), /topics\[0\]\.tier/));
  });

  test("rejects a topic without a name", () => {
    const topics = { topics: [{ name: "  ", tier: "light" }], updated_at: "2026-11-28T08:30:00+08:00" };
    assert.ok(hasError(validateTopics(topics), /topics\[0\]\.name/));
  });

  test("rejects duplicate topic names", () => {
    const topics = {
      topics: [
        { name: "AI", tier: "heavy" },
        { name: "AI", tier: "light" },
      ],
      updated_at: "2026-11-28T08:30:00+08:00",
    };
    assert.ok(hasError(validateTopics(topics), /重複/));
  });

  test("rejects a plain string list from the old format", () => {
    const topics = { topics: ["AI"], updated_at: "2026-11-28T08:30:00+08:00" };
    assert.ok(hasError(validateTopics(topics), /topics\[0\]/));
  });
});

describe("validateDigest", () => {
  test("accepts a valid digest", () => {
    assert.deepEqual(validateDigest(digest(), "2026-11-22.json", LIMITS), []);
  });

  test("reports a missing field with its path", () => {
    const d = digest();
    delete d.topics[0].items[2].one_liner;
    const errors = validateDigest(d, "2026-11-22.json", LIMITS);
    assert.ok(hasError(errors, /2026-11-22\.json: topics\[0\]\.items\[2\]\.one_liner/));
  });

  test("rejects a heavy topic with more than 5 items", () => {
    const d = digest();
    d.topics[0].items.push(item("extra"));
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.items/));
  });

  test("rejects a heavy topic with more than 5 briefs", () => {
    const d = digest();
    d.topics[0].briefs = [1, 2, 3, 4, 5, 6].map((n) => brief(`x${n}`));
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.briefs/));
  });

  test("rejects a light topic with more than 4 items", () => {
    const d = digest();
    d.topics[1].items.push(item("x1"), item("x2"));
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[1\]\.items/));
  });

  test("rejects a light topic that has briefs", () => {
    const d = digest();
    d.topics[1].briefs = [brief("x")];
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[1\]\.briefs/));
  });

  test("rejects a topic with no items", () => {
    const d = digest();
    d.topics[1].items = [];
    d.topics[1].note = "今日相關新聞較少";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[1\]\.items/));
  });

  test("requires a note when there are fewer than 3 items", () => {
    const d = digest();
    d.topics[1].items = [item("only-1"), item("only-2")];
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[1\]\.note/));
  });

  test("accepts fewer than 3 items when a note explains it", () => {
    const d = digest();
    d.topics[1].items = [item("only-1"), item("only-2")];
    d.topics[1].note = "今日相關新聞較少";
    assert.deepEqual(validateDigest(d, "2026-11-22.json", LIMITS), []);
  });

  test("rejects a non-https item url", () => {
    const d = digest();
    d.topics[0].items[0].url = "http://example.com/a";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.items\[0\]\.url/));
  });

  test("rejects a javascript: brief url", () => {
    const d = digest();
    d.topics[0].briefs[0].url = "javascript:alert(1)";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.briefs\[0\]\.url/));
  });

  test("rejects a published date that is not YYYY-MM-DD", () => {
    const d = digest();
    d.topics[0].items[0].published = "2026/11/21";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.items\[0\]\.published/));
  });

  test("rejects an impossible calendar date", () => {
    const d = digest();
    d.topics[0].items[0].published = "2026-02-30";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.items\[0\]\.published/));
  });

  test("rejects a published date after the digest date", () => {
    const d = digest();
    d.topics[0].items[0].published = "2026-11-23";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.items\[0\]\.published/));
  });

  test("rejects a date that does not match the file name", () => {
    const d = digest();
    assert.ok(hasError(validateDigest(d, "2026-11-21.json", LIMITS), /date/));
  });

  test("rejects a region other than tw or intl", () => {
    const d = digest();
    d.topics[0].items[0].region = "us";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /topics\[0\]\.items\[0\]\.region/));
  });

  test("rejects the same url twice in one day, across items and briefs", () => {
    const d = digest();
    d.topics[1].items[0].url = d.topics[0].briefs[0].url;
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /重複/));
  });

  test("treats urls that differ only by #fragment as duplicates", () => {
    const d = digest();
    d.topics[1].items[0].url = `${d.topics[0].items[0].url}#comments`;
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /重複/));
  });

  test("rejects fewer than 3 suggestions", () => {
    const d = digest();
    d.suggestions = d.suggestions.slice(0, 2);
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /suggestions/));
  });

  test("rejects a suggestion that is already a topic", () => {
    const d = digest();
    d.suggestions[0].name = "AI";
    assert.ok(hasError(validateDigest(d, "2026-11-22.json", LIMITS), /suggestions\[0\]\.name/));
  });
});

describe("validateLimits", () => {
  test("accepts the default limits", () => {
    assert.deepEqual(validateLimits(LIMITS), []);
  });

  test("rejects a missing tier", () => {
    assert.ok(hasError(validateLimits({ heavy: { items: 5, briefs: 5 } }), /light\.items/));
  });

  test("rejects zero items, which would leave a topic empty", () => {
    const limits = { heavy: { items: 0, briefs: 5 }, light: { items: 4, briefs: 0 } };
    assert.ok(hasError(validateLimits(limits), /heavy\.items/));
  });

  test("rejects a count above 10 to catch typos like 50", () => {
    const limits = { heavy: { items: 5, briefs: 50 }, light: { items: 4, briefs: 0 } };
    assert.ok(hasError(validateLimits(limits), /heavy\.briefs/));
  });

  test("rejects a count written as a string", () => {
    const limits = { heavy: { items: "5", briefs: 5 }, light: { items: 4, briefs: 0 } };
    assert.ok(hasError(validateLimits(limits), /heavy\.items/));
  });
});

describe("validateDigest with configurable limits", () => {
  test("follows a raised limit", () => {
    const d = digest();
    d.topics[0].items.push(item("6"), item("7"));
    const limits = { heavy: { items: 7, briefs: 5 }, light: { items: 4, briefs: 0 } };
    assert.deepEqual(validateDigest(d, "2026-11-22.json", limits), []);
  });

  test("lets a light topic have briefs when its limit allows them", () => {
    const d = digest();
    d.topics[1].briefs = [brief("light-1")];
    const limits = { heavy: { items: 5, briefs: 5 }, light: { items: 4, briefs: 2 } };
    assert.deepEqual(validateDigest(d, "2026-11-22.json", limits), []);
  });

  test("skips count checks when limits is null, for older digests", () => {
    const d = digest();
    d.topics[0].items.push(item("6"));
    assert.deepEqual(validateDigest(d, "2026-11-22.json", null), []);
  });
});

describe("validateIndex", () => {
  test("accepts dates that match the files, newest first", () => {
    const index = { dates: ["2026-11-22", "2026-11-21"] };
    assert.deepEqual(validateIndex(index, ["2026-11-21", "2026-11-22"]), []);
  });

  test("rejects a date with no digest file", () => {
    const index = { dates: ["2026-11-22", "2026-11-21"] };
    assert.ok(hasError(validateIndex(index, ["2026-11-22"]), /2026-11-21/));
  });

  test("rejects a digest file missing from the index", () => {
    const index = { dates: ["2026-11-22"] };
    assert.ok(hasError(validateIndex(index, ["2026-11-22", "2026-11-21"]), /2026-11-21/));
  });

  test("rejects dates that are not newest first", () => {
    const index = { dates: ["2026-11-21", "2026-11-22"] };
    assert.ok(hasError(validateIndex(index, ["2026-11-21", "2026-11-22"]), /排序/));
  });
});

describe("validateDataDir", () => {
  function makeDataDir(digests, limits = LIMITS) {
    const root = mkdtempSync(join(tmpdir(), "validate-"));
    mkdirSync(join(root, "digests"));
    writeFileSync(
      join(root, "topics.json"),
      JSON.stringify({ topics: [{ name: "AI", tier: "heavy" }], updated_at: "2026-11-28T08:30:00+08:00" }),
    );
    writeFileSync(join(root, "limits.json"), JSON.stringify(limits));
    writeFileSync(join(root, "index.json"), JSON.stringify({ dates: Object.keys(digests).sort().reverse() }));
    for (const [date, content] of Object.entries(digests)) {
      writeFileSync(join(root, "digests", `${date}.json`), typeof content === "string" ? content : JSON.stringify(content));
    }
    return root;
  }

  test("accepts a valid data directory", () => {
    const root = makeDataDir({ "2026-11-22": digest() });
    try {
      assert.deepEqual(validateDataDir(root), []);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("reports a digest file that is not valid JSON", () => {
    const root = makeDataDir({ "2026-11-22": "{ not json" });
    try {
      assert.ok(hasError(validateDataDir(root), /2026-11-22\.json/));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  function olderDigest() {
    const older = digest();
    older.date = "2026-11-21";
    older.generated_at = "2026-11-21T06:04:12+08:00";
    older.topics.forEach((t) => {
      t.items.forEach((i) => ((i.published = "2026-11-20"), (i.url += "?old")));
      t.briefs.forEach((b) => ((b.published = "2026-11-20"), (b.url += "?old")));
    });
    return older;
  }

  test("does not fail older digests after the limits are lowered", () => {
    const newest = digest();
    newest.topics[0].items = newest.topics[0].items.slice(0, 3);
    const lowered = { heavy: { items: 3, briefs: 5 }, light: { items: 4, briefs: 0 } };
    const root = makeDataDir({ "2026-11-22": newest, "2026-11-21": olderDigest() }, lowered);
    try {
      assert.deepEqual(validateDataDir(root), []);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("checks the newest digest against the current limits", () => {
    const lowered = { heavy: { items: 3, briefs: 5 }, light: { items: 4, briefs: 0 } };
    const root = makeDataDir({ "2026-11-22": digest(), "2026-11-21": olderDigest() }, lowered);
    try {
      const errors = validateDataDir(root);
      assert.ok(hasError(errors, /digests\/2026-11-22\.json: topics\[0\]\.items/));
      assert.ok(!hasError(errors, /2026-11-21\.json/));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("reports an invalid limits.json", () => {
    const root = makeDataDir({ "2026-11-22": digest() }, { heavy: { items: 5 } });
    try {
      assert.ok(hasError(validateDataDir(root), /limits\.json/));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("rejects the same url in two different days", () => {
    const older = digest();
    older.date = "2026-11-21";
    older.generated_at = "2026-11-21T06:04:12+08:00";
    older.topics.forEach((t) => {
      t.items.forEach((i) => (i.published = "2026-11-20"));
      t.briefs.forEach((b) => (b.published = "2026-11-20"));
    });
    const root = makeDataDir({ "2026-11-22": digest(), "2026-11-21": older });
    try {
      assert.ok(hasError(validateDataDir(root), /7 天內重複/));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
