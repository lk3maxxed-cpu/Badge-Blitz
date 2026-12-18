import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fixtures } from "../preview/fixtures.mjs";
import { createRequire } from "node:module";
const { outputFiles } = await build({
  stdin: {
    contents:
      'export {action} from "./app/routes/app._index.jsx"; export {owner,rows} from "./preview/data.js";',
    resolveDir: process.cwd(),
  },
  jsx: "automatic",
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
  bundle: true,
  plugins: [fixtures],
});
const bundle = { exports: {} };
new Function("module", "exports", "require", outputFiles[0].text)(
  bundle,
  bundle.exports,
  createRequire(import.meta.url),
);
const { action, rows, owner } = bundle.exports;
const send = (params) =>
  action({
    request: new Request("https://example.com/app", {
      method: "POST",
      body: new URLSearchParams(params),
    }),
  });
test("Create, edit and remove a local badge", async () => {
  await send({ intent: "create", label: "New" });
  assert.equal(rows[0].label, "New");
  const badgeId = rows[0].id;
  await send({ intent: "update", badgeId, label: "Sale" });
  assert.equal(rows[0].label, "Sale");
  await send({ intent: "delete", badgeId });
  assert.equal(rows.length, 0);
});
test("Shop ownership is enforced on badge actions", async () => {
  const foreign = {
    id: "other",
    shopId: "another",
    active: true,
    label: "Limited",
  };
  rows.push({ ...foreign });
  for (const intent of [
    "update",
    "delete",
    "duplicate",
    "bulk-toggle",
    "toggle",
    "update-targeting",
    "update-schedule",
  ]) {
    await send({
      intent,
      badgeId: "other",
      badgeIds: '["other"]',
      label: "Change",
      active: "false",
      targetType: "ALL",
    });
    assert.deepEqual(rows, [foreign]);
  }
  owner.plan = "FREE";
  assert.equal(
    (
      await send({
        intent: "product-badges",
        productId: "a",
        selectedBadgeIds: "[]",
      })
    ).init.status,
    403,
  );
});
test("Invalid forms leave data untouched", async () => {
  const saved = structuredClone(rows);
  for (const fields of [
    { intent: "unknown", badgeId: "x" },
    {
      intent: "update-schedule",
      badgeId: "x",
      startsAt: "2027-01-03",
      endsAt: "2027-01-02",
    },
    { intent: "create", label: "New", size: "abc" },
    {
      intent: "create",
      label: "New",
      iconDataUrl: "https://example.org/image.png",
    },
    { intent: "create", label: "New", color: "not-a-color" },
    { intent: "create", label: "New", px: "101" },
    { intent: "bulk-toggle", active: "true", badgeIds: "not JSON" },
    { intent: "bulk-toggle", active: "true", badgeIds: "{}" },
  ]) {
    assert.equal((await send(fields)).init.status, 400);
  }
  assert.deepEqual(rows, saved);
});
test("Editing styling preserves scheduling and targeting", async () => {
  rows.length = 0;
  await send({
    intent: "create",
    label: "Limited",
    showCountdown: "true",
    endsAt: "2028-09-01",
    targetType: "SPECIFIC",
    targetIds: "rose",
  });
  const badgeId = rows[0].id;
  await send({ intent: "update", badgeId, label: "Summer" });
  assert.equal(rows[0].targetIds, "rose");
  assert.equal(rows[0].showCountdown, true);
  assert.equal(rows[0].label, "Summer");
});
test("Removing a product from its last stack never switches the badge to every product", async () => {
  owner.plan = "PRO";
  await send({
    intent: "product-badges",
    productId: "rose",
    selectedBadgeIds: "[]",
  });
  assert.equal(rows[0].targetType, "SPECIFIC");
  assert.equal(rows[0].targetIds, null);
});
test("Free limit includes inactive copies", async () => {
  rows.length = 0;
  owner.plan = "FREE";
  for (let i = 0; i < 3; i++) await send({ intent: "create", label: "Sample" });
  assert.equal(
    (await send({ intent: "create", label: "Fourth" })).init.status,
    403,
  );
  assert.equal(
    (await send({ intent: "duplicate", badgeId: rows[0].id })).init.status,
    403,
  );
  assert.equal(rows.length, 3);
});

test("Free editor can update each shape at capacity without creating a fourth badge", async () => {
  rows.length = 0;
  owner.plan = "FREE";
  for (let i = 0; i < 3; i++)
    await send({ intent: "create", label: "Test " + i });
  const badgeId = rows[0].id;
  for (const shape of [
    "SQUARE",
    "PILL",
    "CIRCLE",
    "BAR",
    "RIBBON",
    "CORNER_POP",
  ]) {
    const res = await send({
      intent: "update",
      badgeId,
      label: "Sale",
      shape,
      color: "#aabbcc",
      size: "12",
      borderWidth: "0",
      gradientDirection: "to right",
      ...(shape === "CORNER_POP"
        ? { position: "TOP_RIGHT" }
        : { position: "", px: "0.0", py: "98.5" }),
    });
    assert.equal(res.data.success, true);
    assert.equal(rows[0].shape, shape);
    assert.equal(rows.length, 3);
  }
  const saved = structuredClone(rows);
  assert.equal(
    (await send({ intent: "update", badgeId, label: "  " })).init.status,
    400,
  );
  assert.deepEqual(rows, saved);
});

test("Target, schedule, pause, edit and resume a badge without losing its settings", async () => {
  rows.length = 0;
  owner.plan = "PRO";
  await send({ intent: "create", label: "Demo" });
  const badge = rows[0],
    badgeId = badge.id;
  await send({
    intent: "update-targeting",
    badgeId,
    targetType: "SPECIFIC",
    targetIds: "123,456",
  });
  await send({
    intent: "update-schedule",
    badgeId,
    startsAt: "2028-01-01T02:30",
    endsAt: "2028-02-01T02:30",
    showCountdown: "true",
  });
  await send({ intent: "toggle", badgeId, active: "false" });
  await send({ intent: "update", badgeId, label: "Updated" });
  assert.equal(badge.active, false);
  assert.equal(badge.label, "Updated");
  assert.equal(badge.targetIds, "123,456");
  assert.equal(badge.startsAt.toISOString(), "2028-01-01T02:30:00.000Z");
  assert.equal(badge.showCountdown, true);
  await send({ intent: "toggle", badgeId, active: "true" });
  assert.equal(badge.active, true);
});

test("Duplicate starts paused and supports bulk activation, priority change and removal", async () => {
  rows.length = 0;
  owner.plan = "PRO";
  await send({ intent: "create", label: "Original" });
  const original = rows[0];
  await send({ intent: "duplicate", badgeId: original.id });
  const copy = rows[0];
  assert.equal(copy.active, false);
  assert.equal(copy.label, "Original (copy)");
  await send({
    intent: "bulk-toggle",
    active: "true",
    badgeIds: JSON.stringify([copy.id, original.id]),
  });
  assert.ok(rows.every((b) => b.active));
  await send({ intent: "reorder", badgeId: copy.id, direction: "down" });
  assert.ok(copy.priority < original.priority);
  await send({ intent: "delete", badgeId: copy.id });
  assert.deepEqual(rows, [original]);
});
test("Studio creates, recolors, edits and removes a sticker without saving SVG", async () => {
  const fields={shape:"SQUARE",iconDataUrl:"bb1:4-10",label:"Edition",color:"#dd55ff"};
  await send({intent:"create",...fields});
  const badgeId=rows[0].id;
  assert.equal(rows[0].iconDataUrl,fields.iconDataUrl);
  await send({intent:"update",badgeId,...fields,label:"Rare",color:"#aabbcc"});
  assert.equal(rows[0].label,"Rare");
  await send({intent:"duplicate",badgeId});
  assert.equal(rows[0].label,"Rare");
  assert.equal(rows[0].active,false);
  assert.equal(rows[0].iconDataUrl,fields.iconDataUrl);
  await send({intent:"delete",badgeId:rows[0].id});
  assert.equal(rows[0].color,"#aabbcc");
  assert.equal(rows[0].iconDataUrl,fields.iconDataUrl);
  await send({intent:"delete",badgeId});
  assert.ok(!rows.some(b=>b.id===badgeId));
});
