import { stickerSrc } from "../lib/stickers";
// Storefront data is served through the signed Shopify storefront proxy.
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { validIcon } from "../lib/badge-input";

// Bound memory and traffic independently of a visitor-supplied IP header.
const windows = new Map();
function overLimit(shop, now = Date.now()) {
  const current = windows.get(shop);
  if (current && now < current.until) return ++current.count > 1200;
  if (windows.size >= 10000) windows.delete(windows.keys().next().value);
  windows.set(shop, { count: 1, until: now + 60000 });
  return false;
}

export async function loader({ request }) {
  const { session } = await authenticate.public.appProxy(request);
  if (!session) return Response.json([], { status: 403 });
  const shop = session.shop;
  if (overLimit(shop))
    return Response.json([], { status: 429, headers: { "Retry-After": "60" } });
  const shopRecord = await db.shop.findUnique({
    where: { shopDomain: shop },
    include: {
      badges: {
        where: { active: true },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      },
    },
  });

  if (!shopRecord) {
    return Response.json([]);
  }

  // Filter out badges outside their scheduled window
  const now = new Date();
  const activeBadges = shopRecord.badges.filter((b) => {
    if (!["SPECIFIC", "ALL", "COLLECTION"].includes(b.targetType)) return false;
    if (
      (b.targetType === "COLLECTION" || b.type === "LOW_STOCK") &&
      !b.syncedTargetIds
    )
      return false;
    if (b.targetType === "SPECIFIC" && !b.targetIds) return false;
    if (b.startsAt && new Date(b.startsAt) > now) return false;
    if (b.endsAt && new Date(b.endsAt) <= now) return false;
    return true;
  });

  // Preserve saved designs after downgrade while limiting visible badges.
  const visible = shopRecord.plan === "FREE" ? activeBadges.slice(0, 3) : activeBadges;
  const badges = visible.map((b) => {
    const art = stickerSrc(b.iconDataUrl, b.label, b.color, b.textColor);
    // Collection badges use syncedTargetIds as their effective product list
    const isCollection = b.targetType === "COLLECTION";
    const isLowStock = b.type === "LOW_STOCK";
    return {
      id: b.id,
      type: b.type,
      label: b.label,
      color: b.color,
      textColor: b.textColor,
      shape: b.shape,
      size: b.size,
      edgeStyle: b.edgeStyle,
      positionX: b.positionX,
      positionY: b.positionY,
      position: b.position,
      gradientEnabled: b.gradientEnabled,
      gradientColorEnd: b.gradientColorEnd,
      gradientDirection: b.gradientDirection,
      hoverOnly: b.hoverOnly,
      hoverDuration: b.hoverDuration,
      slideIn: b.slideIn,
      slideFrom: b.slideFrom,
      scrollingEnabled: b.scrollingEnabled,
      scrollSpeed: b.scrollSpeed,

      iconDataUrl: art || (validIcon(b.iconDataUrl) ? b.iconDataUrl : null),
      ...(art ? { sticker: true } : {}),
      fontFamily: b.fontFamily,
      textTransform: b.textTransform,
      borderWidth: b.borderWidth,
      borderColor: b.borderColor,
      shadowStyle: b.shadowStyle,
      animEffect: b.animEffect,
      showCountdown: !!b.showCountdown,
      endsAt: b.endsAt ? b.endsAt.toISOString() : null,
      // COLLECTION and LOW_STOCK badges are converted to SPECIFIC with their
      // resolved product list so the storefront JS only needs one matching path.
      targetType: isLowStock || isCollection ? "SPECIFIC" : b.targetType,
      targetIds:
        isLowStock || isCollection
          ? b.syncedTargetIds
          : b.targetType === "SPECIFIC"
            ? b.targetIds
            : null,
      priority: b.priority,
    };
  });

  return Response.json(badges, {
    headers: { "Cache-Control": "private, max-age=30" },
  });
}
