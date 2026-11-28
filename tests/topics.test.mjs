import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createClient, setTier, removeTopic, addTopic, encodeContent, decodeContent } from "../assets/topics.js";

const TOKEN = "github_pat_TESTTOKEN";
const API = "https://api.github.com/repos/RemuDaiSuKi/news-digest/contents/data/topics.json";

function topicsFile(topics) {
  return { topics, updated_at: "2026-11-28T08:30:00+08:00" };
}

// 假的 GitHub：記錄每個請求，GET 回傳目前檔案，PUT 依 sha 判斷衝突
function fakeGitHub(initial, { putStatuses = [] } = {}) {
  const state = { data: initial, sha: "sha-1", calls: [] };
  state.fetchImpl = async (url, init = {}) => {
    const method = init.method ?? "GET";
    state.calls.push({ url, method, headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined });
    if (method === "GET") {
      return new Response(JSON.stringify({ sha: state.sha, content: encodeContent(JSON.stringify(state.data, null, 2)) }), { status: 200 });
    }
    const forced = putStatuses.shift();
    if (forced) return new Response(JSON.stringify({ message: "conflict" }), { status: forced });
    const body = JSON.parse(init.body);
    if (body.sha !== state.sha) return new Response(JSON.stringify({ message: "sha mismatch" }), { status: 409 });
    state.data = JSON.parse(decodeContent(body.content));
    state.sha = `sha-${state.calls.length}`;
    return new Response(JSON.stringify({ content: { sha: state.sha } }), { status: 200 });
  };
  return state;
}

describe("encodeContent / decodeContent", () => {
  test("round-trips Chinese text through base64", () => {
    assert.equal(decodeContent(encodeContent('{"name":"國際"}')), '{"name":"國際"}');
  });

  test("ignores the line breaks GitHub puts in base64", () => {
    const b64 = encodeContent("遊戲".repeat(40));
    assert.equal(decodeContent(b64.replace(/(.{60})/g, "$1\n")), "遊戲".repeat(40));
  });
});

describe("mutators", () => {
  const data = topicsFile([
    { name: "AI", tier: "heavy" },
    { name: "NBA", tier: "light" },
  ]);

  test("setTier changes one topic and stamps updated_at in Taipei time", () => {
    const next = setTier(data, "NBA", "heavy");
    assert.deepEqual(next.topics, [
      { name: "AI", tier: "heavy" },
      { name: "NBA", tier: "heavy" },
    ]);
    assert.match(next.updated_at, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$/);
    assert.equal(data.topics[1].tier, "light", "does not mutate the input");
  });

  test("setTier rejects an unknown tier or topic", () => {
    assert.throws(() => setTier(data, "NBA", "medium"), /tier/);
    assert.throws(() => setTier(data, "F1", "heavy"), /F1/);
  });

  test("removeTopic drops the topic", () => {
    assert.deepEqual(removeTopic(data, "AI").topics, [{ name: "NBA", tier: "light" }]);
  });

  test("removeTopic rejects a topic that is already gone", () => {
    assert.throws(() => removeTopic(data, "F1"), /F1/);
  });

  test("addTopic trims the name and adds it as a light topic at the end", () => {
    const next = addTopic(data, "  半導體 ");
    assert.deepEqual(next.topics.at(-1), { name: "半導體", tier: "light" });
    assert.equal(next.topics.length, 3);
    assert.equal(data.topics.length, 2, "does not mutate the input");
  });

  test("addTopic rejects an empty name", () => {
    assert.throws(() => addTopic(data, "   "), /名稱/);
  });

  test("addTopic rejects a name that already exists, ignoring case and spaces", () => {
    assert.throws(() => addTopic(data, " ai "), /已經有/);
  });

  test("addTopic rejects a name longer than 20 characters", () => {
    assert.throws(() => addTopic(data, "字".repeat(21)), /20/);
  });
});

describe("createClient", () => {
  test("reads topics.json with the token in the Authorization header", async () => {
    const gh = fakeGitHub(topicsFile([{ name: "國際", tier: "heavy" }]));
    const { data, sha } = await createClient({ token: TOKEN, fetchImpl: gh.fetchImpl }).read();
    assert.deepEqual(data.topics, [{ name: "國際", tier: "heavy" }]);
    assert.equal(sha, "sha-1");
    assert.equal(gh.calls[0].url, API);
    assert.equal(gh.calls[0].headers.Authorization, `Bearer ${TOKEN}`);
    assert.ok(!gh.calls[0].url.includes(TOKEN), "token must not be in the URL");
  });

  test("writes the change with the current sha and a clear commit message", async () => {
    const gh = fakeGitHub(topicsFile([{ name: "NBA", tier: "light" }]));
    const client = createClient({ token: TOKEN, fetchImpl: gh.fetchImpl });
    await client.update((d) => setTier(d, "NBA", "heavy"), "topics: 「NBA」改為重領域");
    const put = gh.calls.find((c) => c.method === "PUT");
    assert.equal(put.body.sha, "sha-1");
    assert.equal(put.body.message, "topics: 「NBA」改為重領域");
    assert.equal(gh.data.topics[0].tier, "heavy");
  });

  test("re-reads and retries once on a 409 conflict, keeping the other edit", async () => {
    const gh = fakeGitHub(topicsFile([{ name: "AI", tier: "heavy" }, { name: "NBA", tier: "light" }]));
    const original = gh.fetchImpl;
    let first = true;
    gh.fetchImpl = async (url, init) => {
      // 第一次寫入前，模擬手機上有人先加了一個領域
      if (init?.method === "PUT" && first) {
        first = false;
        gh.data = topicsFile([...gh.data.topics, { name: "F1", tier: "light" }]);
        gh.sha = "sha-other";
      }
      return original(url, init);
    };
    const retrying = createClient({ token: TOKEN, fetchImpl: gh.fetchImpl });
    const result = await retrying.update((d) => removeTopic(d, "AI"), "topics: 刪除「AI」");
    assert.deepEqual(result.topics.map((t) => t.name), ["NBA", "F1"]);
    assert.equal(gh.calls.filter((c) => c.method === "PUT").length, 2);
  });

  test("gives up after a second conflict", async () => {
    const gh = fakeGitHub(topicsFile([{ name: "AI", tier: "heavy" }]), { putStatuses: [409, 409] });
    const client = createClient({ token: TOKEN, fetchImpl: gh.fetchImpl });
    await assert.rejects(client.update((d) => setTier(d, "AI", "light"), "x"), /衝突/);
  });

  test("explains an invalid or expired token without echoing it", async () => {
    const fetchImpl = async () => new Response(JSON.stringify({ message: "Bad credentials" }), { status: 401 });
    const err = await createClient({ token: TOKEN, fetchImpl }).read().catch((e) => e);
    assert.match(err.message, /權杖無效或已過期/);
    assert.ok(!err.message.includes(TOKEN));
  });

  test("explains a token without access to the repo", async () => {
    const fetchImpl = async () => new Response("{}", { status: 404 });
    await assert.rejects(createClient({ token: TOKEN, fetchImpl }).read(), /沒有這個 repo 的權限/);
  });
});
