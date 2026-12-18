export const PLAN_PRO = "Badge Blitz PRO";
export const authenticate = {
  admin: async () => ({
    session: { shop: "studio.example" },
    billing: { check: async () => ({ appSubscriptions: owner.plan === "PRO"
      ? [{ name: PLAN_PRO, status: "ACTIVE", test: false }] : [] }) },
  }),
};
export const owner = { id: "local", shopDomain: "studio.example", plan: "PRO" };
export let rows = [];
const matches = (where, b) =>
  b.shopId === where.shopId &&
  (!where.id || where.id === b.id || where.id.in?.includes(b.id));
const find = ({ where }) => rows.find((b) => matches(where, b));
const badge = {
  findUnique: find,
  findMany: ({ where }) => rows.filter((b) => matches(where, b)),
  count: ({ where }) => badge.findMany({ where }).length,
  create: ({ data }) =>
    rows.unshift({
      id: crypto.randomUUID(),
      active: true,
      priority: 0,
      targetType: "ALL",
      targetIds: "",
      ...data,
    }),
  update: (opts) => Object.assign(find(opts), opts.data),
  updateMany: (opts) =>
    badge.findMany(opts).forEach((b) => Object.assign(b, opts.data)),
  delete: (opts) => {
    const i = rows.indexOf(find(opts));
    if (i < 0) throw Error("Missing");
    rows.splice(i, 1);
  },
};
const db = {
  shop: {
    findUnique: ({ where }) =>
      where.shopDomain === owner.shopDomain ? owner : null,
  },
  badge,
  $transaction: (jobs) =>
    typeof jobs === "function" ? jobs(db) : Promise.all(jobs),
};

export default db;
