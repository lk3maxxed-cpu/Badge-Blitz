// Pass only the authenticated Shopify shop, never a URL or form value.
export const testShop = "badge-blitz-dev.myshopify.com";
export function testBilling(shop) {
  return process.env.NODE_ENV !== "production" || shop === testShop;
}

export async function readPlan(billing, shop, name) {
  const isTest = testBilling(shop);
  const { appSubscriptions } = await billing.check({ plans: [name], isTest });
  // The SDK can also return real subscriptions in test mode and matching
  // one-time purchases in hasActivePayment. Only recurring plans count.
  const active = appSubscriptions.filter(
    (s) =>
      s.name === name && s.status === "ACTIVE" && (isTest || s.test === false),
  );
  const sandbox =
    shop === testShop && active.length === 1 && active[0].test === true;
  return {
    isTest,
    plan: active.length ? "PRO" : "FREE",
    paidId: !isTest && active.length === 1 ? active[0].id : null,
    testId: sandbox ? active[0].id : null,
  };
}
