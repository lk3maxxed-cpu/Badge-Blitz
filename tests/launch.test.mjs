import test from "node:test";
import assert from "node:assert/strict";

test("PRO sends a three-day trial and a recurring USD charge to Shopify", async (t) => {
  let vars;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const body = options?.body ?? (await url.text());
    vars = JSON.parse(body).variables;
    return Response.json({
      data: {
        appSubscriptionCreate: {
          confirmationUrl: "https://example.com/confirm",
          userErrors: [],
        },
      },
    });
  });
  await import("@shopify/shopify-api/adapters/node");
  const { shopifyApi, ApiVersion, Session } =
    await import("@shopify/shopify-api");
  const { billing, PLAN_PRO } = await import("../app/lib/billing.server.js");
  const api = shopifyApi({
    apiKey: "local",
    apiSecretKey: "dummy",
    scopes: ["read_products"],
    hostName: "example.com",
    apiVersion: ApiVersion.April26,
    isEmbeddedApp: true,
    billing,
  });
  const session = new Session({
    id: "local",
    shop: "test.myshopify.com",
    state: "test",
    isOnline: false,
    accessToken: "dummy",
  });
  const result = await api.billing.request({
    session,
    plan: PLAN_PRO,
    isTest: true,
  });
  assert.equal(result, "https://example.com/confirm");
  assert.equal(vars.test, true);
  assert.equal(vars.trialDays, 3);
  assert.equal(vars.lineItems.length, 1);
  assert.deepEqual(vars.lineItems[0].plan.appRecurringPricingDetails, {
    interval: "EVERY_30_DAYS",
    price: { amount: 4.99, currencyCode: "USD" },
  });
});
