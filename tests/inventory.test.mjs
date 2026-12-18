import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fixtures } from "../preview/fixtures.mjs";
const { outputFiles } = await build({
  stdin: {
    contents:
      'export * from "./app/lib/inventory.server.js"; export {rows,owner} from "./preview/data.js";',
    resolveDir: process.cwd(),
  },
  format: "esm",
  write: false,
  bundle: true,
  plugins: [fixtures],
});
const { syncLowStockBadges, syncCollectionBadges, owner, rows } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].text).toString("base64")
);
const product = (id, count) => ({
  id: "gid://shopify/Product/" + id,
  handle: "item-" + id,
  totalInventory: count,
  tracksInventory: true,
});
const page = (nodes, next = null) => ({
  nodes,
  pageInfo: { hasNextPage: !!next, endCursor: next },
});
test("Low stock sync handles pagination, tracked stock, product handles and numeric IDs", async () => {
  rows.push(
    ...["ALL", "SPECIFIC"].map((targetType, i) => ({
      id: String(i),
      shopId: owner.id,
      type: "LOW_STOCK",
      targetType,
      targetIds: i ? "item-2,5" : "",
      stockThreshold: 3,
    })),
  );
  let calls = 0;
  await syncLowStockBadges(
    {
      graphql: async (_, opts) => {
        calls++;
        return Response.json({
          data: {
            products: opts.variables.cursor
              ? page([product(5, 1), product(6, 2)])
              : page(
                  [
                    product(1, 0),
                    product(2, 3),
                    product(3, 100),
                    { ...product(4, 1), tracksInventory: false },
                  ],
                  "next",
                ),
          },
        });
      },
    },
    owner,
  );
  assert.equal(calls, 2);
  assert.equal(rows[0].syncedTargetIds, "2,item-2,5,item-5,6,item-6");
  assert.equal(rows[1].syncedTargetIds, "2,item-2,5,item-5");
});
test("Collection sync preserves the last result after a query failure and clears empty results", async () => {
  rows.length = 0;
  rows.push({
    id: "a",
    shopId: owner.id,
    targetType: "COLLECTION",
    collectionIds: "123",
    syncedTargetIds: "1",
  });
  await assert.rejects(
    syncCollectionBadges(
      {
        graphql: async () => Response.json({ errors: [{ message: "retry" }] }),
      },
      owner,
    ),
  );
  assert.equal(rows[0].syncedTargetIds, "1");
  await syncCollectionBadges(
    {
      graphql: async () =>
        Response.json({ data: { collection: { products: page([]) } } }),
    },
    owner,
  );
  assert.equal(rows[0].syncedTargetIds, null);
});
