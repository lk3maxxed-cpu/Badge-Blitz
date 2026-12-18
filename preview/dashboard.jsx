import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import { AppProvider } from "@shopify/polaris";
import en from "@shopify/polaris/locales/en.json";
import "@shopify/polaris/build/esm/styles.css";
import "../app/styles/overrides.css";
import Dashboard, { action } from "../app/routes/app._index.jsx";
import { rows, owner } from "./data.js";
const router = createMemoryRouter(
  [
    {
      path: "/app",
      Component: Dashboard,
      action,
      loader: () => ({
        shop: owner.shopDomain,
        plan: owner.plan,
        badges: structuredClone(rows),
        badgeCount: rows.length,
        themeExtensionEnabled: true,
      }),
    },
    {
      path: "/app/sync",
      action: () => ({
        error: "Inventory is unavailable in the offline preview.",
      }),
    },
    { path: "/app/picker", loader: () => ({ products: [], collections: [] }) },
    {
      path: "/api/product-image",
      loader: () => ({ error: "Upload a preview photo instead." }),
    },
  ],
  { initialEntries: ["/app"] },
);
createRoot(document.querySelector("main")).render(
  <AppProvider i18n={en}>
    <RouterProvider router={router} />
  </AppProvider>,
);
