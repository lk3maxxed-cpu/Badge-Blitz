import test from "node:test";
import assert from "node:assert/strict";
import { stickers, stickerSrc, packs } from "../app/lib/stickers.js";
import { validIcon, checkBadgeInput } from "../app/lib/badge-input.js";
const check = (opts) =>
  checkBadgeInput(
    new URLSearchParams({
      intent: "create",
      shape: "SQUARE",
      label: "New",
      iconDataUrl: "bb1:0-0",
      ...opts,
    }),
  );
test("Seven packs contain 92 distinct editable, self-contained images", () => {
  assert.equal(packs.length, 7);
  const urls = new Set();
  for (const i of packs.keys())
    assert.equal(
      stickers.filter((s) => s.pack === i).length,
      i === 5 ? 20 : 12,
    );
  for (const s of stickers) {
    assert.ok(validIcon(s.key));
    assert.ok(!check({ iconDataUrl: s.key, label: s.label }));
    const url = stickerSrc(s.key, s.label, s.color, s.textColor);
    assert.ok(url.length < 6000);
    assert.notEqual(url, stickerSrc(s.key, "Another", "#abcdef", "#123abc"));
    const svg = atob(url.split(",")[1]);
    assert.doesNotMatch(svg, /script|href=|foreignObject|<image/i);
    urls.add(url);
  }
  assert.equal(urls.size, 92);
});
test("Unknown artwork, invalid shape and invalid captions fail closed", () => {
  for (const key of [
    "bb1:5-0",
    "bb1:0-12",
    "bb1:0-0:extra",
    "https://example.com/",
  ]) {
    assert.ok(check({ iconDataUrl: key }));
    assert.equal(stickerSrc(key), null);
  }
  assert.ok(check({ shape: "BAR" }));
  assert.ok(check({ label: " " }));
  assert.ok(check({ label: "a".repeat(17) }));
  const src = stickerSrc("bb1:4-1", '<tag>&"', "url(example)", "invalid");
  assert.match(atob(src.split(",")[1]), /&lt;tag&gt;&amp;&quot;/);
  assert.doesNotMatch(atob(src.split(",")[1]), /example|invalid/);
});
test("Emoji captions are opt-in, escaped and sized for the installed theme", () => {
  for (let i = 0; i < 20; i++) {
    const key = "face1:" + i;
    const read = (id) => atob(stickerSrc(id, "<NEW>").split(",")[1]);
    assert.ok(!read(key).includes("NEW"));
    assert.match(read(key + ":text"), /&lt;NEW&gt;/);
    assert.ok(!check({ iconDataUrl: key + ":text" }));
    assert.match(read(key), /viewBox="0 0 240 80"/);
  }
  for (const k of ["face1:20", "face1:-1", "meme1:12", "meme1:0:text"])
    assert.ok(check({ iconDataUrl: k }));
});
test("Meme pins use uppercase, an Impact font stack and escaped text", () => {
  for (const item of stickers.filter((s) => s.kind === "meme")) {
    const svg = atob(stickerSrc(item.key, "<test> & fun").split(",")[1]);
    assert.match(svg, /Impact,/);
    assert.match(svg, /&lt;TEST&gt;/);
    assert.doesNotMatch(svg, /<TEST>/);
  }
});
