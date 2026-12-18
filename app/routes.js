import { index, route } from "@react-router/dev/routes";

// Declare public endpoints explicitly. A helper file added under routes/
// must never become a public URL simply because of its filename.
export default [
  route("webhooks/app_subscriptions/update", "routes/webhooks.app_subscriptions.update.jsx"),
  route("webhooks/inventory_levels/update", "routes/webhooks.inventory_levels.update.jsx"),
  route("webhooks/customers/data_request", "routes/webhooks.customers.data_request.jsx"),
  route("webhooks/app/scopes_update", "routes/webhooks.app.scopes_update.jsx"),
  route("webhooks/customers/redact", "routes/webhooks.customers.redact.jsx"),
  route("webhooks/app/uninstalled", "routes/webhooks.app.uninstalled.jsx"),
  route("webhooks/shop/redact", "routes/webhooks.shop.redact.jsx"),
  route("api/product-image", "routes/api.product-image.jsx"),
  route("api/badges", "routes/api.badges.jsx"),
  route("auth/login", "routes/auth.login/route.jsx"),
  route("privacy", "routes/privacy.jsx"),
  index("routes/_index/route.jsx"),
  route("auth/*", "routes/auth.$.jsx"),
  route("health", "routes/health.jsx"),
  route("app", "routes/app.jsx", [
    route("upgrade", "routes/app.upgrade.jsx"),
    index("routes/app._index.jsx"),
    route("picker", "routes/app.picker.jsx"),
    route("sync", "routes/app.sync.jsx"),
  ]),
];
