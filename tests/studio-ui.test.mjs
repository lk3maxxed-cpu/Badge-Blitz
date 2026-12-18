import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fixtures } from "../preview/fixtures.mjs";
import { createRequire } from "node:module";

test("The embedded dashboard renders the studio, editor and saved designs together", async () => {
  const { outputFiles } = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "jsx",
      contents: `
 import Dashboard from "./app/routes/app._index.jsx";
 import {AppProvider} from "@shopify/polaris";
 import {RouterProvider,createMemoryRouter} from "react-router";
 import {renderToStaticMarkup} from "react-dom/server";
 const router=createMemoryRouter([{path:"/",id:"home",Component:Dashboard,loader:()=>null}],{
 hydrationData:{loaderData:{home:{shop:"test.example",plan:"FREE",badgeCount:1,
 badges:[{id:"s",type:"CUSTOM",label:"Art",shape:"SQUARE",size:12,iconDataUrl:"bb1:3-4",color:"#ffffff",textColor:"#121212",active:true,targetType:"ALL"}]}}}});
 export const html=renderToStaticMarkup(<AppProvider i18n={{}}><RouterProvider router={router}/></AppProvider>);`,
    },
    jsx: "automatic",
    format: "cjs",
    platform: "node",
    packages: "external",
    bundle: true,
    write: false,
    plugins: [fixtures],
  });
  const bundle = { exports: {} };
  new Function("module", "exports", "require", outputFiles[0].text)(
    bundle,
    bundle.exports,
    createRequire(import.meta.url),
  );
  const html = bundle.exports.html;
  for (const key of [
    "Sticker Studio",
    "Workspace style",
    ">Basic</button>",
    ">Extra ",
    "bb-editor",
    "/mark.webp",
    "/hill.jpg",
    "My badges (1)",
    'alt="Art"',
  ])
    assert.ok(html.includes(key), key);
  assert.equal(html.match(/data:image\/svg\+xml;base64,/g)?.length, 13);
  assert.ok(!html.includes('src="bb1:'));
});
