import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.webmanifest", root), "utf8"));
const html = readFileSync(new URL("index.html", root), "utf8");

// PNG 的寬高寫在 IHDR，第 16～23 個位元組
function pngSize(path) {
  const buf = readFileSync(new URL(path, root));
  assert.equal(buf.toString("ascii", 1, 4), "PNG", `${path} is not a PNG`);
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

test("every manifest icon exists and matches its declared size", () => {
  for (const icon of manifest.icons) assert.equal(pngSize(icon.src), icon.sizes, icon.src);
});

test("the manifest has the 192px and 512px icons Android needs", () => {
  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.includes("192x192") && sizes.includes("512x512"));
});

test("index.html links the manifest, the iOS icon, and keeps noindex", () => {
  assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  const apple = /<link rel="apple-touch-icon" href="([^"]+)">/.exec(html)?.[1];
  assert.equal(pngSize(apple), "180x180");
});
