import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fixtures } from "../preview/fixtures.mjs";
import { createRequire } from "node:module";
const { outputFiles } = await build({
  stdin: {
    contents:
      'export {action as upgrade,loader} from "./app/routes/app.upgrade.jsx"; export {authenticate} from "./preview/data.js"; export {action} from "./app/routes/app._index.jsx"; export {owner,rows} from "./preview/data.js";',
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
const { action, rows, owner, upgrade, loader, authenticate } = bundle.exports;
process.env.NODE_ENV = "production";
const dev = "badge-blitz-dev.myshopify.com";
const name = "Badge Blitz PRO";
const sub = {
  name,
  id: "gid://shopify/AppSubscription/42",
  status: "ACTIVE",
  test: true,
};
const post = (fields) => ({
  request: new Request("https://example.com/app/upgrade", {
    method: "POST",
    body: new URLSearchParams(fields),
  }),
});
function setup(shop, appSubscriptions) {
  const calls = [];
  authenticate.admin = async () => ({
    session: { shop },
    redirect: () => new Response(null, { status: 302 }),
    billing: {
      check: async (opts) => {
        calls.push(opts);
        if (!appSubscriptions) throw Error("offline");
        return { appSubscriptions, hasActivePayment: true };
      },
      request: async (opts) => {
        calls.push(opts);
        throw new Response(null, { status: 302 });
      },
      cancel: async (opts) => {
        calls.push(opts);
        return { status: "CANCELLED" };
      },
    },
  });
  return calls;
}
for (const shop of [dev, "merchant.myshopify.com", dev + ".example"]) {
  test(
    "Only the authenticated sandbox requests test billing on " + shop,
    async () => {
      const calls = setup(shop, []);
      await assert.rejects(
        upgrade(post({ intent: "subscribe", shop: dev, isTest: "true" })),
        { status: 302 },
      );
      assert.deepEqual(calls, [
        { plans: [name], isTest: shop === dev },
        { plan: name, isTest: shop === dev },
      ]);
    },
  );
}
for (const status of [
  "PENDING",
  "DECLINED",
  "FROZEN",
  "CANCELLED",
  "EXPIRED",
]) {
  test(status + " does not grant paid access", async () => {
    setup(dev, [{ ...sub, status }]);
    assert.equal((await loader({})).testId, null);
  });
}
test("Active subscription prevents repeat checkout", async () => {
  const calls = setup(dev, [sub]);
  await assert.rejects(upgrade(post({ intent: "subscribe" })), { status: 302 });
  assert.equal(calls.length, 1);
});
test("Only the current sandbox subscription can be cancelled", async () => {
  for (const [shop, subscriptions, id] of [
    [dev, [{ ...sub, test: false }], sub.id],
    [dev, [sub], "wrong"],
    [dev, [], sub.id],
    ["merchant.myshopify.com", [sub], sub.id],
    [dev, [sub, { ...sub, test: false }], sub.id],
  ]) {
    const calls = setup(shop, subscriptions);
    await assert.rejects(
      upgrade(post({ intent: "cancel-test", subscription: id })),
      { status: 403 },
    );
    assert.equal(calls.length, 1);
  }
  const calls = setup(dev, [sub]);
  const { testId } = await loader({});
  await assert.rejects(
    upgrade(post({ intent: "cancel-test", subscription: testId })),
    { status: 302 },
  );
  assert.deepEqual(calls.at(-1), {
    subscriptionId: sub.id,
    isTest: true,
    prorate: false,
  });
});
test("Expired cached PRO cannot create a fourth badge, duplicate or assign stacks", async () => {
  rows.push(...["a", "b", "c"].map((id) => ({ id, shopId: owner.id })));
  owner.plan = "PRO";
  setup(owner.shopDomain, []);
  for (const fields of [
    { intent: "create", label: "Fourth" },
    { intent: "duplicate", badgeId: "a" },
    { intent: "product-badges", productId: "1", selectedBadgeIds: "[]" },
  ]) {
    assert.equal((await action(post(fields))).init.status, 403);
  }
  assert.equal(rows.length, 3);
  owner.plan = "FREE";
  setup(owner.shopDomain, [{ ...sub, test: false }]);
  await action(post({ intent: "create", label: "Fourth" }));
  assert.equal(rows.length, 4);
});
test("Shopify outage fails closed without issuing a subscription or exposing details", async () => {
  const calls = setup(owner.shopDomain, null);
  assert.match((await upgrade(post({ intent: "subscribe" }))).error, /Refresh/);
  assert.equal(calls.length, 1);
  assert.equal(
    (await action(post({ intent: "create", label: "New" }))).init.status,
    503,
  );
});
test("Embedded checkout passes through only a Shopify billing confirmation", async () => {
  const good =
    "https://admin.shopify.com/store/badge-blitz-dev/charges/123/confirm_recurring_application_charge";
  for (const target of [
    good,
    null,
    "https://example.com/charges/123",
    "https://admin.shopify.com/login",
  ]) {
    setup(dev, []);
    const admin = await authenticate.admin();
    admin.billing.request = async () => {
      throw new Response(null, {
        status: 401,
        headers: target
          ? { "X-Shopify-API-Request-Failure-Reauthorize-Url": target }
          : {},
      });
    };
    authenticate.admin = async () => admin;
    const promise = upgrade(post({ intent: "subscribe" }));
    if (target === good)
      assert.deepEqual(await promise, { confirmationUrl: good });
    else await assert.rejects(promise, { status: 401 });
  }
});
test("Downgrade checks the signed-in shop's current paid subscription", async () => {
  const paid = { ...sub, test: false };
  const shop = "merchant.myshopify.com";
  for (const [domain, list, id] of [
    [dev, [sub], sub.id], [shop, [sub], sub.id], [shop, [paid], "wrong"],
    [shop, [], sub.id], [shop, [paid, paid], sub.id],
    [shop, [{...paid, status:"CANCELLED"}], sub.id],
  ]) {
    const calls = setup(domain, list);
    await assert.rejects(upgrade(post({intent:"downgrade", subscription:id})), {status:403});
    assert.equal(calls.length, 1);
  }
  const calls = setup(shop, [paid]);
  const {paidId} = await loader({});
  assert.equal(paidId, paid.id);
  await assert.rejects(upgrade(post({intent:"downgrade", subscription:paidId})), {status:302});
  assert.deepEqual(calls.at(-1), {subscriptionId:paid.id, isTest:false, prorate:false});
});
