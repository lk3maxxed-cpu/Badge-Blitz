import { testBilling } from "../lib/subscription.server.js";
// webhooks.app_subscriptions.update.jsx
// Fires when a Shopify billing subscription is created, activated, cancelled, or expired.
// Keeps the shop's plan field in sync with the actual subscription status.
import { authenticate } from "../shopify.server";
import { PLAN_PRO } from "../lib/billing.server.js";
import db from "../db.server";

export const action = async ({ request }) => {
  const { shop, payload } = await authenticate.webhook(request);

  const subscription = payload?.app_subscription;
  if (
    subscription?.name !== PLAN_PRO ||
    (subscription.test && !testBilling(shop))
  ) {
    return new Response();
  }
  const status = subscription.status;
  if (!["ACTIVE", "CANCELLED", "FROZEN", "EXPIRED"].includes(status))
    return new Response();
  // A delayed event must never resurrect an uninstalled store.
  await db.shop.updateMany({
    where: { shopDomain: shop },
    data: { plan: status === "ACTIVE" ? "PRO" : "FREE" },
  });
  return new Response();
};
