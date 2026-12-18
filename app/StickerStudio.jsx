import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { packs, stickers, stickerFor, stickerSrc } from "./lib/stickers";

export const stickerStyle = {
  background: "transparent",
  border: 0,
  padding: 0,
  borderRadius: 0,
  boxShadow: "none",
  touchAction: "none",
};
export function StickerArt({ design, label, color, textColor, size }) {
  return (
    <img
      draggable={false}
      alt={label}
      width="240"
      height="80"
      src={stickerSrc(design, label, color, textColor)}
      style={{
        display: "block",
        pointerEvents: "none",
        width: size ? size * 9 : "100%",
        ...(!size && stickerFor(design)?.kind
          ? {
              aspectRatio: "1",
              objectFit: "cover",
              maxWidth: 96,
              margin: "auto",
            }
          : {}),
        maxWidth: "100%",
        height: "auto",
      }}
    />
  );
}
StickerArt.propTypes = {
  design: PropTypes.string.isRequired,
  label: PropTypes.string,
  color: PropTypes.string,
  textColor: PropTypes.string,
  size: PropTypes.number,
};
function read(key) {
  try {
    const ids = JSON.parse(window.localStorage.getItem(key));
    return Array.isArray(ids) ? ids.filter(stickerFor) : [];
  } catch {
    return [];
  }
}
export function StickerStudio({ shop, onPick, current }) {
  const [pack, setPack] = useState(0);
  const prefix = "bb:studio:" + shop + ":";
  const [library, setLibrary] = useState({ favorites: [], recent: [] });
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    setLibrary({
      favorites: read(prefix + "favorites"),
      recent: read(prefix + "recent"),
    });
  }, [prefix]);
  function save(name, ids) {
    setLibrary((prev) => ({ ...prev, [name]: ids }));
    try {
      window.localStorage.setItem(prefix + name, JSON.stringify(ids));
    } catch {
      setTemporary(true);
    }
  }
  const items =
    typeof pack === "number"
      ? stickers.filter((s) => s.pack === pack)
      : library[pack].map(stickerFor);
  return (
    <section className="bb-window bb-studio" aria-label="Sticker Studio">
      <div className="bb-line">
        <h2>Sticker Studio</h2>
        <small>VOL. 01 / {stickers.length} DESIGNS</small>
      </div>
      <div className="bb-line bb-tabs">
        {[...packs, "Favorites", "Recent"].map((name, i) => {
          const value = i < packs.length ? i : name.toLowerCase();
          return (
            <button
              type="button"
              key={name}
              aria-pressed={pack === value}
              onClick={() => setPack(value)}
            >
              {name}
            </button>
          );
        })}
      </div>
      <div
        className="bb-grid"
        style={
          pack >= 5
            ? {
                gridTemplateColumns:
                  "repeat(auto-fit,minmax(min(100%,128px),1fr))",
              }
            : undefined
        }
      >
        {items.map((item) => {
          const liked = library.favorites.includes(item.key);
          return (
            <div key={item.key} className="bb-tile">
              <button
                type="button"
                aria-label={"Customize " + item.label}
                aria-pressed={
                  current === item.key || current === item.key + ":text"
                }
                onClick={() => {
                  if (onPick(item))
                    save(
                      "recent",
                      [
                        item.key,
                        ...library.recent.filter((id) => id !== item.key),
                      ].slice(0, 12),
                    );
                }}
              >
                <StickerArt
                  design={item.key}
                  label={item.label}
                  color={item.color}
                  textColor={item.textColor}
                />
              </button>
              <button
                type="button"
                className="bb-heart"
                aria-label={"Favorite " + item.label}
                aria-pressed={liked}
                onClick={() =>
                  save(
                    "favorites",
                    liked
                      ? library.favorites.filter((id) => id !== item.key)
                      : [item.key, ...library.favorites],
                  )
                }
              >
                {liked ? "♥" : "♡"}
              </button>
            </div>
          );
        })}
      </div>
      {!items.length && (
        <p>
          {pack === "favorites"
            ? "Tap the heart on a sticker to save it here."
            : "Select a design to start your recent list."}
        </p>
      )}
      <div className="bb-line bb-hint">
        <span>Pick a sticker to edit its text, colors and placement.</span>
        <span>
          {temporary
            ? "Saved for this session only."
            : "Favorites and recent picks stay on this device."}
        </span>
      </div>
    </section>
  );
}
StickerStudio.propTypes = {
  shop: PropTypes.string.isRequired,
  onPick: PropTypes.func.isRequired,
  current: PropTypes.string,
};
