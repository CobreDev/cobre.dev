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
  // Wikipedia-style wordmark: first and last letters are enlarged
  const wm = String(site.wordmark);
  site.wordmarkParts = wm.length > 2 ? { first: wm.slice(0, 1), middle: wm.slice(1, -1), last: wm.slice(-1) } : null;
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

// Escapes & < > " (every use is text or a double-quoted attribute)
const { escapeHtml: escapeString, unescapeAll } = markdownIt().utils;
const escapeHtml = (value) => escapeString(String(value ?? ""));

/** "Namespace:Title", or just the title. */
function fullTitle(data) {
  return data.namespace ? `${data.namespace}:${data.title}` : data.title;
}

/** Plain text of a heading's inline token (text and code spans). */
function inlineText(inline) {
  return inline && inline.children
    ? inline.children.filter((t) => t.type === "text" || t.type === "code_inline").map((t) => t.content).join("")
    : "";
}

/**
 * Table of contents from rendered HTML: every h2/h3 with an id, with h3s nested
 * under the h2 before them (an h3 before any h2 stays at the top level).
 */
function tableOfContents(html) {
  const headings = [];
  let section = null;
  for (const m of String(html ?? "").matchAll(/<h([23])\b[^>]*?\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)) {
    const item = { id: m[2], text: stripTags(m[3]).trim(), level: m[1] === "2" ? 1 : 2, children: [] };
    if (m[1] === "2" || !section) headings.push(item);
    else section.children.push(item);
    if (m[1] === "2") section = item;
  }
  return headings;
}

function stripTags(value) {
  return String(value ?? "").replace(/<[^>]*>/g, "");
}

function byTitle(a, b) {
  return String(a.data.title).localeCompare(String(b.data.title));
}

/** Wikipedia-style anchor: spaces become underscores, punctuation mostly kept. */
function anchor(text) {
  return String(text)
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{N}_\-.:()']/gu, "");
}

/** Last commit date of every file in the repository, from a single `git log`. */
let commitDates = null;
function readCommitDates() {
  const dates = new Map();
  try {
    const git = (args) => execFileSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 256 * 1024 * 1024,
    });
    const top = git(["rev-parse", "--show-toplevel"]).trim();
    let date = null;
    for (const line of git(["-C", top, "-c", "core.quotepath=off", "log", "--format=%x00%cI", "--name-only"]).split("\n")) {
      if (line.startsWith("\0")) date = new Date(line.slice(1));
      else if (line) {
        const file = path.join(top, line);
        if (!dates.has(file)) dates.set(file, date);
      }
    }
  } catch (error) { /* not a git checkout */ }
  return dates;
}

function lastModified(inputPath) {
  if (!inputPath) return new Date();
  commitDates = commitDates || readCommitDates();
  const date = commitDates.get(path.resolve(inputPath));
  if (date) return date;
  try { return fs.statSync(inputPath).mtime; } catch (error) { return new Date(); }
}

/* ---------- Markdown ---------- */

const REFERENCES_MARKER = "<!--wp-references-->";

// An <h2>/<h3> in raw HTML; group 1 is set when it already has a .mw-heading wrapper
const HTML_SECTION_HEADING = /(<div class="mw-heading[^"]*">\s*)?<h([23])(\s[^>]*)?>([\s\S]*?)<\/h\2>/gi;

/** GitHub edit link for the page being rendered, when edit links are on. */
function sectionEditUrl(site, env) {
  const inputPath = env && env.page && env.page.inputPath;
  if (!site.features.editLinks || !site.repository.url || !inputPath) return null;
  return `${site.repository.url}/edit/${site.repository.branch}/${inputPath.replace(/^\.\//, "")}`;
}

function createMarkdown(getSite) {
  const md = markdownIt({ html: true, linkify: false, typographer: false }).use(markdownItFootnote);

  // The reference list goes where {% references %} is, or under a new
  // "References" heading at the end. Runs after markdown-it-footnote's footnote_tail.
  md.core.ruler.push("wikiportfolio_references", (state) => {
    const tokens = state.tokens;
    const marker = tokens.findIndex((t) => t.type === "html_block" && t.content.trim() === REFERENCES_MARKER);
    const start = tokens.findIndex((t) => t.type === "footnote_block_open");
    if (start === -1) {
      if (marker !== -1) tokens.splice(marker, 1);
      return;
    }
    const end = tokens.findIndex((t) => t.type === "footnote_block_close");
    const list = tokens.splice(start, end - start + 1);
    if (marker !== -1) {
      tokens.splice(marker, 1, ...list);
      return;
    }
    const open = new state.Token("heading_open", "h2", 1);
    open.markup = "##";
    open.block = true;
    const inline = new state.Token("inline", "", 0);
    inline.content = "References";
    inline.children = [Object.assign(new state.Token("text", "", 0), { content: "References" })];
    const close = new state.Token("heading_close", "h2", -1);
    close.markup = "##";
    close.block = true;
    tokens.push(open, inline, close, ...list);
  });

  const editSection = (env, text) => {
    const editUrl = sectionEditUrl(getSite(), env);
    return editUrl
      ? `<span class="mw-editsection"><span class="mw-editsection-bracket">[</span><a href="${escapeHtml(editUrl)}" title="Edit section: ${escapeHtml(text)}">edit</a><span class="mw-editsection-bracket">]</span></span>`
      : "";
  };

  // Heading ids (Wikipedia style), unique per page. Section headings written as
  // raw HTML get the same id, wrapper and [edit] link as Markdown ones.
  md.core.ruler.push("wikiportfolio_heading_ids", (state) => {
    const used = new Set();
    const uniqueId = (text) => {
      const base = anchor(text) || "section";
      let id = base;
      let n = 2;
      while (used.has(id)) id = `${base}_${n++}`;
      used.add(id);
      return id;
    };
    state.tokens.forEach((token, i) => {
      if (token.type === "heading_open") {
        if (token.attrGet("id")) used.add(token.attrGet("id"));
        else token.attrSet("id", uniqueId(inlineText(state.tokens[i + 1])));
      } else if (token.type === "html_block") {
        token.content = token.content.replace(HTML_SECTION_HEADING, (match, wrapper, level, attrs = "", inner) => {
          const text = unescapeAll(stripTags(inner)).trim();
          const idMatch = attrs.match(/\sid="([^"]*)"/);
          if (idMatch) used.add(idMatch[1]);
          const tag = `<h${level}${idMatch ? "" : ` id="${escapeHtml(uniqueId(text))}"`}${attrs}>${inner}</h${level}>`;
          if (wrapper) return wrapper + tag; // the author wrote the wrapper (and any [edit] link)
          const edit = /\sdata-noedit\b/.test(attrs) ? "" : editSection(state.env, text);
          return `<div class="mw-heading mw-heading${level}">${tag}${edit}</div>`;
        });
      }
    });
  });

  // Section headings (h2, h3) get the Vector wrapper and an optional [edit] link
  const isSection = (token) => token.tag === "h2" || token.tag === "h3";
  md.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
    const open = self.renderToken(tokens, idx, options);
    return isSection(tokens[idx]) ? `<div class="mw-heading mw-heading${tokens[idx].tag[1]}">${open}` : open;
  };
  md.renderer.rules.heading_close = (tokens, idx, options, env, self) => {
    const close = self.renderToken(tokens, idx, options);
    if (!isSection(tokens[idx])) return close;
    return `${close.trimEnd()}${editSection(env, inlineText(tokens[idx - 1]))}</div>\n`;
  };

  // Markdown tables become wikitables
  md.renderer.rules.table_open = () => '<div class="table-scroll"><table class="wikitable">\n';
  md.renderer.rules.table_close = () => "</table></div>\n";

  // Absolute links get the external-link arrow (Wikipedia links excepted)
  const defaultLinkOpen = md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const href = token.attrGet("href") || "";
    const siteUrl = getSite().url;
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
  r.footnote_block_open = () => '<div class="reflist"><ol class="references">\n';
  r.footnote_block_close = () => "</ol></div>\n";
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
  // Preview cards registered by the pages' <head> during this build: url -> card data
  const ogCards = new Map();
  eleventyConfig.on("eleventy.before", () => {
    site = readConfig(configPath);
    commitDates = null;
    ogCards.clear();
  });
  eleventyConfig.addGlobalData("site", () => site);
  eleventyConfig.addGlobalData("layout", "article");
  eleventyConfig.addGlobalData("eleventyComputed", { fullTitle });

  const md = createMarkdown(getSite);
  eleventyConfig.setLibrary("md", md);

  // Framework assets, user assets, and files served from the site root
  eleventyConfig.addPassthroughCopy({ [path.relative(process.cwd(), path.join(FRAMEWORK_DIR, "assets"))]: "wikiportfolio" });
  eleventyConfig.addPassthroughCopy({ "content/assets": "assets" });
  eleventyConfig.addPassthroughCopy({ "content/public": "/" });

  /* Filters */
  eleventyConfig.addFilter("lastModified", lastModified);
  eleventyConfig.addFilter("wikiToc", tableOfContents);

  // {{ page.url | ogImage: fullTitle, title, infobox, content }} registers the
  // page's preview card and returns its path; the PNGs are rendered after the build.
  eleventyConfig.addFilter("ogImage", (url, fullTitle, title, infobox, content) => {
    ogCards.set(url, og.pageCard({ fullTitle, title, infobox, content }, (text) => md.renderInline(text)));
    return og.ogImagePath(url);
  });
  eleventyConfig.on("eleventy.after", async ({ directories, outputMode, incremental }) => {
    if (outputMode && outputMode !== "fs") return;
    const count = await og.generate({
      site,
      // An incremental build only re-renders changed pages, so the others' cached cards are still needed
      pruneCache: !incremental,
      cards: ogCards,
      outputDir: path.resolve(directories.output),
      cacheDir: path.resolve(".cache", "wikiportfolio", "og"),
      logoFile: path.join(FRAMEWORK_DIR, "assets", "favicon.svg"),
    });
    if (count) console.log(`[wikiportfolio] Wrote ${count} preview card${count === 1 ? "" : "s"}`);
  });
  eleventyConfig.addFilter("wikiAnchor", anchor);
  eleventyConfig.addFilter("markdownInline", (value) => md.renderInline(String(value ?? "")));
  // Plain text of inline Markdown, e.g. for alt text
  const plainText = (value) => unescapeAll(stripTags(md.renderInline(String(value ?? ""))));

  // The JSON behind search suggestions and "Random article"
  eleventyConfig.addFilter("searchIndex", (items) => JSON.stringify(items.map((item) => ({
    title: fullTitle(item.data),
    url: item.url,
    desc: item.data.summary || "",
    image: (item.data.infobox && item.data.infobox.image) || "",
  }))));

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

  eleventyConfig.addShortcode("references", () => REFERENCES_MARKER);

  eleventyConfig.addShortcode("citeweb", (url, title, website, date, accessed) => {
    let out = `<cite><a class="external" href="${escapeHtml(url)}">"${escapeHtml(title)}"</a>.`;
    if (website) out += ` <i>${escapeHtml(website)}</i>.`;
    if (date) out += ` ${escapeHtml(date)}.`;
    if (accessed) out += ` Retrieved ${escapeHtml(accessed)}.`;
    return out + "</cite>";
  });

  eleventyConfig.addShortcode("thumb", (src, caption = "", align = "right", width = 220) =>
    `<figure class="thumb-${align === "left" ? "left" : "right"}"><img src="${escapeHtml(src)}" alt="${escapeHtml(plainText(caption))}" width="${Number(width) || 220}" loading="lazy" decoding="async">` +
    (caption ? `<figcaption>${md.renderInline(caption)}</figcaption>` : "") + "</figure>"
  );

  // {% gallery %} image | caption | optional link (one per line) {% endgallery %}
  eleventyConfig.addPairedShortcode("gallery", (content) => {
    const items = content.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
      const [src, caption = "", link = ""] = line.split("|").map((part) => part.trim());
      const href = link || src;
      return `<li class="gallerybox"><a class="gallery-thumb" href="${escapeHtml(href)}"><img src="${escapeHtml(src)}" alt="${escapeHtml(plainText(caption))}" loading="lazy" decoding="async"></a>` +
        (caption ? `<div class="gallerytext">${md.renderInline(caption)}</div>` : "") + "</li>";
    });
    return `<ul class="gallery">${items.join("")}</ul>`;
  });

  /* Collections */
  eleventyConfig.addCollection("wikiArticles", (api) =>
    api.getAll()
      .filter((item) => item.data.title && item.url && !item.data.excludeFromSearch)
      .sort(byTitle)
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
      .map((category) => ({ ...category, pages: category.pages.sort(byTitle) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  /* Generated pages: category pages and the search index */
  const readTemplate = (name) => fs.readFileSync(path.join(FRAMEWORK_DIR, "templates", name), "utf8");
  eleventyConfig.addTemplate("wikiportfolio-category.liquid", readTemplate("category.liquid"));
  eleventyConfig.addTemplate("wikiportfolio-categories.liquid", readTemplate("categories.liquid"));
  eleventyConfig.addTemplate("wikiportfolio-search-index.liquid", readTemplate("search-index.liquid"));

};
