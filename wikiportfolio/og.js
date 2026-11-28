/*
 * Social preview cards (Open Graph images).
 *
 * After each build, every article gets a 1200×630 PNG at /og/<path>.png that
 * looks like the top of a Wikipedia article: header, serif title, the lead
 * paragraph, and a small infobox with the article's image. Link previews in
 * iMessage, Slack, Discord, X, etc. show this instead of a bare photo.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const WIDTH = 1200;
const HEIGHT = 630;
const FONT_DIR = path.join(__dirname, "fonts");

const COLORS = {
  text: "#202122",
  emphasized: "#101418",
  subtle: "#54595d",
  placeholder: "#72777d",
  link: "#3366cc",
  border: "#a2a9b1",
  borderMuted: "#dadde3",
  infoboxBg: "#f8f9fa",
  headerBg: "#eaecf0",
};

let fontsCache = null;
function loadFonts() {
  if (fontsCache) return fontsCache;
  const read = (file) => fs.readFileSync(path.join(FONT_DIR, file));
  fontsCache = [
    { name: "Serif", data: read("LibertinusSerif-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Serif", data: read("LibertinusSerif-Bold.ttf"), weight: 700, style: "normal" },
    { name: "Sans", data: read("Arimo-Regular.ttf"), weight: 400, style: "normal" },
    { name: "Sans", data: read("Arimo-Bold.ttf"), weight: 700, style: "normal" },
  ];
  return fontsCache;
}

/* ---------- HTML helpers ---------- */

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " ", ndash: "–", mdash: "—", reg: "®" };
function decode(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z0-9#]+);/gi, (m, name) => (name in ENTITIES ? ENTITIES[name] : m));
}

function stripTags(html) {
  return decode(String(html).replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

function match(html, regex) {
  const m = html.match(regex);
  return m ? m[1] : "";
}

/** Split a paragraph into styled runs: plain, bold, or link. */
function paragraphRuns(html) {
  const cleaned = html
    .replace(/<sup\b[\s\S]*?<\/sup>/gi, "")
    .replace(/<br\s*\/?>/gi, " ");
  const runs = [];
  const tokenRe = /<(\/?)(b|strong|a|i|em)\b[^>]*>|([^<]+)|<[^>]*>/gi;
  let bold = 0;
  let link = 0;
  let italic = 0;
  let m;
  while ((m = tokenRe.exec(cleaned))) {
    if (m[2]) {
      const closing = m[1] === "/";
      const tag = m[2].toLowerCase();
      const delta = closing ? -1 : 1;
      if (tag === "b" || tag === "strong") bold = Math.max(0, bold + delta);
      else if (tag === "a") link = Math.max(0, link + delta);
      else italic = Math.max(0, italic + delta);
    } else if (m[3]) {
      const text = decode(m[3]).replace(/\s+/g, " ");
      if (text) runs.push({ text, bold: bold > 0, link: link > 0, italic: italic > 0 });
    }
  }
  return runs;
}

function truncateRuns(runs, maxChars) {
  const out = [];
  let used = 0;
  for (const run of runs) {
    if (used >= maxChars) break;
    let text = run.text;
    if (used + text.length > maxChars) {
      text = text.slice(0, maxChars - used).replace(/\s+\S*$/, "").replace(/[\s,;:]+$/, "") + "…";
      out.push({ ...run, text });
      break;
    }
    used += text.length;
    out.push({ ...run, text });
  }
  return out;
}

/** Pull what the card needs out of a rendered article page. */
function extractPage(html) {
  const title = stripTags(match(html, /<h1 id="firstHeading"[^>]*>([\s\S]*?)<\/h1>/));
  const siteSub = stripTags(match(html, /<div id="siteSub">([\s\S]*?)<\/div>/));
  const body = html.slice(html.indexOf('class="mw-parser-output') >= 0 ? html.indexOf('class="mw-parser-output') : 0);
  const withoutInfobox = body.replace(/<table class="infobox[\s\S]*?<\/table>/, "");
  const leadHtml = match(withoutInfobox, /<p\b[^>]*>([\s\S]*?)<\/p>/);

  const infoboxHtml = match(body, /(<table class="infobox[\s\S]*?<\/table>)/);
  let infobox = null;
  if (infoboxHtml) {
    const rows = [];
    const rowRe = /<th scope="row" class="infobox-label">([\s\S]*?)<\/th><td class="infobox-data">([\s\S]*?)<\/td>/g;
    let r;
    while ((r = rowRe.exec(infoboxHtml))) {
      const value = stripTags(r[2].replace(/<\/li>\s*<li>/g, "</li>, <li>"));
      if (value) rows.push({ label: stripTags(r[1]), value });
    }
    infobox = {
      title: stripTags(match(infoboxHtml, /class="infobox-above">([\s\S]*?)<\/th>/)) || title,
      image: decode(match(infoboxHtml, /class="infobox-image">\s*<img src="([^"]+)"/)),
      caption: stripTags(match(infoboxHtml, /class="infobox-caption">([\s\S]*?)<\/div>/)),
      rows,
    };
  }
  const leadIndex = leadHtml ? withoutInfobox.indexOf(leadHtml) : 0;
  const afterLead = withoutInfobox.slice(Math.max(0, leadIndex + leadHtml.length));
  const headings = [...afterLead.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => stripTags(m[1]))
    .filter((text) => text && !/^(Contents|References|External links|See also|Notes)$/i.test(text));
  return { title, siteSub, lead: paragraphRuns(leadHtml), infobox, nextHeading: headings[0] || "" };
}

/* ---------- Images ---------- */

const imageCache = new Map();
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml" };

async function loadImage(src, outputDir) {
  if (!src) return null;
  if (imageCache.has(src)) return imageCache.get(src);
  let result = null;
  try {
    if (/^https?:\/\//i.test(src)) {
      const response = await fetch(src, { signal: AbortSignal.timeout(10000) });
      if (response.ok) {
        const type = (response.headers.get("content-type") || "").split(";")[0].trim();
        if (/^image\/(png|jpeg|gif|svg\+xml)$/.test(type)) {
          const buffer = Buffer.from(await response.arrayBuffer());
          result = `data:${type};base64,${buffer.toString("base64")}`;
        }
      }
    } else {
      const file = path.join(outputDir, decodeURIComponent(src.split(/[?#]/)[0]));
      const type = MIME[path.extname(file).toLowerCase()];
      if (type && fs.existsSync(file)) result = `data:${type};base64,${fs.readFileSync(file).toString("base64")}`;
    }
  } catch (error) {
    result = null;
  }
  imageCache.set(src, result);
  return result;
}

/* ---------- Card layout ---------- */

const h = (type, style, children) => ({ type, props: { style, children } });
const img = (src, style) => ({ type: "img", props: { src, style } });

function wordmark(text) {
  const word = String(text).toUpperCase();
  if (word.length <= 2) return [h("span", { fontSize: 32 }, word)];
  return [
    h("span", { fontSize: 34 }, word.slice(0, 1)),
    h("span", { fontSize: 27 }, word.slice(1, -1)),
    h("span", { fontSize: 34 }, word.slice(-1)),
  ];
}

function header(site, logoSrc) {
  return h("div", {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    height: 112, padding: "0 56px", flexShrink: 0,
  }, [
    h("div", { display: "flex", alignItems: "center" }, [
      img(logoSrc, { width: 64, height: 64, marginRight: 14 }),
      h("div", { display: "flex", flexDirection: "column", fontFamily: "Serif", color: COLORS.text }, [
        h("div", { display: "flex", alignItems: "baseline", letterSpacing: 1.5, lineHeight: 1 }, wordmark(site.wordmark)),
        h("div", { display: "flex", fontSize: 17, marginTop: 5 }, site.tagline || ""),
      ]),
    ]),
    h("div", {
      display: "flex", alignItems: "center", width: 380, height: 46, padding: "0 16px",
      border: `1.5px solid ${COLORS.border}`, borderRadius: 3, color: COLORS.placeholder, fontSize: 19,
    }, [
      searchIcon(),
      h("span", {}, site.searchPlaceholder),
    ]),
  ]);
}

function searchIcon() {
  return {
    type: "svg",
    props: {
      width: 22, height: 22, viewBox: "0 0 20 20", style: { marginRight: 12 },
      children: [{ type: "path", props: { d: "M12.2 13.6a7 7 0 1 1 1.4-1.4l5.4 5.4-1.4 1.4zM3 8a5 5 0 1 0 10 0A5 5 0 0 0 3 8", fill: COLORS.placeholder } }],
    },
  };
}

function leadParagraph(runs) {
  return h("div", {
    display: "flex", flexWrap: "wrap", fontSize: 25, lineHeight: 1.55, color: COLORS.text, marginTop: 18,
  }, [
    h("div", { display: "block", lineClamp: 6 }, runs.map((run) => h("span", {
      fontWeight: run.bold ? 700 : 400,
      fontStyle: run.italic ? "italic" : "normal",
      color: run.link ? COLORS.link : COLORS.text,
    }, run.text))),
  ]);
}

function infoboxCard(infobox, imageSrc) {
  const children = [
    h("div", {
      display: "flex", justifyContent: "center", fontWeight: 700, fontSize: 24,
      padding: "6px 8px 8px", color: COLORS.text, textAlign: "center",
    }, infobox.title),
  ];
  if (imageSrc) {
    children.push(h("div", { display: "flex", justifyContent: "center", padding: "2px 0" }, [
      img(imageSrc, { width: 268, height: 268, objectFit: "cover", border: `1px solid ${COLORS.borderMuted}` }),
    ]));
    if (infobox.caption) {
      children.push(h("div", {
        display: "flex", justifyContent: "center", textAlign: "center", fontSize: 15, lineHeight: 1.35,
        color: COLORS.text, padding: "6px 10px 4px",
      }, infobox.caption.length > 70 ? infobox.caption.slice(0, 68).replace(/\s+\S*$/, "") + "…" : infobox.caption));
    }
  }
  const maxRows = imageSrc ? 2 : 8;
  for (const row of infobox.rows.slice(0, maxRows)) {
    children.push(h("div", { display: "flex", fontSize: 17, lineHeight: 1.35, padding: "5px 8px", color: COLORS.text }, [
      h("div", { display: "flex", width: 120, flexShrink: 0, fontWeight: 700, paddingRight: 10 }, row.label),
      h("div", { display: "flex", flex: 1 }, row.value.length > 46 ? row.value.slice(0, 44).replace(/[\s,]+\S*$/, "") + "…" : row.value),
    ]));
  }
  return h("div", {
    display: "flex", flexDirection: "column", width: 306, flexShrink: 0, alignSelf: "flex-start",
    border: `1.5px solid ${COLORS.border}`, backgroundColor: COLORS.infoboxBg, padding: 6, marginTop: 6,
    fontFamily: "Sans",
  }, children);
}

function leadLength(runs) {
  return runs.reduce((total, run) => total + run.text.length, 0);
}

function card(site, page, logoSrc, imageSrc) {
  const showInfobox = page.infobox && (imageSrc || page.infobox.rows.length > 0);
  const leadRuns = truncateRuns(page.lead, showInfobox ? 330 : 420);
  return h("div", {
    display: "flex", flexDirection: "column", width: WIDTH, height: HEIGHT,
    backgroundColor: "#ffffff", fontFamily: "Sans", color: COLORS.text, overflow: "hidden",
  }, [
    header(site, logoSrc),
    h("div", { display: "flex", flex: 1, padding: "4px 56px 0", overflow: "hidden" }, [
      h("div", { display: "flex", flexDirection: "column", flex: 1, minWidth: 0, paddingRight: showInfobox ? 36 : 0 }, [
        h("div", {
          display: "flex", fontFamily: "Serif", fontSize: page.title.length > 28 ? 52 : 64, lineHeight: 1.2,
          color: COLORS.emphasized, paddingBottom: 10, borderBottom: `1.5px solid ${COLORS.border}`,
        }, page.title),
        h("div", { display: "flex", fontSize: 19, color: COLORS.text, marginTop: 14 }, page.siteSub),
        leadRuns.length ? leadParagraph(leadRuns) : h("div", { display: "flex" }, []),
        page.nextHeading && leadLength(leadRuns) < (showInfobox ? 220 : 300)
          ? h("div", {
            display: "flex", fontFamily: "Serif", fontSize: 36, lineHeight: 1.3, color: COLORS.emphasized,
            marginTop: 26, paddingBottom: 4, borderBottom: `1.5px solid ${COLORS.border}`,
          }, page.nextHeading)
          : h("div", { display: "flex" }, []),
      ]),
      showInfobox ? infoboxCard(page.infobox, imageSrc) : h("div", { display: "flex" }, []),
    ]),
  ]);
}

/* ---------- Public API ---------- */

function ogImagePath(url) {
  const clean = String(url || "/").replace(/^\/+|\/+$/g, "").replace(/\.html$/, "");
  return `/og/${clean || "index"}.png`;
}

const renderCache = new Map();

async function generate({ site, results, outputDir, logoFile }) {
  if (!site.features.ogImages) return 0;
  const satori = (await import("satori")).default;
  const { Resvg } = require("@resvg/resvg-js");
  const fonts = loadFonts();

  const logoPath = site.logo ? null : logoFile;
  const logoSrc = site.logo
    ? await loadImage(site.logo, outputDir)
    : `data:image/svg+xml;base64,${fs.readFileSync(logoPath).toString("base64")}`;

  let written = 0;
  for (const result of results) {
    if (!result.outputPath || !result.outputPath.endsWith(".html") || !result.url) continue;
    if (/\/404\.html$/.test(result.outputPath)) continue;
    const page = extractPage(result.content);
    if (!page.title) continue;

    const imageSrc = page.infobox ? await loadImage(page.infobox.image, outputDir) : null;
    const key = crypto.createHash("sha1")
      .update(JSON.stringify([site.wordmark, site.tagline, site.searchPlaceholder, page, (imageSrc || "").length, (logoSrc || "").length]))
      .digest("hex");

    let png = renderCache.get(key);
    if (!png) {
      const tree = card(site, page, logoSrc, imageSrc);
      const svg = await satori(tree, { width: WIDTH, height: HEIGHT, fonts });
      png = new Resvg(svg, { fitTo: { mode: "width", value: WIDTH }, font: { loadSystemFonts: false } }).render().asPng();
      renderCache.set(key, png);
    }

    const file = path.join(outputDir, ogImagePath(result.url));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, png);
    written++;
  }
  return written;
}

module.exports = { generate, ogImagePath, extractPage };
