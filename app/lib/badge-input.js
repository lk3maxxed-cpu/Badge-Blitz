import { stickerFor } from "./stickers.js";
const intents = new Set([
  "create",
  "update",
  "toggle",
  "delete",
  "duplicate",
  "bulk-toggle",
  "product-badges",
  "update-schedule",
  "update-targeting",
  "reorder",
]);
const ranges = {
  size: [9, 24],
  px: [0, 100],
  py: [0, 100],
  borderWidth: [0, 6],
  hoverDuration: [100, 1000],
  scrollSpeed: [5, 60],
  stockThreshold: [0, 100000],
};
const allowed = {
  shape: ["PILL", "SQUARE", "CIRCLE", "BAR", "RIBBON", "CORNER_POP"],
  position: ["TOP_LEFT", "TOP_RIGHT", "BOTTOM_LEFT", "BOTTOM_RIGHT"],
  targetType: ["ALL", "SPECIFIC", "COLLECTION"],
  type: ["CUSTOM", "LOW_STOCK"],
  slideFrom: ["LEFT", "RIGHT", "TOP", "BOTTOM"],
  edgeStyle: ["SMOOTH", "LINED", "RIDGED"],
  gradientDirection: [
    "to right",
    "to left",
    "to top",
    "to bottom",
    "to top left",
    "to top right",
    "to bottom left",
    "to bottom right",
    "135deg",
  ],
};
export function validIcon(icon) {
  if (!icon || stickerFor(icon)) return true;
  if (icon.length > 200050) return false;
  const match =
    /^data:image\/(png|gif|webp|svg\+xml);base64,([a-z0-9+/]+={0,2})$/i.exec(
      icon,
    );
  if (!match || match[2].length > 200000 || match[2].length % 4 !== 0)
    return false;
  const bytes = atob(match[2].slice(0, 16));
  switch (match[1]) {
    case "png":
      return bytes.startsWith("\x89PNG\r\n\x1a\n");
    case "gif":
      return bytes.startsWith("GIF8");
    case "webp":
      return bytes.startsWith("RIFF") && bytes.slice(8) === "WEBP";
    case "svg+xml":
      return true; // rendered only in image elements
    default:
      return false;
  }
}
export function checkBadgeInput(form) {
  const get = (k) => form.get(k);
  const intent = get("intent");
  if (!intents.has(intent)) return "Unknown badge action.";
  if (
    !["create", "product-badges", "bulk-toggle"].includes(intent) &&
    !get("badgeId")
  )
    return "Select a badge.";
  const seen = new Set();
  for (const [k, v] of form) {
    if (
      typeof v !== "string" ||
      seen.has(k) ||
      v.length > (k === "iconDataUrl" ? 200050 : 32000)
    )
      return "Invalid form field.";
    seen.add(k);
    if (!v) continue;
    if (Object.hasOwn(allowed, k) && !allowed[k].includes(v))
      return "Invalid " + k + ".";
    if (
      ["color", "textColor", "borderColor", "gradientColorEnd"].includes(k) &&
      !/^#[0-9a-f]{6}$/i.test(v)
    )
      return "Choose a valid color.";
    if (Object.hasOwn(ranges, k)) {
      const [lo, hi] = ranges[k];
      if (
        !/^\d+(\.\d+)?$/.test(v) ||
        Number(v) < lo ||
        Number(v) > hi ||
        (!["px", "py"].includes(k) && !/^\d+$/.test(v))
      )
        return "Invalid " + k + ".";
    }
  }
  if ((get("label") || "").length > 150)
    return "Use a label of 150 characters or fewer.";
  if (stickerFor(get("iconDataUrl"))) {
    const caption = (get("label") || "").trim();
    if (get("shape") !== "SQUARE" || !caption || Array.from(caption).length > 16)
      return "Stickers require a square base and 1–16 characters.";
  }
  if (!validIcon(get("iconDataUrl")))
    return "Use a supported icon up to 150 KB.";
  if (intent === "reorder" && !["up", "down"].includes(get("direction")))
    return "Invalid direction.";
  if (
    ["bulk-toggle", "toggle"].includes(intent) &&
    !["true", "false"].includes(get("active"))
  )
    return "Choose a status.";
  if (intent === "bulk-toggle" || intent === "product-badges") {
    let ids;
    try {
      ids = JSON.parse(
        get(intent === "bulk-toggle" ? "badgeIds" : "selectedBadgeIds"),
      );
    } catch {
      return "Invalid badge list.";
    }
    if (
      !Array.isArray(ids) ||
      ids.length > 500 ||
      ids.some((id) => typeof id !== "string" || !id || id.length > 128)
    )
      return "Invalid badge list.";
  }
  if (
    intent === "product-badges" &&
    !/^[^,\s]{1,255}$/.test(get("productId") || "")
  )
    return "Enter one product ID.";
  if (intent === "update-targeting" && !get("targetType"))
    return "Choose a target.";
  const start = get("startsAt"),
    end = get("endsAt");
  if ([start, end].some((d) => d && Number.isNaN(Date.parse(d))))
    return "Invalid schedule.";
  if (start && end && Date.parse(start) >= Date.parse(end))
    return "End time must be after start time.";
  return null;
}
