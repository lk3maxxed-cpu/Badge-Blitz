import db from "../db.server";

const products = `#graphql
 query Stock($cursor:String){
   products(first:100,after:$cursor){
     nodes { id handle totalInventory tracksInventory }
     pageInfo { hasNextPage endCursor }
   }
 }`;
const collection = `#graphql
 query CollectionStock($id:ID!,$cursor:String){
   collection(id:$id){
     products(first:100,after:$cursor){
       nodes { id handle totalInventory tracksInventory }
       pageInfo { hasNextPage endCursor }
     }
   }
 }`;

async function pages(admin, id, visit) {
  let cursor = null;
  do {
    const res = await admin.graphql(id ? collection : products, {
      variables: id ? { id, cursor } : { cursor },
    });
    const json = await res.json();
    if (json.errors?.length) throw new Error("Inventory query failed");
    if (id && json.data?.collection === null) return;
    const page = (id ? json.data.collection : json.data).products;
    for (const product of page.nodes) visit(product);
    if (!page.pageInfo.hasNextPage) return;
    const next = page.pageInfo.endCursor;
    if (!next || next === cursor) throw new Error("Invalid product cursor");
    cursor = next;
  } while (cursor);
}
const split = (value) =>
  (value || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
function collect(result, badge, product, targets) {
  const keys = [product.id.split("/").pop(), product.handle].filter(Boolean);
  if (
    targets &&
    !keys.some((key) => targets.has(key)) &&
    !targets.has(product.id)
  )
    return;
  if (
    badge.type === "LOW_STOCK" &&
    (!product.tracksInventory ||
      !(
        product.totalInventory > 0 &&
        product.totalInventory <= (badge.stockThreshold ?? 5)
      ))
  )
    return;
  for (const key of keys) result.add(key);
}
async function save(badge, keys) {
  // Never replace a merchant's newer targeting choices with an earlier sync.
  await db.badge.updateMany({
    where: {
      id: badge.id,
      shopId: badge.shopId,
      targetType: badge.targetType,
      collectionIds: badge.collectionIds,
      targetIds: badge.targetIds,
      stockThreshold: badge.stockThreshold,
    },
    data: { syncedTargetIds: [...keys].join(",") || null },
  });
}
async function resolveCollections(admin, badge) {
  const result = new Set();
  for (const raw of split(badge.collectionIds)) {
    const id = raw.startsWith("gid://")
      ? raw
      : "gid://shopify/Collection/" + raw;
    await pages(admin, id, (p) => collect(result, badge, p));
  }
  await save(badge, result);
}
export async function syncCollectionBadges(admin, shop) {
  const badges = await db.badge.findMany({
    where: {
      shopId: shop.id,
      targetType: "COLLECTION",
      type: { not: "LOW_STOCK" },
    },
  });
  for (const badge of badges) await resolveCollections(admin, badge);
  return { synced: badges.length };
}
export async function syncLowStockBadges(admin, shop) {
  const badges = await db.badge.findMany({
    where: { shopId: shop.id, type: "LOW_STOCK" },
  });
  const direct = [];
  for (const badge of badges) {
    if (badge.targetType === "COLLECTION")
      await resolveCollections(admin, badge);
    else
      direct.push({
        badge,
        keys: new Set(),
        targets:
          badge.targetType === "ALL" ? null : new Set(split(badge.targetIds)),
      });
  }
  if (direct.length)
    await pages(admin, null, (p) => {
      for (const item of direct)
        collect(item.keys, item.badge, p, item.targets);
    });
  for (const item of direct) await save(item.badge, item.keys);
  return { synced: badges.length };
}
