import { createHmac } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { createRequestHandler } from "react-router";
import { readFileSync } from "node:fs";
Object.assign(process.env, {
  NODE_ENV: "production",
  SHOPIFY_API_KEY: "local",
  SHOPIFY_API_SECRET: "test-only",
  SHOPIFY_APP_URL: "https://example.com",
  SENTRY_DSN: "",
  DATABASE_URL: "postgresql://localhost:1/test?connect_timeout=1",
});
const deleted = [];
globalThis.prismaGlobal = {
  session: {
    count: async () => 0,
    findUnique: async () => null,
    deleteMany: async (args) => deleted.push(args.where.shop),
  },
  shop: { findUnique: async () => null },
};
const build = await import("../build/server/index.js");
const handler = createRequestHandler(build, "production");
const config = readFileSync("shopify.app.toml", "utf8");
test("public privacy policy", async () => {
  const res = await handler(new Request("https://example.com/privacy"));
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Privacy Policy/);
});
for (const topic of [
  "customers/data_request",
  "customers/redact",
  "shop/redact",
]) {
  const path = "/webhooks/" + topic;
  const payload = "{}";
  const send = (signature) =>
    handler(
      new Request("https://example.com" + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Topic": topic,
          "X-Shopify-Shop-Domain": "local-test.myshopify.com",
          "X-Shopify-Hmac-Sha256": signature,
          "X-Shopify-API-Version": "2026-04",
          "X-Shopify-Webhook-Id": "local",
        },
        body: payload,
      }),
    );
  test(topic + " subscribed and rejects invalid signature", async () => {
    assert.ok(
      config.includes(
        'compliance_topics = [ "' + topic + '" ]\n  uri = "' + path + '"',
      ),
    );
    assert.equal((await send("invalid")).status, 401);
  });

  test(topic + " accepts signed requests", async () => {
    const signature = createHmac("sha256", "test-only")
      .update(payload)
      .digest("base64");
    assert.equal((await send(signature)).status, 200);
    if (topic === "shop/redact")
      assert.deepEqual(deleted, ["local-test.myshopify.com"]);
  });
}

test("Storefront rejects unsigned requests", async () => {
  const result = await handler(
    new Request("https://example.com/api/badges?shop=local-test.myshopify.com"),
  );
  assert.equal(result.status, 400);
});
test("Signed storefront request cannot display empty or expired targets", async () => {
  const shop = "local-test.myshopify.com";
  const timestamp = String(Math.floor(Date.now() / 1000));
  const path_prefix = "/apps/badge-blitz";
  const signature = createHmac("sha256", "test-only")
    .update(
      "path_prefix=" + path_prefix + "shop=" + shop + "timestamp=" + timestamp,
    )
    .digest("hex");
  const params = new URLSearchParams({
    shop,
    timestamp,
    path_prefix,
    signature,
  });
  globalThis.prismaGlobal.session.findUnique = async () => ({
    id: "offline_" + shop,
    shop,
    state: "ok",
    isOnline: false,
    accessToken: "local",
  });
  globalThis.prismaGlobal.shop.findUnique = async ({ where }) => {
    assert.equal(where.shopDomain, shop);
    return {
      badges: [
        {
          id: "a",
          targetType: "ALL",
          type: "LOW_STOCK",
          syncedTargetIds: null,
        },
        { id: "b", targetType: "COLLECTION", syncedTargetIds: "" },
        { id: "c", targetType: "ALL", endsAt: new Date(0) },
        { id: "d", targetType: "ALL", startsAt: new Date(Date.now() + 60000) },
        { id: "e", targetType: "SPECIFIC", targetIds: null },
        {
          id: "f",
          targetType: "ALL",
          type: "LOW_STOCK",
          syncedTargetIds: "1,rose",
          iconDataUrl: "https://example.org/img",
        },
      ],
    };
  };
  try {
    const result = await handler(
      new Request("https://example.com/api/badges?" + params),
    );
    assert.equal(result.status, 200);
    const list = await result.json();
    assert.deepEqual(
      list.map((b) => b.id),
      ["f"],
    );
    assert.equal(list[0].targetType, "SPECIFIC");
    assert.equal(list[0].iconDataUrl, null);
    globalThis.prismaGlobal.shop.findUnique = async () => ({
      plan: "FREE", badges: [{id:"studio", targetType:"ALL",iconDataUrl:"bb1:1-0",label:"<sale>"}]
    });
    const studio = await handler(new Request("https://example.com/api/badges?" + params));
    const [item] = await studio.json();
    assert.equal(item.sticker, true);
    assert.match(item.iconDataUrl, /^data:image\/svg\+xml;base64,/);
    assert.match(Buffer.from(item.iconDataUrl.split(",")[1],"base64").toString(), /&lt;SALE&gt;/);
    const badges = ["a","b","c","d"].map(id => ({id,targetType:"ALL"}));
    for (const plan of ["PRO","FREE","PRO"]) {
      globalThis.prismaGlobal.shop.findUnique = async () => ({ plan, badges });
      const response = await handler(new Request("https://example.com/api/badges?" + params));
      assert.deepEqual((await response.json()).map(b => b.id),
        plan === "FREE" ? ["a","b","c"] : ["a","b","c","d"]);
    }
  } finally {
    globalThis.prismaGlobal.session.findUnique = async () => null;
    globalThis.prismaGlobal.shop.findUnique = async () => null;
  }
});

test("Subscription updates ignore unrelated or test plans and never recreate removed shops", async () => {
  const calls = [];
  globalThis.prismaGlobal.shop.updateMany = async (args) => calls.push(args);
  for (const [name, isTest, status] of [
    ["Other", false, "ACTIVE"],
    ["Badge Blitz PRO", true, "ACTIVE"],
    ["Badge Blitz PRO", false, "PENDING"],
    ["Badge Blitz PRO", false, "DECLINED"],
    ["Badge Blitz PRO", false, "FROZEN"],
    ["Badge Blitz PRO", false, "EXPIRED"],
    ["Badge Blitz PRO", false, "ACTIVE"],
    ["Badge Blitz PRO", false, "CANCELLED"],
  ]) {
    const body = JSON.stringify({
      app_subscription: { name, test: isTest, status },
    });
    const res = await handler(
      new Request("https://example.com/webhooks/app_subscriptions/update", {
        method: "POST",
        body,
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Topic": "app_subscriptions/update",
          "X-Shopify-Shop-Domain": "local-test.myshopify.com",
          "X-Shopify-API-Version": "2026-04",
          "X-Shopify-Webhook-Id": "local",
          "X-Shopify-Hmac-Sha256": createHmac("sha256", "test-only")
            .update(body)
            .digest("base64"),
        },
      }),
    );
    assert.equal(res.status, 200);
  }
  assert.deepEqual(
    calls.map((c) => c.data.plan),
    ["FREE", "FREE", "PRO", "FREE"],
  );
  assert.ok(
    calls.every((c) => c.where.shopDomain === "local-test.myshopify.com"),
  );
});

test("The embedded editor can post through the reverse proxy without trusting unrelated hosts", async () => {
  // Exercise the real production router before Shopify authentication or database IO.
  const routes = { ...build.routes };
  const id = "routes/app._index";
  let calls = 0;
  routes[id] = {
    ...routes[id],
    module: {
      ...routes[id].module,
      action: async ({ request }) => {
        calls++;
        assert.equal((await request.formData()).get("intent"), "update");
        return { success: true };
      },
    },
  };
  const serve = createRequestHandler(
    {
      ...build,
      routes,
      entry: {
        ...build.entry,
        module: { ...build.entry.module, handleError() {} },
      },
    },
    "production",
  );
  const submit = (origin) =>
    serve(
      new Request("http://internal.test:3000/app.data?index", {
        method: "POST",
        headers: { origin, host: "internal.test:3000" },
        body: new URLSearchParams({ intent: "update", badgeId: "fixture" }),
      }),
    );
  const origin = "https://badge-blitz-production.up.railway.app";
  assert.equal((await submit(origin + ".example.org")).status, 400);
  assert.equal(calls, 0);
  assert.equal((await submit(origin)).status, 200);
  assert.equal(calls, 1);
});
