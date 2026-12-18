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
