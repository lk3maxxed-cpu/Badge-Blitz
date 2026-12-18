// Shared by the editor, saved previews and theme. Work in untransformed CSS
// pixels so animation frames and previous corrections never feed back into layout.
export function fitBadge(width, height, w, h, shape, effect, x, y) {
  const bar = shape === "BAR", corner = shape === "CORNER_POP";
  const gap = bar || corner ? 0 : Math.min(8, width / 10, height / 10);
  const tilt = effect === "3d" && !bar && !corner;
  // Orthographic tilt: X rotation followed by Y can mix height into width.
  const peak = corner ? 1.18 : effect === "pulse" ? 1.12 : tilt ? 1.06 : 1;
  const maxW = (w + (tilt ? 0.15 * h : 0)) * peak;
  const maxH = h * peak;
  const scale = Math.min(1, bar ? 1 : (width - 2 * gap) / maxW, (height - 2 * gap) / maxH);
  const bound = (extent, size, percent) => {
    const limit = Math.min(extent / 2, gap + size * scale / 2);
    return Math.max(limit, Math.min(extent - limit, extent * percent / 100));
  };
  return { x: bar ? width / 2 : bound(width, maxW, x), y: bound(height, maxH, y), scale };
}

export function guardBadge(el, shape, effect, x, y) {
  const frame = el.parentElement;
  const bar = shape === "BAR", corner = shape === "CORNER_POP";
  const s = el.style;
  s.boxSizing = "border-box";
  if (shape === "CIRCLE" && s.width.endsWith("px") && s.height.endsWith("px")) {
    s.maxWidth = "none";
  } else {
    s.width = bar ? "100%" : "max-content";
    s.maxWidth = bar || corner ? "100%" : "calc(100% - 16px)";
    s.whiteSpace = "normal";
    s.overflowWrap = "anywhere";
    s.textAlign = "center";
  }
  function layout() {
    const width = frame.clientWidth, height = frame.clientHeight;
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!width || !height || !w || !h) return;
    const fit = fitBadge(width, height, w, h, shape, effect, x, y);
    s.scale = bar ? "1 " + fit.scale : String(fit.scale);
    if (corner) return; // corner transform-origin keeps its anchor fixed
    // Individual scale also scales the translate(-50%) in the transform.
    if (!bar) s.left = (fit.x + (fit.scale - 1) * w / 2) + "px";
    s.top = (fit.y + (fit.scale - 1) * h / 2) + "px";
  }
  layout();
  const observer = new ResizeObserver(layout);
  observer.observe(el, {box: "border-box"});
  observer.observe(frame);
  return () => observer.disconnect();
}

/* Badge Blitz — Storefront Badge Injector */
(function () {
  "use strict";

  if (typeof window === "undefined" || !window.BadgeBlitzShop) return;

  // Use Shopify app proxy (same origin, no CORS) when no direct URL is configured
  var apiUrl = window.BadgeBlitzApiUrl || "/apps/badge-blitz";



  // ── Animation keyframes (injected once) ───────────────────────────────────
  var STYLE_ID = "badge-blitz-styles";
  if (!document.getElementById(STYLE_ID)) {
    var styleEl = document.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.textContent = [
      "@keyframes badge-blitz-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}",
      ".badge-blitz-bar__scroll{display:inline-block;white-space:nowrap;animation:badge-blitz-marquee var(--bb-scroll-duration,20s) linear infinite}",
      "@keyframes bb-pulse{0%,100%{transform:translate(-50%,-50%) scale(1)}50%{transform:translate(-50%,-50%) scale(1.12)}}",
      "@keyframes bb-pulse-bar{0%,100%{transform:translateY(-50%) scale(1)}50%{transform:translateY(-50%) scaleY(1.12)}}",
      "@keyframes bb-glow{0%,100%{opacity:1;filter:brightness(1)}50%{opacity:0.85;filter:brightness(1.4)}}",
      "@keyframes bb-shimmer{0%{background-position:200% center}100%{background-position:-200% center}}",
      // Overlay wrapper that sits over the image area without being clipped
      ".bb-overlay{position:absolute;inset:0;pointer-events:none;z-index:99;overflow:hidden}",
    ].join("\n");
    document.head.appendChild(styleEl);
  }

  // ── Font families ──────────────────────────────────────────────────────────
  var FONT_FAMILIES = {
    system:    "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif",
    impact:    "Impact,'Haettenschweiler','Arial Narrow Bold',sans-serif",
    georgia:   "Georgia,'Times New Roman',serif",
    courier:   "'Courier New',Courier,monospace",
    trebuchet: "'Trebuchet MS',Helvetica,sans-serif",
  };

  // ── Shadow helper ──────────────────────────────────────────────────────────
  function shadowCSS(shadowStyle, color) {
    if (shadowStyle === "soft") return "0 2px 10px rgba(0,0,0,0.30)";
    if (shadowStyle === "hard") return "3px 3px 0px rgba(0,0,0,0.85)";
    if (shadowStyle === "glow") return "0 0 12px " + color + ", 0 0 24px " + color + "66";
    return "none";
  }

  // ── Countdown helper ───────────────────────────────────────────────────────
  function formatCountdown(ms) {
    if (ms <= 0) return "00:00:00";
    var s = Math.floor(ms / 1000);
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60);   s -= m * 60;
    var pad = function (n) { return n < 10 ? "0" + n : "" + n; };
    if (h > 0) return pad(h) + ":" + pad(m) + ":" + pad(s);
    return pad(m) + ":" + pad(s);
  }

  function startCountdown(el, endsAt) {
    var end = new Date(endsAt).getTime();
    if (isNaN(end)) { el.textContent = "—"; return; } // guard: invalid date
    function tick() {
      var remaining = end - Date.now();
      el.textContent = remaining > 0 ? formatCountdown(remaining) : "Ended";
      if (remaining > 0) setTimeout(tick, 1000);
    }
    tick();
  }

  // ── 3D tilt for a card ─────────────────────────────────────────────────────
  function attach3DTilt(card, el) {
    var imgContainer = el.parentElement || card;
    function onMove(e) {
      var rect = imgContainer.getBoundingClientRect();
      var cx = rect.left + rect.width  / 2;
      var cy = rect.top  + rect.height / 2;
      var dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width / 2)));
      var dy = Math.max(-1, Math.min(1, (e.clientY - cy) / (rect.height / 2)));
      var base = el.dataset.baseTransform || "";
      el.style.transform = base + " rotateY(" + (dx * 18) + "deg) rotateX(" + (-dy * 18) + "deg) scale(1.06)";
      el.style.transition = "transform 0.05s linear";
    }
    function onLeave() {
      el.style.transform = el.dataset.baseTransform || "";
      el.style.transition = "transform 0.35s ease";
    }
    card.addEventListener("mousemove", onMove);
    card.addEventListener("mouseleave", onLeave);
  }

  // ── Starburst clip-path ────────────────────────────────────────────────────
  function starburstPath(points, outer, inner) {
    var step = Math.PI / points;
    var pts  = [];
    for (var i = 0; i < points * 2; i++) {
      var r = i % 2 === 0 ? outer : inner;
      var a = i * step - Math.PI / 2;
      pts.push((50 + r * Math.cos(a)).toFixed(1) + "% " + (50 + r * Math.sin(a)).toFixed(1) + "%");
    }
    return "polygon(" + pts.join(",") + ")";
  }
  var STARBURST = starburstPath(14, 50, 38);

  // ── Design props ──────────────────────────────────────────────────────────
  function applyDesignProps(el, badge) {
    if (badge.fontFamily && FONT_FAMILIES[badge.fontFamily]) {
      el.style.fontFamily = FONT_FAMILIES[badge.fontFamily];
    }
    if (badge.textTransform && badge.textTransform !== "none") {
      el.style.textTransform = badge.textTransform;
    }
    if (badge.borderWidth > 0) {
      el.style.border = badge.borderWidth + "px solid " + (badge.borderColor || "#ffffff");
      el.style.boxSizing = "border-box";
    }
    if (badge.shadowStyle && badge.shadowStyle !== "none") {
      el.style.boxShadow = shadowCSS(badge.shadowStyle, badge.color);
    }
  }

  function applyAnimEffect(el, badge, isBar) {
    var effect = badge.animEffect;
    if (effect === "pulse" && badge.shape !== "CORNER_POP") {
      el.style.animation = isBar ? "bb-pulse-bar 1.6s ease-in-out infinite" : "bb-pulse 1.6s ease-in-out infinite";
    } else if (effect === "glow") {
      el.style.animation = "bb-glow 2s ease-in-out infinite";
    } else if (effect === "shimmer") {
      el.style.backgroundImage = "linear-gradient(120deg," + badge.color + " 0%," + badge.color + " 30%,#fff9 50%," + badge.color + " 70%," + badge.color + " 100%)";
      el.style.backgroundSize = "200% auto";
      el.style.animation = "bb-shimmer 2.4s linear infinite";
    }
  }

  // ── Card detection ────────────────────────────────────────────────────────
  // Strategy A: known CSS selectors from popular themes
  var KNOWN_SELECTORS = [
    "[data-product-id]",
    ".product-card",
    ".product-item",
    ".product-block",
    ".product-grid-item",
    ".grid-product",
    ".card-wrapper",
    ".product-card-wrapper",
    ".boost-sd__product-item",     // Boost Commerce
    ".ais-hits--item",             // Algolia
    ".bc-product-grid-item",       // BC theme
    "[class*='ProductItem']",
    "[class*='product-card']",
    "[class*='product_card']",
    "[class*='productCard']",
    "[class*='product-item']",
    "[class*='grid-product']",
  ].join(",");

  // Strategy B: walk up from any product link to find its card ancestor
  function findCardsFromLinks() {
    var seen  = [];
    var links = document.querySelectorAll('a[href*="/products/"]');
    links.forEach(function (link) {
      var el = link.parentElement;
      var tries = 0;
      while (el && el !== document.body && tries < 8) {
        tries++;
        var rect = el.getBoundingClientRect();
        // A card is a block element taller than 80px that contains an image
        if (rect.height > 80 && el.querySelector("img")) {
          if (seen.indexOf(el) === -1) seen.push(el);
          break;
        }
        el = el.parentElement;
      }
    });
    return seen;
  }

  // Classes that indicate a card is a collection card, not a product card
  var COLLECTION_CARD_CLASSES = [
    "collection-card-wrapper",
    "collection-card",
    "collection-item",
    "collection-grid-item",
  ];

  function isCollectionCard(el) {
    return COLLECTION_CARD_CLASSES.some(function (cls) {
      return el.classList.contains(cls);
    });
  }

  function getCards() {
    var bySelector = Array.from(document.querySelectorAll(KNOWN_SELECTORS))
      .filter(function (el) { return !isCollectionCard(el); });
    if (bySelector.length) return bySelector;
    var byLink = findCardsFromLinks();
    return byLink;
  }

  // ── Overlay injection parent ───────────────────────────────────────────────
  // .card__media has z-index:0 which creates a stacking context — our z-index:99
  // inside it cannot beat .card__content (sibling, z-index:auto, later in DOM).
  // Injecting into .card__inner (parent of both) puts our overlay in the same
  // stacking context as .card__content so z-index:10 wins cleanly.
  // Fix 1: PDP — inject into .product-media-container, not the card root.
  function getOverlayParent(card) {
    var pdpItem = card.closest && card.closest(".product__media-item");
    if (pdpItem) {
      var mc = pdpItem.querySelector(".product-media-container");
      if (mc) return mc;
      return pdpItem;
    }
    return card.querySelector(".card__inner") || card;
  }

  // ── Get product identifier from a card element ────────────────────────────
  // Returns numeric product ID if available, otherwise the product handle.
  // Handles are readable from <a href="/products/HANDLE"> which Dawn always has.
  function getProductId(card) {
    // 1. Numeric data-product-id attribute (some themes / apps add this)
    var id = card.dataset.productId || card.dataset.id || card.dataset.product;
    if (id && /^\d+$/.test(id)) return id;
    // 2. Child element with data-product-id
    var child = card.querySelector("[data-product-id]");
    if (child) {
      var cid = (child.dataset.productId || "").replace("gid://shopify/Product/", "");
      if (cid) return cid;
    }
    // 3. Handle from any product link inside the card — works in Dawn and most themes
    var link = card.querySelector("a[href*='/products/']");
    if (link) {
      var href = link.getAttribute("href") || "";
      var m = href.match(/\/products\/([^/?#]+)/);
      if (m) return m[1]; // e.g. "my-product-handle"
    }
    return null;
  }

  // ── Badge visibility: should this badge appear on this card? ──────────────
  // productId may be a numeric ID string or a product handle string.
  // targetIds may contain numeric IDs or handles — we accept either.
  function shouldShowBadge(badge, productId) {
    if (badge.targetType === "SPECIFIC") {
      if (!productId) return false;
      var ids = (badge.targetIds || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      if (!ids.length) return false;
      var pid = String(productId).toLowerCase();
      return ids.some(function (id) {
        return String(id).replace("gid://shopify/Product/", "").toLowerCase() === pid;
      });
    }
    return badge.targetType === "ALL";
  }

  // ── Create a badge DOM element ─────────────────────────────────────────────
  function cpRadiusMap(corner, r) {
    var px = r + "px";
    return { TOP_LEFT: "0 0 " + px + " 0", TOP_RIGHT: "0 0 0 " + px, BOTTOM_LEFT: "0 " + px + " 0 0", BOTTOM_RIGHT: px + " 0 0 0" }[corner] || ("0 0 " + px + " 0");
  }

  function createBadgeElement(badge, card) {
    if (badge.sticker && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      badge.animEffect = "none";
      badge.slideIn = false;
    }
    var isBar = badge.shape === "BAR";
    var isCp  = badge.shape === "CORNER_POP";
    var el    = document.createElement((isBar || isCp) ? "div" : "span");
    el.className = "badge-blitz-badge";
    el.dataset.shape    = badge.shape;
    el.dataset.position = badge.position || "";

    // ── CORNER_POP ──────────────────────────────────────────────────────────
    if (isCp) {
      var corner   = badge.position || "TOP_LEFT";
      var sz       = badge.size || 12;
      var isBottom = corner.indexOf("BOTTOM") !== -1;
      var isRight  = corner.indexOf("RIGHT")  !== -1;
      var vPad     = Math.round(sz * 0.55);
      var hPad     = Math.round(sz * 1.0);
      var r        = Math.round(sz * 1.4);
      el.style.cssText = [
        "position:absolute",
        isBottom ? "top:auto;bottom:0" : "top:0;bottom:auto",
        isRight  ? "left:auto;right:0" : "left:0;right:auto",
        "border-radius:" + cpRadiusMap(corner, r),
        "padding:" + vPad + "px " + hPad + "px",
        "font-size:" + sz + "px",
        "font-weight:700",
        "letter-spacing:0.4px",
        "line-height:1.2",
        "white-space:nowrap",
        "color:" + badge.textColor,
        "z-index:10",
        "pointer-events:none",
      ].join(";");
      if (badge.gradientEnabled && badge.gradientColorEnd) {
        el.style.background = "linear-gradient(" + (badge.gradientDirection || "to right") + "," + badge.color + "," + badge.gradientColorEnd + ")";
      } else {
        el.style.backgroundColor = badge.color;
      }
      applyDesignProps(el, badge);
      if (badge.showCountdown && badge.endsAt) {
        startCountdown(el, badge.endsAt);
      } else {
        el.textContent = badge.label;
      }
      el.style.transformOrigin = (isBottom ? "bottom " : "top ") + (isRight ? "right" : "left");
      var cpHoverOnly  = !!badge.hoverOnly;
      var cpSlideIn    = !!badge.slideIn;
      var cpDuration   = badge.hoverDuration || 300;
      var cpSlideOff   = { LEFT: "translateX(-300%)", RIGHT: "translateX(300%)", TOP: "translateY(-300%)", BOTTOM: "translateY(300%)" }[badge.slideFrom] || "translateX(-300%)";
      var cpHidden     = cpHoverOnly || cpSlideIn;
      el.style.transition = "transform 0.25s ease,box-shadow 0.25s ease" +
        (cpHidden  ? ",opacity " + cpDuration + "ms ease"                         : "") +
        (cpSlideIn ? ",transform " + cpDuration + "ms cubic-bezier(0.4,0,0.2,1)" : "");
      if (cpHidden)  el.style.opacity   = "0";
      if (cpSlideIn) el.style.transform = "scale(1) " + cpSlideOff;
      applyAnimEffect(el, badge, false);
      card.addEventListener("mouseenter", function () {
        el.style.transform = "scale(1.18)";
        el.style.boxShadow = "0 6px 18px rgba(0,0,0,0.32)";
        if (cpHidden) el.style.opacity = "1";
      });
      card.addEventListener("mouseleave", function () {
        el.style.transform = cpSlideIn ? "scale(1) " + cpSlideOff : "scale(1)";
        el.style.boxShadow = "none";
        if (cpHidden) el.style.opacity = "0";
      });
      return el;
    }

    // ── BAR ─────────────────────────────────────────────────────────────────
    if (isBar) {
      var yPct = badge.positionY != null ? badge.positionY : 0;
      el.style.cssText = [
        "position:absolute",
        "left:0;right:0;width:100%",
        "overflow:hidden",
        "clip-path:inset(0)",
        "padding:7px 0",
        "font-weight:700",
        "letter-spacing:0.5px",
        "font-size:" + (badge.size || 12) + "px",
        "color:" + badge.textColor,
        "top:" + yPct + "%",
        "transform:translateY(-50%)",
        "z-index:10",
        "pointer-events:none",
        "text-align:center",
      ].join(";");
      el.dataset.baseTransform = "translateY(-50%)";
      if (badge.gradientEnabled && badge.gradientColorEnd) {
        el.style.background = "linear-gradient(" + (badge.gradientDirection || "to right") + "," + badge.color + "," + badge.gradientColorEnd + ")";
      } else {
        el.style.backgroundColor = badge.color;
      }
      applyDesignProps(el, badge);
      applyAnimEffect(el, badge, true);
      if (badge.scrollingEnabled) {
        var inner = document.createElement("span");
        inner.className = "badge-blitz-bar__scroll";
        inner.textContent = (badge.label + "\u00a0\u00a0\u00b7\u00a0\u00a0").repeat(20);
        inner.style.setProperty("--bb-scroll-duration", (badge.scrollSpeed || 20) + "s");
        el.appendChild(inner);
      } else if (badge.showCountdown && badge.endsAt) {
        startCountdown(el, badge.endsAt);
      } else {
        el.textContent = badge.label;
      }
      return el;
    }

    // ── LINED starburst ───────────────────────────────────────────────────────
    if (badge.shape === "CIRCLE" && badge.edgeStyle === "LINED") {
      var ls  = badge.size || 12;
      var ld  = Math.round(ls * 3.8 + 8);
      var lCol = badge.borderColor || "#ffffff";
      var lBg  = (badge.gradientEnabled && badge.gradientColorEnd)
        ? "linear-gradient(" + (badge.gradientDirection || "to right") + "," + badge.color + "," + badge.gradientColorEnd + ")"
        : badge.color;
      el.style.cssText = [
        "position:absolute",
        "width:" + ld + "px;height:" + ld + "px",
        "left:clamp(" + Math.ceil(ld/2) + "px," + (badge.positionX != null ? badge.positionX : 12) + "%,calc(100% - " + Math.ceil(ld/2) + "px))",
        "top:clamp(" + Math.ceil(ld/2) + "px," + (badge.positionY != null ? badge.positionY : 12) + "%,calc(100% - " + Math.ceil(ld/2) + "px))",
        "transform:translate(-50%,-50%)",
        "background:" + lCol,
        "clip-path:" + STARBURST,
        "display:flex;align-items:center;justify-content:center",
        "z-index:10;pointer-events:none",
        badge.shadowStyle && badge.shadowStyle !== "none" ? "box-shadow:" + shadowCSS(badge.shadowStyle, badge.color) : "",
      ].join(";");
      el.dataset.baseTransform = "translate(-50%,-50%)";
      var innerEl = document.createElement("span");
      innerEl.style.cssText = "width:84%;height:84%;clip-path:" + STARBURST + ";display:flex;align-items:center;justify-content:center;font-weight:700;font-size:" + ls + "px;color:" + badge.textColor + ";background:" + lBg;
      if (FONT_FAMILIES[badge.fontFamily]) innerEl.style.fontFamily = FONT_FAMILIES[badge.fontFamily];
      if (badge.textTransform && badge.textTransform !== "none") innerEl.style.textTransform = badge.textTransform;
      innerEl.textContent = badge.label;
      applyAnimEffect(innerEl, badge, false);
      el.appendChild(innerEl);
      return el;
    }

    // ── PILL / CIRCLE / default ──────────────────────────────────────────────
    var px = badge.positionX != null ? badge.positionX : 12;
    var py = badge.positionY != null ? badge.positionY : 12;
    var isCircle = badge.shape === "CIRCLE";
    var circleSize = Math.round((badge.size || 12) * 0.6);
    el.style.cssText = [
      "position:absolute",
      "left:" + px + "%",
      "top:" + py + "%",
      "transform:translate(-50%,-50%)",
      "font-size:" + (badge.size || 12) + "px",
      "font-weight:700",
      "letter-spacing:0.4px",
      "line-height:1",
      "white-space:nowrap",
      "color:" + badge.textColor,
      "z-index:10",
      "pointer-events:none",
      isCircle ? ("padding:" + circleSize + "px;aspect-ratio:1;display:flex;align-items:center;justify-content:center;text-align:center;border-radius:" + (badge.edgeStyle === "RIDGED" ? "0" : "50%")) : "padding:4px 10px;border-radius:999px",
      isCircle && badge.edgeStyle === "RIDGED" ? "clip-path:" + STARBURST : "",
    ].join(";");
    if (badge.gradientEnabled && badge.gradientColorEnd) {
      el.style.background = "linear-gradient(" + (badge.gradientDirection || "to right") + "," + badge.color + "," + badge.gradientColorEnd + ")";
    } else {
      el.style.backgroundColor = badge.color;
    }
    if (badge.shape === "SQUARE") el.style.borderRadius = "4px";
    if (badge.shape === "RIBBON") { el.style.borderRadius="0 4px 4px 0"; el.style.padding="4px 12px 4px 8px"; }
    el.dataset.baseTransform = "translate(-50%,-50%)";
    applyDesignProps(el, badge);
    applyAnimEffect(el, badge, false);

    if (badge.showCountdown && badge.endsAt) {
      startCountdown(el, badge.endsAt);
    } else if (badge.iconDataUrl) {
      var img = document.createElement("img");
      img.src = badge.iconDataUrl;
      img.style.cssText = "width:1.4em;height:1.4em;object-fit:contain;display:block;pointer-events:none";
      if (badge.sticker) {
        img.alt = badge.label;
        img.width = 240;
        img.height = 80;
        Object.assign(img.style, {width:"9em", height:"auto", maxWidth:"100%", aspectRatio:"3 / 1"});
        Object.assign(el.style, {background:"transparent", border:"0", padding:"0", borderRadius:"0", boxShadow:"none"});
      }
      el.appendChild(img);
    } else {
      el.textContent = badge.label;
    }
    return el;
  }

  // ── Fetch badges from the API ──────────────────────────────────────────────
  function fetchBadges(callback) {
    var url = apiUrl.replace(/\/$/, "") + "/api/badges";
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.timeout = 8000;
    xhr.ontimeout = function () { callback([]); };
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status === 200) {
          try { callback(JSON.parse(xhr.responseText)); } catch (e) { callback([]); }
        } else {
          callback([]);
        }
      }
    };
    xhr.send();
  }

  // ── Inject badges into all product cards ──────────────────────────────────
  function mountOverlay(parent, overlay, items) {
    if (!overlay.children.length) return;
    parent.appendChild(overlay);
    items.forEach(function (badge, i) {
      const right = (badge.position || "").includes("RIGHT");
      const bottom = (badge.position || "").includes("BOTTOM");
      guardBadge(overlay.children[i], badge.shape, badge.animEffect,
        badge.positionX ?? (right ? 88 : 12), badge.positionY ?? (bottom ? 88 : 12));
    });
  }

  function injectBadges(badges) {
    if (!badges || !badges.length) return;

    var cards = getCards();
    if (!cards.length) return;

    cards.forEach(function (card) {
      // Skip cards that already got a badge overlay from us
      if (card.querySelector(".bb-overlay") || card.closest(".bb-overlay")) return;
      // Product-info wrappers and gallery descendants can also carry data-product-id.
      // The detail gallery has its own single overlay, independent of related cards.
      if (card.closest(".product-media-container, .product__media-item, media-gallery, .product__media-wrapper, .thumbnail-list, .product__info-container") ||
          card.querySelector(".product-media-container, media-gallery")) return;

      var productId = getProductId(card);
      var link = card.querySelector("a[href*='/products/']");
      var handleMatch = link && link.getAttribute("href").match(/\/products\/([^/?#]+)/);
      var overlayParent  = getOverlayParent(card);
      const wrapper = card.closest(".card-wrapper, .product-card-wrapper, .product-card");
      if (wrapper && wrapper !== card && wrapper.querySelector(".bb-overlay")) return;

      // Ensure the overlay parent is positioned so our overlay can anchor to it
      var parentPos = getComputedStyle(overlayParent).position;
      if (parentPos === "static") overlayParent.style.position = "relative";

      // Inject overlay as sibling of .card__media and .card__content inside
      // .card__inner so it shares their stacking context. z-index:10 then beats
      // both .card__media (z-index:0) and .card__content (z-index:auto, DOM order).
      var items = [], overlay = document.createElement("div");
      overlay.className = "bb-overlay";


      var positionUsed = {};

      badges.forEach(function (badge) {
        // Position-deduplication key
        var posKey;
        if (badge.shape === "CORNER_POP") {
          posKey = "CP:" + (badge.position || "TOP_LEFT");
        } else if (badge.shape === "BAR") {
          posKey = "BAR:" + Math.round(badge.positionY || 0);
        } else {
          posKey = (badge.positionX != null ? badge.positionX.toFixed(0) : "L") + ":" + (badge.positionY != null ? badge.positionY.toFixed(0) : "T");
        }
        if (positionUsed[posKey]) return;
        if (!shouldShowBadge(badge, productId) && !(handleMatch && shouldShowBadge(badge,handleMatch[1]))) return;
        positionUsed[posKey] = true;

        var el = createBadgeElement(badge, card);

        // Hover visibility (fade / slide-in)
        if (badge.shape !== "CORNER_POP") {
          if (badge.slideIn) {
            var slideOff = { LEFT: "translateX(-300%)", RIGHT: "translateX(300%)", TOP: "translateY(-300%)", BOTTOM: "translateY(300%)" }[badge.slideFrom] || "translateX(-300%)";
            var baseT = el.dataset.baseTransform || "";
            var dur   = (badge.hoverDuration || 300) + "ms";
            el.style.opacity   = "0";
            el.style.transform = (baseT + " " + slideOff).trim();
            el.style.transition = "transform " + dur + " cubic-bezier(0.4,0,0.2,1),opacity " + dur + " ease";
            card.addEventListener("mouseenter", function () { el.style.opacity = "1"; el.style.transform = baseT; });
            card.addEventListener("mouseleave", function () { el.style.opacity = "0"; el.style.transform = (baseT + " " + slideOff).trim(); });
          } else if (badge.hoverOnly) {
            el.style.opacity    = "0";
            el.style.transition = "opacity " + (badge.hoverDuration || 300) + "ms ease";
            card.addEventListener("mouseenter", function () { el.style.opacity = "1"; });
            card.addEventListener("mouseleave", function () { el.style.opacity = "0"; });
          }
        }

        // 3D tilt
        if (badge.animEffect === "3d" && badge.shape !== "BAR" && badge.shape !== "CORNER_POP") {
          attach3DTilt(card, el);
        }

        items.push(badge); overlay.appendChild(el);
      });

      // Empty overlays must never trigger another MutationObserver pass.
      mountOverlay(overlayParent, overlay, items);
    });
  }

  // ── PDP badge injection ────────────────────────────────────────────────────
  // Fix 4: Wrap in requestAnimationFrame so Shopify's media-gallery slider has
  // finished its own DOM setup before we append our overlay.
  function injectPDP(badges) {
    if (!badges || !badges.length) return;
    var m = window.location.pathname.match(/\/products\/([^/?#]+)/);
    if (!m) return;
    var handle = m[1];

    requestAnimationFrame(function () {
      var containers = document.querySelectorAll(".product-media-container");
      if (!containers.length) return;
      containers.forEach(function (container) {
        if (container.querySelector(".bb-overlay") || container.parentElement.closest(".product-media-container") ||
            container.closest(".thumbnail, .thumbnail-list, .product__modal-opener--thumbnail")) return;
        var parentPos = getComputedStyle(container).position;
        if (parentPos === "static") container.style.position = "relative";
        var items = [], overlay = document.createElement("div");
        overlay.className = "bb-overlay";

        badges.forEach(function (badge) {
          if (!shouldShowBadge(badge, handle)) return;
          var el = createBadgeElement(badge, container);
          items.push(badge); overlay.appendChild(el);
        });
        mountOverlay(container, overlay, items);
      });
    });
  }

  // ── Init ──────────────────────────────────────────────────────────────────
  function init() {
    fetchBadges(function (badges) {
      if (!badges.length) return;

      // PDP injection (product detail page)
      injectPDP(badges);

      // First pass immediately (collection/listing pages)
      injectBadges(badges);

      // Second pass after a short delay — catches themes that render cards async
      setTimeout(function () { injectBadges(badges); }, 800);

      // MutationObserver for SPA navigation / infinite scroll / lazy-loaded sections.
      // injectBadges/injectPDP are idempotent (skip cards that already have .bb-overlay)
      // so re-running on our own DOM writes is a safe no-op — no disconnect needed.
      if (window.MutationObserver) {
        var debounceTimer;
        var observer = new MutationObserver(function () {
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(function () {
            injectBadges(badges);
            injectPDP(badges);
          }, 300);
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
