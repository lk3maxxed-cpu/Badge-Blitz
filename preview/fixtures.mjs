import { resolve } from "node:path";
export const fixtures = {
  name: "fixtures",
  setup(b) {
    b.onResolve({ filter: /^\.\.\/(shopify|db)\.server$/ }, () => ({
      path: resolve("preview/data.js"),
    }));
  },
};
