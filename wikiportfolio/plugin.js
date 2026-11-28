/*
 * Wikiportfolio — an Eleventy plugin that turns a folder of Markdown
 * articles into a portfolio that looks like a Wikipedia (Vector 2022) site.
 *
 * Framework code: forks should not need to edit anything in this folder.
 * Configure the site in /wikiportfolio.config.json and write articles in /content.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const markdownIt = require("markdown-it");
const markdownItFootnote = require("markdown-it-footnote");
const og = require("./og");

const FRAMEWORK_DIR = __dirname;

/* ---------- Configuration ---------- */

const DEFAULTS = {
  name: "Wikiportfolio",
  wordmark: null,
  tagline: "The Free Portfolio",
  siteSub: null,
  url: "",
  language: "en",
  description: "",
  logo: null,
  favicon: null,
  repository: { url: "", branch: "main" },
  features: {
    tabs: false,
    languages: false,
    editLinks: false,
    appearance: true,
    search: true,
    toc: true,
    ogImages: true,
  },
  talkPage: "/talk/",
  searchPlaceholder: null,
  headerLinks: [],
  userMenu: [],
  mainMenu: [
    {
      heading: "Navigation",
      items: [
        { text: "Main page", url: "/" },
        { text: "Random article", action: "random" },
        { text: "Talk", url: "/talk/" },
      ],
    },
  ],
  footer: {
    license: { text: "MIT License", url: "" },
    text: "",
    links: [],
    badges: [],
  },
};

function isPlainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value);
}

function deepMerge(base, override) {
  if (!isPlainObject(override)) return override === undefined ? base : override;
  const out = { ...base };
  for (const key of Object.keys(override)) {
    out[key] = isPlainObject(base[key]) ? deepMerge(base[key], override[key]) : override[key];
  }
  return out;
}

function readConfig(configPath) {
  let user = {};
  if (fs.existsSync(configPath)) {
    try {
      user = JSON.parse(fs.readFileSync(configPath, "utf8"));
    } catch (error) {
      throw new Error(`Wikiportfolio: could not parse ${configPath}: ${error.message}`);
    }
  }
  const site = deepMerge(DEFAULTS, user);
  site.wordmark = site.wordmark || site.name;
  site.siteSub = site.siteSub || `From ${site.name}, ${String(site.tagline).toLowerCase()}`;
  site.searchPlaceholder = site.searchPlaceholder || `Search ${site.name}`;
  site.repository.url = String(site.repository.url || "").replace(/\/+$/, "");
  // Preview deployments use their own address for absolute URLs (social cards).
  // WIKIPORTFOLIO_URL overrides everything; on Cloudflare Pages, non-production
  // branches use the deployment's own URL.
  const env = process.env;
  if (env.WIKIPORTFOLIO_URL) {
    site.url = env.WIKIPORTFOLIO_URL;
  } else if (env.CF_PAGES === "1" && env.CF_PAGES_URL && env.CF_PAGES_BRANCH && env.CF_PAGES_BRANCH !== site.repository.branch) {
    site.url = env.CF_PAGES_URL;
  }
  site.url = String(site.url || "").replace(/\/+$/, "");
  site.footer.badges = [
    ...(site.footer.badges || []),
    { label: "Powered by", name: "Wikiportfolio", url: "https://github.com/cobredev/wikiportfolio", icon: "wiki" },
  ];
  return site;
}

/* ---------- Helpers ---------- */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

/** Wikipedia-style anchor: spaces become underscores, punctuation mostly kept. */
function anchor(text) {
  return String(text)
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{N}_\-.:()']/gu, "");
}

const lastModifiedCache = new Map();
function lastModified(inputPath) {
  if (!inputPath) return new Date();
  if (lastModifiedCache.has(inputPath)) return lastModifiedCache.get(inputPath);
  let date = null;
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cI", "--", inputPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (out) date = new Date(out);
  } catch (error) { /* not a git checkout */ }
  if (!date) {
    try { date = fs.statSync(inputPath).mtime; } catch (error) { date = new Date(); }
  }
  lastModifiedCache.set(inputPath, date);
  return date;
}

/* ---------- Markdown ---------- */

function createMarkdown(getSite) {
  const md = markdownIt({ html: true, linkify: false, typographer: false }).use(markdownItFootnote);

  // Heading ids (Wikipedia style)
  md.core.ruler.push("wikiportfolio_heading_ids", (state) => {
    const used = new Set();
    state.tokens.forEach((token, i) => {
      if (token.type !== "heading_open" || token.attrGet("id")) return;
      const inline = state.tokens[i + 1];
      const text = inline && inline.children
        ? inline.children.filter((t) => t.type === "text" || t.type === "code_inline").map((t) => t.content).join("")
        : "";
      let id = anchor(text) || "section";
      let n = 2;
      while (used.has(id)) id = `${anchor(text)}_${n++}`;
      used.add(id);
      token.attrSet("id", id);
    });
  });

  // Markdown tables become wikitables
  md.renderer.rules.table_open = () => '<div class="table-scroll"><table class="wikitable">\n';
  md.renderer.rules.table_close = () => "</table></div>\n";

  // Absolute links get the external-link arrow (Wikipedia links excepted)
  const defaultLinkOpen = md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const href = token.attrGet("href") || "";
    const siteUrl = (getSite().url || "").replace(/\/+$/, "");
    const isExternal = /^https?:\/\//i.test(href) && !(siteUrl && href.startsWith(siteUrl)) && !/^https?:\/\/[a-z-]+\.wikipedia\.org\//i.test(href);
    if (isExternal && !token.attrGet("class")) token.attrSet("class", "external");
    return defaultLinkOpen(tokens, idx, options, env, self);
  };

  // Footnotes render as Wikipedia citations
  const r = md.renderer.rules;
  r.footnote_caption = (tokens, idx) => `[${Number(tokens[idx].meta.id + 1)}]`;
  r.footnote_ref = (tokens, idx, options, env, slf) => {
    const id = Number(tokens[idx].meta.id + 1);
    const sub = tokens[idx].meta.subId;
    return `<sup id="cite_ref-${id}-${sub}" class="reference"><a href="#cite_note-${id}">[${id}]</a></sup>`;
  };
  r.footnote_block_open = () => '<!--wp-reflist-start--><div class="reflist"><ol class="references">\n';
  r.footnote_block_close = () => "</ol></div><!--wp-reflist-end-->\n";
  r.footnote_open = (tokens, idx, options, env) => {
    const rawId = tokens[idx].meta.id;
    const id = Number(rawId + 1);
    const count = (env.footnotes && env.footnotes.list[rawId] && env.footnotes.list[rawId].count) || 1;
    let back;
    if (count <= 1) {
      back = `<a href="#cite_ref-${id}-0" title="Jump up">^</a>`;
    } else {
      back = "^ " + Array.from({ length: count }, (_, k) =>
        `<a href="#cite_ref-${id}-${k}"><sup><i><b>${String.fromCharCode(97 + k)}</b></i></sup></a>`
      ).join(" ");
    }
    return `<li id="cite_note-${id}"><span class="mw-cite-backlink">${back}</span> <span class="reference-text">`;
  };
  r.footnote_close = () => "</span></li>\n";
  r.footnote_anchor = () => "";

  return md;
}

/* ---------- Plugin ---------- */

module.exports = function wikiportfolio(eleventyConfig, options = {}) {
  const configPath = path.resolve(options.config || "wikiportfolio.config.json");
  let site = readConfig(configPath);
  const getSite = () => site;

  eleventyConfig.addWatchTarget(configPath);
  eleventyConfig.on("eleventy.before", () => {
    site = readConfig(configPath);
    lastModifiedCache.clear();
  });
  eleventyConfig.addGlobalData("site", () => site);
  eleventyConfig.addGlobalData("layout", "article");

  const md = createMarkdown(getSite);
  eleventyConfig.setLibrary("md", md);

  // Framework assets, user assets, and files served from the site root
  eleventyConfig.addPassthroughCopy({ [path.relative(process.cwd(), path.join(FRAMEWORK_DIR, "assets"))]: "wikiportfolio" });
  eleventyConfig.addPassthroughCopy({ "content/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "content/public": "/" });

  /* Filters */
  eleventyConfig.addFilter("lastModified", lastModified);
  eleventyConfig.addFilter("ogImagePath", og.ogImagePath);

  // Social preview cards, rendered after the pages are written
  eleventyConfig.on("eleventy.after", async ({ results, dir }) => {
    const outputDir = path.resolve(dir.output || "_site");
    const count = await og.generate({
      site,
      results: results || [],
      outputDir,
      logoFile: path.join(FRAMEWORK_DIR, "assets", "favicon.svg"),
    });
    if (count) console.log(`[wikiportfolio] Wrote ${count} preview card${count === 1 ? "" : "s"}`);
  });
  eleventyConfig.addFilter("wikiAnchor", anchor);
  eleventyConfig.addFilter("markdownInline", (value) => md.renderInline(String(value ?? "")));
  eleventyConfig.addFilter("stripTags", (value) => String(value ?? "").replace(/<[^>]*>/g, ""));

  /* Shortcodes */
  eleventyConfig.addShortcode("cn", () =>
    '<sup class="noprint Inline-Template">[<i><a href="https://en.wikipedia.org/wiki/Wikipedia:Citation_needed" title="Wikipedia:Citation needed">citation needed</a></i>]</sup>'
  );

  eleventyConfig.addShortcode("main", (url, title) =>
    `<div role="note" class="hatnote">Main article: <a href="${escapeHtml(url)}">${escapeHtml(title || url)}</a></div>`
  );

  eleventyConfig.addPairedShortcode("hatnote", (content) =>
    `<div role="note" class="hatnote">${md.renderInline(content.trim())}</div>`
  );

  eleventyConfig.addShortcode("references", () => "<!--wp-references-->");

  eleventyConfig.addShortcode("citeweb", (url, title, website, date, accessed) => {
    let out = `<cite><a class="external" href="${escapeHtml(url)}">"${escapeHtml(title)}"</a>.`;
    if (website) out += ` <i>${escapeHtml(website)}</i>.`;
    if (date) out += ` ${escapeHtml(date)}.`;
    if (accessed) out += ` Retrieved ${escapeHtml(accessed)}.`;
    return out + "</cite>";
  });

  eleventyConfig.addShortcode("thumb", (src, caption = "", align = "right", width = 220) =>
    `<figure class="thumb-${align === "left" ? "left" : "right"}"><img src="${escapeHtml(src)}" alt="${escapeHtml(caption.replace(/<[^>]*>/g, ""))}" width="${Number(width) || 220}" loading="lazy" decoding="async">` +
    (caption ? `<figcaption>${md.renderInline(caption)}</figcaption>` : "") + "</figure>"
  );

  // {% gallery %} image | caption | optional link (one per line) {% endgallery %}
  eleventyConfig.addPairedShortcode("gallery", (content) => {
    const items = content.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const [src, caption = "", link = ""] = line.split("|").map((part) => part.trim());
      const href = link || src;
      return `<li class="gallerybox"><a class="gallery-thumb" href="${escapeHtml(href)}"><img src="${escapeHtml(src)}" alt="${escapeHtml(caption.replace(/[*_`[\]]/g, ""))}" loading="lazy" decoding="async"></a>` +
        (caption ? `<div class="gallerytext">${md.renderInline(caption)}</div>` : "") + "</li>";
    });
    return `<ul class="gallery">${items.join("")}</ul>`;
  });

  /* Collections */
  eleventyConfig.addCollection("wikiArticles", (api) =>
    api.getAll()
      .filter((item) => item.data.title && item.url && !item.data.excludeFromSearch)
      .sort((a, b) => String(a.data.title).localeCompare(String(b.data.title)))
  );

  eleventyConfig.addCollection("wikiCategories", (api) => {
    const slugify = eleventyConfig.getFilter("slugify");
    const map = new Map();
    for (const item of api.getAll()) {
      const categories = item.data.categories;
      if (!Array.isArray(categories) || !item.url) continue;
      for (const name of categories) {
        if (!map.has(name)) map.set(name, { name, slug: slugify(name), pages: [] });
        map.get(name).pages.push(item);
      }
    }
    return [...map.values()]
      .map((category) => ({
        ...category,
        pages: category.pages.sort((a, b) => String(a.data.title).localeCompare(String(b.data.title))),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  /* Generated pages: category pages and the search index */
  const readTemplate = (name) => fs.readFileSync(path.join(FRAMEWORK_DIR, "templates", name), "utf8");
  eleventyConfig.addTemplate("wikiportfolio-category.liquid", readTemplate("category.liquid"));
  eleventyConfig.addTemplate("wikiportfolio-categories.liquid", readTemplate("categories.liquid"));
  eleventyConfig.addTemplate("wikiportfolio-search-index.liquid", readTemplate("search-index.liquid"));

  /* Move the reference list to {% references %}, or give it a heading */
  eleventyConfig.addTransform("wikiportfolio-references", function (content) {
    const outputPath = this.page && this.page.outputPath;
    if (!outputPath || !outputPath.endsWith(".html")) return content;
    const start = content.indexOf("<!--wp-reflist-start-->");
    if (start === -1) return content.replace("<!--wp-references-->", "");
    const endMarker = "<!--wp-reflist-end-->";
    const end = content.indexOf(endMarker, start) + endMarker.length;
    const list = content.slice(start, end);
    if (content.includes("<!--wp-references-->")) {
      content = content.slice(0, start) + content.slice(end);
      return content.replace("<!--wp-references-->", list);
    }
    return content.slice(0, start) + '<h2 id="References">References</h2>' + list + content.slice(end);
  });
};

module.exports.readConfig = readConfig;
