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
const { unescapeAll: decode } = require("markdown-it")().utils;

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

function stripTags(html) {
  return decode(String(html).replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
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

/** Cut text to at most `max` characters at a word boundary, ending in "…". */
function ellipsize(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, "").replace(/[\s,;:]+$/, "") + "…";
}

function truncateRuns(runs, maxChars) {
  const out = [];
  let used = 0;
  for (const run of runs) {
    if (used >= maxChars) break;
    const text = ellipsize(run.text, maxChars - used);
    out.push({ ...run, text });
    if (text !== run.text) break;
    used += text.length;
  }
  return out;
}

const BOILERPLATE_HEADINGS = /^(Contents|References|External links|See also|Notes)$/i;

/**
 * What a page's card shows: the title and infobox from its front matter, and
 * the first paragraph and following section heading from its rendered content.
 * `renderInline` renders Markdown inline (infobox values and captions accept Markdown).
 */
function pageCard({ fullTitle, title, infobox, content }, renderInline) {
  const html = String(content ?? "");
  const lead = html.match(/<p\b[^>]*>([\s\S]*?)<\/p>/);
  const afterLead = lead ? html.slice(lead.index + lead[0].length) : html;
  const nextHeading = [...afterLead.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)]
    .map((m) => stripTags(m[1]))
    .find((text) => text && !BOILERPLATE_HEADINGS.test(text));
  // List items (e.g. a plainlist in an infobox value) and line breaks become ", ".
  const plain = (markdown) => stripTags(
    renderInline(String(markdown ?? ""))
      .replace(/<\/li>\s*<li\b[^>]*>/gi, ", ")
      .replace(/<br\s*\/?>/gi, ", ")
  );

  let box = null;
  if (infobox) {
    const rows = (infobox.rows || [])
      .map((row) => (Array.isArray(row) ? { label: row[0], value: row[1] } : row || {}))
      .filter((row) => row.label && row.value !== undefined && !row.header)
      .map((row) => ({ label: stripTags(row.label), value: plain(row.value) }))
      .filter((row) => row.value);
    box = {
      title: stripTags(infobox.title || title),
      image: infobox.image || "",
      caption: infobox.caption ? plain(infobox.caption) : "",
      rows,
    };
  }
  return {
    title: stripTags(fullTitle),
    lead: paragraphRuns(lead ? lead[1] : ""),
    infobox: box,
    nextHeading: nextHeading || "",
  };
}

/* ---------- Images ---------- */

// src -> Promise<data URI | null>, pruned to the images used by the latest build
let imageCache = new Map();
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml" };

function loadImage(src, outputDir, used) {
  if (!src) return null;
  if (!imageCache.has(src)) imageCache.set(src, readImage(src, outputDir));
  used.set(src, imageCache.get(src));
  return imageCache.get(src);
}

async function readImage(src, outputDir) {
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
  return result;
}

/* ---------- Card layout ---------- */

const h = (type, style, children) => ({ type, props: { style, children } });
const img = (src, style) => ({ type: "img", props: { src, style } });

function wordmark(site) {
  const parts = site.wordmarkParts;
  if (!parts) return [h("span", { fontSize: 32 }, String(site.wordmark).toUpperCase())];
  return [
    h("span", { fontSize: 34 }, parts.first.toUpperCase()),
    h("span", { fontSize: 27 }, parts.middle.toUpperCase()),
    h("span", { fontSize: 34 }, parts.last.toUpperCase()),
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
        h("div", { display: "flex", alignItems: "baseline", letterSpacing: 1.5, lineHeight: 1 }, wordmark(site)),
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
      }, ellipsize(infobox.caption, 70)));
    }
  }
  const maxRows = imageSrc ? 2 : 8;
  for (const row of infobox.rows.slice(0, maxRows)) {
    children.push(h("div", { display: "flex", fontSize: 17, lineHeight: 1.35, padding: "5px 8px", color: COLORS.text }, [
      h("div", { display: "flex", width: 120, flexShrink: 0, fontWeight: 700, paddingRight: 10 }, row.label),
      h("div", { display: "flex", flex: 1 }, ellipsize(row.value, 46)),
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

function cardTree(site, page, logoSrc, imageSrc) {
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
        h("div", { display: "flex", fontSize: 19, color: COLORS.text, marginTop: 14 }, site.siteSub),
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

// Changing the card layout, fonts or renderer invalidates every cached card
let layoutVersion = null;
function cardLayoutVersion() {
  if (!layoutVersion) {
    const hash = crypto.createHash("sha1").update(fs.readFileSync(__filename));
    for (const name of ["satori", "@resvg/resvg-js"]) hash.update(require(`${name}/package.json`).version);
    for (const font of loadFonts()) hash.update(font.data);
    layoutVersion = hash.digest("hex");
  }
  return layoutVersion;
}

const sha1 = (value) => crypto.createHash("sha1").update(value || "").digest("hex");

let renderer = null;
async function loadRenderer() {
  if (!renderer) {
    const satori = (await import("satori")).default;
    const { Resvg } = require("@resvg/resvg-js");
    renderer = async (tree) => {
      const svg = await satori(tree, { width: WIDTH, height: HEIGHT, fonts: loadFonts() });
      return new Resvg(svg, { fitTo: { mode: "width", value: WIDTH }, font: { loadSystemFonts: false } }).render().asPng();
    };
  }
  return renderer;
}

/**
 * Write a PNG for every registered card. Cards are cached on disk in `cacheDir`
 * by their content, so unchanged pages are copied instead of re-rendered
 * (Cloudflare Pages keeps `.cache` between Eleventy builds).
 */
async function generate({ site, cards, outputDir, cacheDir, logoFile, pruneCache = true }) {
  if (!site.features.ogImages || !cards.size) return 0;
  const entries = [...cards];

  const usedImages = new Map();
  const [logoSrc, ...imageSrcs] = await Promise.all([
    site.logo ? loadImage(site.logo, outputDir, usedImages) : `data:image/svg+xml;base64,${fs.readFileSync(logoFile).toString("base64")}`,
    ...entries.map(([, card]) => (card.infobox ? loadImage(card.infobox.image, outputDir, usedImages) : null)),
  ]);
  imageCache = usedImages;

  await fs.promises.mkdir(cacheDir, { recursive: true });
  const keep = new Set();
  const logoHash = sha1(logoSrc);
  for (const [i, [url, card]] of entries.entries()) {
    const imageSrc = imageSrcs[i];
    const key = sha1(JSON.stringify([
      cardLayoutVersion(), site.wordmark, site.tagline, site.siteSub, site.searchPlaceholder, card, sha1(imageSrc), logoHash,
    ]));
    const cached = path.join(cacheDir, `${key}.png`);
    keep.add(`${key}.png`);
    if (!fs.existsSync(cached)) {
      const render = await loadRenderer();
      await fs.promises.writeFile(cached, await render(cardTree(site, card, logoSrc, imageSrc)));
    }
    const file = path.join(outputDir, ogImagePath(url));
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    await fs.promises.copyFile(cached, file);
  }

  // Forget cards no page uses any more
  if (pruneCache) {
    for (const name of await fs.promises.readdir(cacheDir)) {
      if (name.endsWith(".png") && !keep.has(name)) await fs.promises.rm(path.join(cacheDir, name), { force: true });
    }
  }
  return entries.length;
}

module.exports = { generate, ogImagePath, pageCard };
