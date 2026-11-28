import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { taipeiToday, pickDate, staleNotice } from "../assets/dates.js";

const DATES = ["2026-11-22", "2026-11-21", "2026-11-20"];

describe("taipeiToday", () => {
  test("is a day ahead of UTC after 16:00 UTC", () => {
    assert.equal(taipeiToday(new Date("2026-11-21T22:30:00Z")), "2026-11-22");
  });
});

describe("pickDate", () => {
  test("uses the requested date when it is in the list", () => {
    assert.equal(pickDate(DATES, "2026-11-21"), "2026-11-21");
  });

  test("falls back to the newest date when nothing is requested", () => {
    assert.equal(pickDate(DATES, null), "2026-11-22");
  });

  test("falls back to the newest date when the requested one was pruned or is junk", () => {
    assert.equal(pickDate(DATES, "2026-11-01"), "2026-11-22");
    assert.equal(pickDate(DATES, "../index"), "2026-11-22");
  });
});

describe("staleNotice", () => {
  test("says nothing when the newest digest is today's", () => {
    assert.equal(staleNotice("2026-11-22", "2026-11-22", "2026-11-22"), null);
  });

  test("tells you today's digest is missing when showing an older newest digest", () => {
    assert.equal(staleNotice("2026-11-21", "2026-11-21", "2026-11-22"), "今天的日報還沒更新，以下是 11/21 的內容");
  });

  test("says nothing when you picked an older date yourself", () => {
    assert.equal(staleNotice("2026-11-20", "2026-11-21", "2026-11-22"), null);
  });
});
