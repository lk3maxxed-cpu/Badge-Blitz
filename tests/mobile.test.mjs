import process from "node:process";
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";

test("Both editor modes fit phone screens and keep controls reachable", {
  skip: !process.env.GITHUB_ACTIONS,
}, () => {
  execFileSync(process.execPath, ["preview/build.mjs"]);
  const html = readFileSync("build/Badge-Blitz-Studio.html", "utf8");
  const dir = mkdtempSync(tmpdir() + "/blitz-mobile-");
  try {
    const file = dir + "/mobile.html";
    const preview = html + `<script>
      const results = [];
      function inspect(mode) {
        const w = document.documentElement.clientWidth;
        const toggle = Array.from(document.querySelectorAll(".bb-switch button"))
          .find(el => el.textContent.trim().startsWith(mode));
        if (!toggle) return document.body.dataset.test = "no switch";
        toggle.click();
        setTimeout(() => {
          const issues = [];
          if (toggle.getAttribute("aria-pressed") !== "true") issues.push("mode");
          if (document.documentElement.scrollWidth > w + 1) issues.push("page overflow");
          for (const el of document.querySelectorAll(".bb-switch button, #bb-editor button, #bb-editor select, .bb-tabs button")) {
            const r = el.getBoundingClientRect();
            if (r.width && (r.left < -1 || r.right > w + 1))
              issues.push(el.textContent.trim().slice(0,22));
          }
          results.push(mode + ":" + w + ":" + (issues.join(",") || "ok"));
          if (mode === "Basic") inspect("Extra");
          else document.body.dataset.test = results.join("|");
        }, 500);
      }
      setTimeout(() => inspect("Basic"), 800);
    </script>`;
    for (const width of [375, 390]) {
      writeFileSync(file, `<!doctype html><iframe width="${width}" height="844" srcdoc="${preview.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></iframe>
        <script>setTimeout(()=>document.body.dataset.test=document.querySelector('iframe').contentDocument.body.dataset.test || 'missing result',3500)</script>`);
      const dom = execFileSync("google-chrome", [
        "--headless", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
        "--user-data-dir=" + dir + "/profile", "--window-size=" + width + ",844",
        "--virtual-time-budget=5000", "--dump-dom", pathToFileURL(file).href,
      ], { encoding: "utf8", timeout: 30000, maxBuffer: 32 * 1024 * 1024 });
      assert.equal(dom.match(/<body[^>]*data-test="([^"]+)"/)?.[1],
        "Basic:" + width + ":ok|Extra:" + width + ":ok");
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
