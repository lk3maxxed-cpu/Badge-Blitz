import { build } from "esbuild";
import { writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fixtures } from "./fixtures.mjs";
const result = await build({
  entryPoints: ["preview/dashboard.jsx"],
  bundle: true,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [fixtures],
  outfile: "preview.js",
  write: false,
  minify: true,
});
const files = new Map(
  result.outputFiles.map((f) => ["/" + f.path.split("/").pop(), f.contents]),
);
for (const filename of ["placehorder.jpg", "mark.webp", "hill.jpg"])
  files.set("/" + filename, readFileSync("public/" + filename));
files.set(
  "/",
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Badge Blitz · Local preview</title><link rel="stylesheet" href="/preview.css"><header style="padding:12px;background:#202020;color:white;text-align:center;font:14px system-ui">Local preview · Changes reset on refresh. Shopify inventory and billing are offline.</header><main></main><script src="/preview.js"></script>',
);
let js = Buffer.from(files.get("/preview.js")).toString();
for (const [name, type] of [
  ["mark.webp", "webp"],
  ["hill.jpg", "jpeg"],
  ["placehorder.jpg", "jpeg"],
]) {
  js = js.replaceAll(
    "/" + name,
    "data:image/" +
      type +
      ";base64," +
      files.get("/" + name).toString("base64"),
  );
}
const css = Buffer.from(files.get("/preview.css")).toString();
const html = files
  .get("/")
  .replace(
    '<link rel="stylesheet" href="/preview.css">',
    () => "<style>" + css + "</style>",
  )
  .replace(
    '<script src="/preview.js"></script>',
    () => "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>",
  );
writeFileSync("build/Badge-Blitz-Studio.html", html);
