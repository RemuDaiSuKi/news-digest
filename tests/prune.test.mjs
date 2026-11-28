import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prune, taipeiToday } from "../scripts/prune.mjs";

function makeDataDir(files) {
  const root = mkdtempSync(join(tmpdir(), "prune-"));
  mkdirSync(join(root, "digests"));
  for (const name of files) writeFileSync(join(root, "digests", name), "{}");
  writeFileSync(join(root, "index.json"), JSON.stringify({ dates: [] }));
  return root;
}

function dates(from, count) {
  const [y, m, d] = from.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
}

function remaining(root) {
  return readdirSync(join(root, "digests")).sort();
}

function index(root) {
  return JSON.parse(readFileSync(join(root, "index.json"), "utf8")).dates;
}

describe("prune", () => {
  test("keeps 11/16 to 11/22 and deletes older digests when today is 11/22", () => {
    const root = makeDataDir(dates("2026-11-13", 10).map((d) => `${d}.json`));
    try {
      const result = prune(root, "2026-11-22", 7);
      assert.deepEqual(result.removed, ["2026-11-13", "2026-11-14", "2026-11-15"]);
      assert.deepEqual(remaining(root), dates("2026-11-16", 7).map((d) => `${d}.json`));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("rewrites index.json with the kept dates, newest first", () => {
    const root = makeDataDir(dates("2026-11-13", 10).map((d) => `${d}.json`));
    try {
      prune(root, "2026-11-22", 7);
      assert.deepEqual(index(root), dates("2026-11-16", 7).reverse());
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("handles a window that crosses the year boundary", () => {
    const root = makeDataDir(dates("2026-12-25", 10).map((d) => `${d}.json`));
    try {
      prune(root, "2027-01-03", 7);
      assert.deepEqual(index(root), dates("2026-12-28", 7).reverse());
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("deletes nothing when there are fewer than 7 days", () => {
    const root = makeDataDir(["2026-11-20.json", "2026-11-21.json", "2026-11-22.json"]);
    try {
      const result = prune(root, "2026-11-22", 7);
      assert.deepEqual(result.removed, []);
      assert.deepEqual(index(root), ["2026-11-22", "2026-11-21", "2026-11-20"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("leaves files that are not YYYY-MM-DD.json alone", () => {
    const root = makeDataDir(["2026-11-01.json", ".gitkeep", "notes.txt"]);
    try {
      prune(root, "2026-11-22", 7);
      assert.deepEqual(remaining(root), [".gitkeep", "notes.txt"]);
      assert.deepEqual(index(root), []);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("rejects an invalid --today without deleting anything", () => {
    const root = makeDataDir(["2026-11-01.json"]);
    try {
      assert.throws(() => prune(root, "2026/11/22", 7), /today/);
      assert.deepEqual(remaining(root), ["2026-11-01.json"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test("rejects a keep value that is not a positive integer", () => {
    const root = makeDataDir(["2026-11-01.json"]);
    try {
      assert.throws(() => prune(root, "2026-11-22", 0), /keep/);
      assert.deepEqual(remaining(root), ["2026-11-01.json"]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("taipeiToday", () => {
  test("uses the Taipei date, which is a day ahead of UTC after 16:00 UTC", () => {
    assert.equal(taipeiToday(new Date("2026-11-21T22:30:00Z")), "2026-11-22");
  });

  test("uses the same date as UTC in the Taipei morning", () => {
    assert.equal(taipeiToday(new Date("2026-11-22T01:00:00Z")), "2026-11-22");
  });
});
