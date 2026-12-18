# Badge Blitz · Shopify App Store submission draft

## Listing copy

| Field | Suggested entry |
| --- | --- |
| App name | Badge Blitz |
| Category | Badges and icons |
| Language | English |
| App card subtitle | Add sale, new arrival and low-stock badges to product images |
| Introduction | Design product badges, choose where they appear and schedule when they go live. |
| Search terms | product badges, sale labels, low stock, new arrivals, product stickers |
| Support | lk3maxxed@gmail.com |
| Privacy policy | https://badge-blitz-production.up.railway.app/privacy |
| Icon | [1024 px PNG](public/icon-1024.png) |

### App details

Highlight a new collection, mark sale items or flag products that are running low. Start with a preset or style your own label, then preview its placement on a product image. Apply badges across the store or choose products and collections. Schedule a promotion to end automatically. Enable Badge Blitz in the theme editor to display badges without editing theme code.

### Features

- Customize badge text, shapes, colors and placement with a live preview.
- Target individual products, collections or the entire catalog.
- Schedule start and end times for seasonal labels.
- Sync low-stock labels with tracked inventory.
- Manage multiple badges on a product with Product Badge Stacks.

### Pricing fields only

| Plan | Price | Included |
| --- | --- | --- |
| Free | Free | Up to three saved badges, design tools, targeting, scheduling and inventory sync |
| Badge Blitz PRO | USD 4.99 every 30 days after a three-day trial | Unlimited saved badges and Product Badge Stacks |

Keep the existing Billing API integration if Manual Pricing is available. If the form requires Shopify App Pricing, pause before switching. The two systems must never run parallel checkouts.

## Review instructions

Use a development store with an Online Store theme that supports app embeds. Have two active products with images published to the Online Store. Enable inventory tracking on one product. No external account or password is needed.

1. Install Badge Blitz and open it from Apps. The dashboard shows the Free plan.
2. Choose Open theme editor. In App embeds, enable Badge Blitz and click Save. Return to the app.
3. In the custom builder, enter “New arrival”, choose a contrasting color and move the badge near the upper right. Save it. Under My Badges, choose Apply to and select one product.
4. View that product and its collection in the storefront. Compare the second product. Only the targeted product should show the new label. Check a narrow viewport for clipping.
5. Edit the label. Set a future start time using Schedule and verify that it disappears after refreshing. Clear the schedule and check that the label returns.
6. Create a low-stock badge. Use Sync Inventory after setting the tracked product below the threshold. Check again with stock above the threshold.
7. Save a third badge and verify that the Free limit appears. Select Upgrade to PRO and review the trial and recurring price. Use a test charge only. Cancel checkout to verify Free remains active.
8. On a test-enabled installation, approve a test subscription and reopen the app. Verify the Unlimited plan. In Product Badge Stacks, enter the numeric ID from a product admin URL, load the product and select badges.
9. Deactivate the demonstration badges. Use a disposable store for uninstall testing because uninstall removes saved designs.

## Media plan

Use distinct 1600 × 900 views of the running app. Exclude browser chrome, account details, real customer data and pricing overlays.

| View | Alt text |
| --- | --- |
| Builder | A new arrival badge positioned on a product image with color and shape controls |
| Targeting | The product picker with two products selected for a sale badge |
| Schedule | Start and end controls for a seasonal promotion |
| Storefront | A collection grid showing a badge on a selected product |

### Reviewer screencast script

- **0–20 seconds** · Open the app on a fresh test store. Show the theme editor link, turn on Badge Blitz and save.
- **20–50 seconds** · Design a label, place it near an edge, save it and select one product.
- **50–75 seconds** · Show the collection and product pages, then resize to mobile. Compare a product outside the selection.
- **75–105 seconds** · Demonstrate scheduling and inventory sync. Show the storefront after each change.
- **105–140 seconds** · Show the Free limit and the upgrade screen. Show Shopify’s no-bill notice, approve the test and demonstrate Product Badge Stacks.
- **140–155 seconds** · Cancel the sandbox subscription, reload and show the original saved designs.

## Before sending

- Complete Partner registration and confirm the proposed public contact, support mailbox and pricing mode.
- Verify the active Shopify version requests only read_products and read_inventory. Check a new installation for expiring offline access and successful token refresh.
- Confirm hosting, retention, monitoring providers and deletion behavior against the [published policy](https://badge-blitz-production.up.railway.app/privacy).
- Upload real screenshots and an English reviewer screencast. Test the video URL signed out.
- Run Shopify's automated checks, resolve any findings and preview the listing before submission.

[App Store requirements](https://shopify.dev/docs/apps/launch/shopify-app-store/app-store-requirements) · [Billing](https://shopify.dev/docs/apps/launch/billing) · [Submission](https://shopify.dev/docs/apps/launch/app-store-review/submit-app-for-review)
