import { stickerSrc } from "../app/lib/stickers.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import {
  fitBadge,
  guardBadge,
} from "../extensions/badge-blitz/assets/badge-blitz.js";

test("Edge positions fit narrow, wide and resized images with animation clearance", () => {
  for (const [width, height] of [
    [96, 76],
    [160, 240],
    [303, 303],
    [503, 490],
    [900, 400],
  ])
    for (const [w, h] of [
      [92, 29],
      [118, 24],
      [70, 70],
      [150, 380],
      [500, 30],
    ])
      for (const effect of ["none", "3d", "pulse"])
        for (const x of [0, 12, 50, 88, 100])
          for (const y of [0, 50, 100]) {
            const p = fitBadge(width, height, w, h, "RIBBON", effect, x, y);
            const peak = effect === "pulse" ? 1.12 : effect === "3d" ? 1.06 : 1;
            const halfW =
              ((w + (effect === "3d" ? 0.15 * h : 0)) * p.scale * peak) / 2;
            const halfH = (h * p.scale * peak) / 2;
            const pad = Math.min(8, width / 10, height / 10) - 0.001;
            assert.ok(p.x - halfW >= pad && p.x + halfW <= width - pad);
            assert.ok(p.y - halfH >= pad && p.y + halfH <= height - pad);
          }
  assert.deepEqual(fitBadge(300, 300, 100, 32, "SQUARE", "none", 50, 50), {
    x: 150,
    y: 150,
    scale: 1,
  });
  assert.equal(fitBadge(300, 300, 300, 32, "BAR", "none", 50, 0).y, 16);
});

test("A resized saved card and growing label refit without changing the stored anchor", (t) => {
  let layout;
  const prior = globalThis.ResizeObserver;
  t.after(() => {
    globalThis.ResizeObserver = prior;
  });
  globalThis.ResizeObserver = class {
    constructor(cb) {
      layout = cb;
    }
    observe() {}
    disconnect() {}
  };
  const frame = { clientWidth: 500, clientHeight: 500 };
  const el = {
    parentElement: frame,
    offsetWidth: 92,
    offsetHeight: 30,
    style: {},
  };
  const stop = guardBadge(el, "RIBBON", "none", 12, 12);
  assert.equal(el.style.left, "60px");
  frame.clientWidth = 200;
  layout();
  assert.equal(el.style.left, "54px");
  el.offsetWidth = 132;
  layout();
  assert.equal(el.style.left, "74px");
  frame.clientWidth = 800;
  layout();
  assert.equal(el.style.left, "96px");
  stop();
});

test(
  "Chrome renders the theme script on a product gallery and related card",
  { skip: !process.env.GITHUB_ACTIONS },
  () => {
    const dir = mkdtempSync(tmpdir() + "/bb-edges-");
    try {
      const assets = "extensions/badge-blitz/assets/";
      const js = readFileSync(assets + "badge-blitz.js", "utf8");
      const css = readFileSync(assets + "badge-blitz.css", "utf8");
      const badges = [
        "RIBBON",
        "SQUARE",
        "PILL",
        "CIRCLE",
        "BAR",
        "CORNER_POP",
      ].map((shape, i) => ({
        shape,
        targetType: "ALL",
        label: [
          "My Badge",
          "5★ Reviewed",
          "A long label ".repeat(7),
          "Sale",
          "Bar",
          "Deal",
        ][i],
        size: 15,
        positionX: [0, 100, 50, 99, 50, 0][i],
        positionY: [12, 1, 90, 98, 0, 0][i],
        position: "TOP_RIGHT",
        color: "#111111",
        textColor: "#ffffff",
      }));
      badges.push({
        shape:"SQUARE",size:24,targetType:"ALL",label:"New drop",positionX:0,positionY:100,
        sticker:true,iconDataUrl:stickerSrc("bb1:0-0","New drop"),color:"#ffffff",textColor:"#111111"
      });
      const file = dir + "/products/item";
      const html = `<!doctype html><style>${css}
    .product-media-container,.card__inner {position:relative;width:160px;height:180px}</style>
    <main data-product-id="123"><media-gallery><div class="product-media-container"></div></media-gallery></main>
    <div class="card-wrapper" data-product-id="456"><div class="card__inner"></div></div>
    <script>window.BadgeBlitzShop="fixture";
    window.XMLHttpRequest=class {open(){} send(){this.status=200;this.readyState=4;
      this.responseText=JSON.stringify(${JSON.stringify(badges)});this.onreadystatechange();}};
    </script><script type="module">${js}</script>
    <script>setTimeout(()=>{
      const overlays=document.querySelectorAll(".bb-overlay");
      if(overlays.length!==2) return document.body.dataset.result="count-"+overlays.length;
      for(const overlay of overlays){
        if(overlay.children.length!==7) return document.body.dataset.result="missing";
        const art=overlay.querySelector('img[alt="New drop"]');
        if(!art?.naturalWidth || art.clientWidth<100) return document.body.dataset.result="art";
        const a=overlay.getBoundingClientRect();
        for(const b of overlay.children){
          const r=b.getBoundingClientRect(),gap=["BAR","CORNER_POP"].includes(b.dataset.shape)?-.6:7;
          if(Math.min(r.left-a.left,r.top-a.top,a.bottom-r.bottom,a.right-r.right)<gap)
            return document.body.dataset.result="outside-"+b.dataset.shape;
        }
      }
      document.body.dataset.result="pass";
    },1500)</script>`;
      mkdirSync(dir + "/products");
      writeFileSync(file + ".html", html);
      const dom = execFileSync(
        "google-chrome",
        [
          "--headless",
          "--disable-gpu",
          "--virtual-time-budget=2400",
          "--dump-dom",
          pathToFileURL(file + ".html").href,
        ],
        { encoding: "utf8", timeout: 25000 },
      );
      assert.equal(dom.match(/<body data-result="([^"]+)"/)?.[1], "pass");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
