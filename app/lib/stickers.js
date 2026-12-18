// Stable versioned IDs. Only the key, caption and existing badge settings are saved.
export const packs = [
  "Y2K Chrome",
  "Webcore",
  "Frutiger Aero",
  "Kawaii Pop",
  "Holographic",
];
const captions = [
  "New drop|Rare find|Limited|After dark|Hot item|One off|In stock|Drop 02|Fresh|Last call|Reissue|Exclusive",
  "Click me|Online|New file|Wishlist|Hot link|On air|Refresh|Level up|Unlocked|Incoming|Reboot|Members",
  "Pure air|Bloom|Just in|Fresh pick|Solar|Dew drop|Restore|New wave|Open sky|Daylight|Spring|Pure joy",
  "Pick me|Sugar rush|Tiny treat|Love it|Cute find|Mini drop|Sweet|Lucky|Dreamy|A gift|Berry good|Fave",
  "First press|Vault|Signed|Collector|One of one|Rare|Encore|Edition 01|Shine|Restock|Remix|Archive",
];
const inks = [
  "#7a68ff",
  "#ff72ac",
  "#66e2ff",
  "#b8ed56",
  "#ff8747",
  "#4daaff",
  "#bb8bff",
  "#ffd556",
  "#ff80e7",
  "#41e1c3",
  "#ff5568",
  "#9ba5ff",
];
export const stickers = captions.flatMap((line, p) =>
  line.split("|").map((label, i) => ({
    label,
    pack: p,
    index: i,
    key: "bb1:" + p + "-" + i,
    color: inks[(i + p * 2) % inks.length],
    textColor: ["#15142e", "#ffffff", "#053e57", "#472039", "#211b40"][p],
  })),
);
const byKey = new Map(stickers.map((item) => [item.key, item]));
export const stickerFor = (key) => byKey.get(key);
const glyphs = [
  "M24 1 29 17 46 12 34 25 46 37 29 32 24 48 19 32 2 37 14 25 2 12 19 17Z",
  "M5 26Q-1 6 22 19Q20 0 36 5Q50 10 35 24Q53 33 39 44Q24 51 24 32Q9 50 4 39Q0 32 5 26Z",
  "M5 5H32V13H42V44H5ZM28 5V17H42M12 25H34M12 32H27",
  "M24 44 5 25C-6 9 13-2 24 13C35-2 54 9 43 25Z",
  "M10 37Q1 29 17 13L19 24Q30 15 26 1Q52 22 39 38Q30 48 18 45L26 32Q15 36 15 42Z",
  "M2 26Q8 10 24 10T46 26Q37 41 24 41T2 26ZM16 25A8 8 0 1 0 32 25A8 8 0 1 0 16 25",
  "M42 18L30 18A12 12 0 1 0 35 29L45 29A22 22 0 1 1 38 8L44 2Z",
  "M26 2H44L28 19H42L12 47 20 28H6Z",
  "M7 22H13V14A12 12 0 0 1 37 14H30A5 5 0 0 0 20 14V22H41V44H7ZM23 29V37H26V29Z",
  "M3 9H45V40H3ZM3 10 24 27 45 10",
  "M24 9Q46 2 40 21Q33 46 24 46Q15 46 8 21Q2 2 24 9ZM24 10 14 2 24 6 34 2ZM16 19H18M28 22H30M21 32H23",
  "M24 2 30 17 47 18 34 29 38 46 24 36 10 46 14 29 1 18 18 17Z",
];
const clean = (s, def) => (/^#[0-9a-f]{6}$/i.test(s) ? s : def);
const xml = (s) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
function art(item, label, accent, ink) {
  const { pack: p, index: i } = item;
  const c = clean(accent, item.color),
    t = clean(ink, item.textColor);
  const words = Array.from(
    (label || item.label).trim().replace(/[\p{Cc}\uFFFE\uFFFF]/gu, " "),
  )
    .slice(0, 16)
    .join("");
  const str = xml(p < 2 ? words.toUpperCase() : words);
  const sz = Math.min(
    p === 1 ? 23 : 27,
    150 /
      Math.max(
        1,
        Array.from(p < 2 ? words.toUpperCase() : words).reduce(
          (n, l) => n + (/[MW@%]|[^ -~]/.test(l) ? 1.12 : 0.76),
          0,
        ),
      ),
  );
  const glint =
    '<path fill="#fff" d="M0-10Q1 0 9 0Q1 1 0 10Q-1 1-9 0Q-1-1 0-10"/>';
  const star = (x, y) =>
    '<g transform="translate(' + x + " " + y + ')">' + glint + "</g>";
  const metal = ["#fff", "#8da3d2", "#fefeff", "#565776", "#15152b", c, "#fff"];
  const colors = [
    metal,
    ["#30304a", "#111128"],
    ["#fcffff", "#9cffff", c, "#eaffff"],
    ["#fff5f7", "#ffe1f1"],
    ["#a4fcff", "#fce6fc", c, "#fcffc2", "#e0bcff", "#b4fdff"],
  ];
  const grad = (id, arr, xy) =>
    '<linearGradient id="' +
    id +
    '" ' +
    xy +
    ">" +
    arr
      .map(
        (col, j) =>
          '<stop offset="' +
          j / (arr.length - 1) +
          '" stop-color="' +
          col +
          '"/>',
      )
      .join("") +
    "</linearGradient>";
  const defs =
    grad("g", colors[p], p === 4 ? 'x2="1" y2=".35"' : 'x2="0" y2="1"') +
    grad("m", metal, 'x2=".16" y2="1"');
  const plate = [
    '<g transform="skewX(-12) translate(9 0)"><rect x="6" y="8" width="227" height="64" rx="30" fill="url(#m)" stroke="#141329" stroke-width="3"/><rect x="13" y="15" width="213" height="50" rx="25" fill="#f5f6ff" stroke="' +
      c +
      '" stroke-width="2"/><path d="M65 53H198" stroke="' +
      c +
      '" stroke-width="3"/></g>',
    '<path d="M6 10H234V70H6Z" fill="url(#g)" stroke="#101020" stroke-width="5"/><path d="M8 68V12H231" fill="none" stroke="' +
      c +
      '" stroke-width="4"/><path d="M62 17V63" stroke="' +
      c +
      '" stroke-dasharray="3 3"/><path d="M70 59H216" stroke="' +
      c +
      '" stroke-width="4" stroke-dasharray="5 3"/>',
    '<rect x="4" y="7" width="232" height="66" rx="33" fill="url(#g)" stroke="#106491" stroke-width="3"/><ellipse cx="119" cy="24" rx="99" ry="14" fill="white" opacity=".58"/><circle cx="36" cy="40" r="29" fill="' +
      c +
      '" stroke="white" stroke-width="2"/><circle cx="28" cy="24" r="6" fill="white" opacity=".8"/>',
    '<path d="M18 23Q20 1 47 10Q63 2 78 11Q94 3 111 11Q126 3 142 11Q160 3 176 11Q196 3 205 12Q228 8 229 27Q247 40 229 53Q226 73 205 68Q190 78 176 69Q160 77 144 69Q128 77 112 69Q96 77 80 69Q62 77 47 69Q20 78 18 57Q-5 40 18 23Z" fill="url(#g)" stroke="#58203a" stroke-width="3"/><path d="M69 58H209" stroke="' +
      c +
      '" stroke-width="3" stroke-dasharray="3 4"/>',
    '<path d="M18 6H222L236 20V60L222 74H18L4 60V20Z" fill="url(#g)" stroke="#342957" stroke-width="3"/><path d="M22 12H218L230 24V56L218 68H22L10 56V24Z" fill="none" stroke="white" stroke-width="2"/><path d="M61 14V66" stroke="#594b78" stroke-dasharray="2 4"/>',
  ][p];
  const glyph =
    p === 1 && i === 0
      ? "M5 2V40H13V33H20V42H26V48H34V40H30V33H26V27H39V22H33V17H27V12H21V7H15V2Z"
      : glyphs[i];
  const icon =
    '<g transform="translate(13 16)"><path d="' +
    glyph +
    '" fill-rule="evenodd" stroke-linejoin="round" fill="' +
    (p === 0 || p === 4 ? "url(#m)" : p === 2 ? "#fff" : c) +
    '" stroke="' +
    (p === 1 ? "#fff" : p === 2 ? "#066b89" : "#251536") +
    '" stroke-width="2.4"/>' +
    (p === 3 && [1, 3, 10, 11].includes(i)
      ? '<path stroke="#402039" stroke-width="3" stroke-linecap="round" d="M18 22v3M30 22v3M21 29q3 4 6 0"/>'
      : "") +
    "</g>";
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80"><defs>' +
    defs +
    "</defs>" +
    plate +
    icon +
    '<text x="141" y="47" text-anchor="middle" font-family="' +
    [
      "Arial, sans-serif",
      "monospace",
      "Arial, sans-serif",
      "Trebuchet MS, sans-serif",
      "Georgia, serif",
    ][p] +
    '" fill="' +
    t +
    '" font-style="' +
    (p === 0 || p === 4 ? "italic" : "normal") +
    '" font-size="' +
    sz +
    '" font-weight="900">' +
    str +
    "</text>" +
    (p === 1 ? "" : star(213, 19) + star(20, 56)) +
    "</svg>"
  );
}
export function stickerSrc(key, label, color, textColor) {
  const item = stickerFor(key);
  if (!item) return null;
  const bytes = new TextEncoder().encode(art(item, label, color, textColor));
  return "data:image/svg+xml;base64," + btoa(String.fromCharCode(...bytes));
}
