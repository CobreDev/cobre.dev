# Wikiportfolio

A portfolio site that looks and works like a Wikipedia article. Write Markdown, get infoboxes, citations, categories, a sticky table of contents, search, and dark mode.

[![The example site's link preview card](https://wikiportfolio.cobre.dev/og/index.png)](https://wikiportfolio.cobre.dev/)

Built on [Eleventy](https://www.11ty.dev/). No client-side framework; just HTML, one stylesheet and one small script.

## Quick start

1. **Fork** this repository (or click *Use this template*).
2. Install and run it:

   ```sh
   npm install
   npm start        # http://localhost:8080
   ```

3. Edit `wikiportfolio.config.json` (site name, links, menus).
4. Replace the example articles in `content/` with your own.
5. `npm run build` writes the static site to `_site/`. Deploy that folder to Cloudflare Pages, Netlify, GitHub Pages or anywhere that serves static files (build command `npm run build`, output directory `_site`).

## Project layout

```
wikiportfolio.config.json   Your site settings
content/                    Your articles (Markdown or Liquid)
  index.md                  The main page
  talk.md                   The "Talk" page (contact info)
  404.md                    Not-found page
  projects/                 Example project articles
  assets/                   Images etc., served at /assets/
  public/                   Files copied to the site root (favicon.ico, robots.txt, CNAME…)
  _data/                    Eleventy data files (optional)
wikiportfolio/              The framework. You shouldn't need to edit anything here.
.eleventy.js                Loads the framework; add your own Eleventy config here
```

Keeping your changes inside `content/`, `wikiportfolio.config.json` and `README.md` means you can pull framework updates without conflicts (see [Updating](#updating)).

## Writing articles

Every `.md` file in `content/` becomes a page. Front matter controls the Wikipedia chrome:

```yaml
---
title: Blotch                      # Page title (required)
summary: A Pebble watchface        # Short description, used by search and <meta>
namespace: Talk                    # Optional prefix: "Talk:Blotch"
hatnote: "For the band, see [Blotch (band)](/blotch-band/)."
toc: false                         # Hide the table of contents on this page
excludeFromSearch: true            # Keep it out of search and "Random article"
infobox:
  title: Blotch                    # Defaults to the page title
  image: /assets/img/blotch.png
  caption: Blotch on a Pebble Time 2
  imageWidth: 200
  rows:
    - ["Developer(s)", "[Cobre](/)"]   # [label, value]; values accept Markdown
    - ["Hardware"]                     # A one-item row is a section header
    - { label: "Platform", value: "Pebble" }
    - { header: "Software" }           # Object form of a section header
categories:
  - Pebble watchfaces              # Creates /category/pebble-watchfaces/
---
```

The body is ordinary Markdown. Liquid works too, so you can loop over collections.

The table of contents and [edit] links are built from the page's `##` and `###` headings, including ones written as HTML (`<h2>Gallery</h2>`). Add `data-noedit` to an HTML heading to leave out its [edit] link.

### Citations

Use Markdown footnotes. They render as Wikipedia citations, superscript `[1]` links with a numbered reference list and "^ a b" back-links:

```md
Blotch was released in 2025.[^rebble] It supports every Pebble.[^rebble]

## References

{% references %}

[^rebble]: {% citeweb "https://apps.rebble.io/..." "Blotch" "Rebble App Store" "February 2025" %}
```

`{% references %}` marks where the list goes; put it on a line of its own. Without it, a *References* section is added at the end of the article.

### Shortcodes

| Shortcode | Output |
|---|---|
| `{% cn %}` | [*citation needed*] |
| `{% main "/photography/" "Photography" %}` | "Main article: Photography" hatnote |
| `{% hatnote %}Not to be confused with …{% endhatnote %}` | Any italic hatnote |
| `{% citeweb url title website date accessed %}` | A formatted web citation (all but `url` and `title` optional) |
| `{% thumb "/assets/img/x.jpg" "Caption" "right" 220 %}` | A floating thumbnail with caption |
| `{% gallery %} … {% endgallery %}` | An image gallery: one `image \| caption \| link` per line |
| `{% references %}` | Placement of the reference list |
| `{% include "navbox.liquid", box: navboxes.main %}` | A navigation box (see below) |

Markdown tables automatically become `wikitable`s. Absolute links get the external-link arrow, except links to Wikipedia.

### Wikipedia classes in HTML

HTML in an article can use these classes from Wikipedia's own templates:

| Class | Use |
|---|---|
| `mbox` (+ `mbox-talk` or `mbox-plain`) | A message box; put the icon in `mbox-image` and the text in `mbox-text` |
| `div-col` | A list split into columns: `<div class="div-col">` around a `<ul>` |
| `plainlist` | An unbulleted list inside an infobox value |

### Navboxes

Create `content/_data/navboxes.json`:

```json
{
  "main": {
    "title": "Jane Doe",
    "titleUrl": "/",
    "groups": [
      { "name": "Software", "links": [{ "text": "Example App", "url": "/projects/example-app/" }] }
    ]
  }
}
```

and add `{% include "navbox.liquid", box: navboxes.main %}` to the bottom of an article.

### Categories

Every name in an article's `categories` list gets a page at `/category/<slug>/`, listing its members alphabetically like a Wikipedia category. `/category/` lists all categories.

## Link previews

When someone shares a link in iMessage, Slack, Discord or X, they see a 1200×630 card that looks like the top of your Wikipedia article: the header, the serif title, the opening paragraph, and a small infobox with the article's image. The build generates one PNG per page at `/og/<page>.png` and adds the Open Graph tags for it.

- Set `url` in `wikiportfolio.config.json` to your real address. Link previews need absolute image URLs.
- On Cloudflare Pages, preview deployments automatically use their own `*.pages.dev` address, so you can test previews before merging. On other hosts, set the `WIKIPORTFOLIO_URL` environment variable for preview builds.
- Remote infobox images are downloaded at build time. PNG, JPEG, GIF and SVG work; other formats are left out of the card.
- Set `features.ogImages` to `false` to skip the cards and use the infobox image directly.
- Add `ogImage: false` to a page's front matter to skip its card (the 404 page does this).
- Cards are cached in `.cache/wikiportfolio/og/`, so a build only renders cards whose page changed. Cloudflare Pages keeps `.cache` between Eleventy builds automatically.

## Configuration

All settings live in `wikiportfolio.config.json`. Anything you leave out uses the default.

| Key | Default | Description |
|---|---|---|
| `name` | `"Wikiportfolio"` | Site name, used in the `<title>` and search placeholder |
| `wordmark` | same as `name` | Text next to the logo (first and last letters are enlarged, Wikipedia-style) |
| `tagline` | `"The Free Portfolio"` | Line under the wordmark |
| `siteSub` | `"From {name}, {tagline}"` | The line under each article title |
| `url` | `""` | Your site's URL (used for social preview images and link detection) |
| `language` | `"en"` | `<html lang>` |
| `logo` | built-in globe | Path to your own logo image (50×50) |
| `favicon` | built-in | Path to a favicon |
| `customCss` | none | Path to an extra stylesheet, e.g. `/assets/custom.css` |
| `repository.url` / `.branch` | `""` / `"main"` | Enables *Edit*, *View history* and section [edit] links pointing at GitHub |
| `features.tabs` | `false` | Article/Talk and Read/Edit/View history/Tools tabs |
| `features.languages` | `false` | The "Add languages" button |
| `features.editLinks` | `false` | [edit] links on section headings (needs `repository.url`) |
| `features.appearance` | `true` | The Appearance panel (text size, width, dark mode) |
| `features.search` | `true` | Search box with instant suggestions |
| `features.toc` | `true` | The table of contents sidebar |
| `features.ogImages` | `true` | Generate a Wikipedia-style link preview card for every page (see [Link previews](#link-previews)) |
| `talkPage` | `"/talk/"` | Where the Talk tab points |
| `headerLinks` | `[]` | Text links at the top right: `{ "text", "url" }` |
| `userMenu` | `[]` | Sections for the "…" menu: `{ "heading", "items": [{ "text", "url" }] }` |
| `mainMenu` | Main page, Random article, Talk | Sections for the ☰ menu. An item can use `"action": "random"` instead of a URL |
| `footer.license` | MIT License | `{ "text", "url" }` for the "Text is available under…" line |
| `footer.text` | `""` | Extra footer sentence (Markdown) |
| `footer.links` | `[]` | Footer links: `{ "text", "url" }` |
| `footer.badges` | `[]` | Extra badges: `{ "label", "name", "url", "icon" }` (`icon` can be `camera` or `wiki`) |
| `headTags` | `[]` | Raw HTML strings added to `<head>` (analytics, fonts…) |

## Updating

Framework changes only touch `wikiportfolio/`, `.eleventy.js`, `package.json` and this README. To pull them into your fork:

```sh
git remote add upstream https://github.com/cobredev/wikiportfolio.git   # once
git fetch upstream
git merge upstream/main
```

If the merge conflicts in `content/` (because the example articles changed), keep your version: `git checkout --ours content/ && git add content/`.

## Credits

Wikiportfolio recreates the look of Wikipedia's Vector 2022 skin with original code. It is not affiliated with or endorsed by Wikipedia or the Wikimedia Foundation. Wikipedia is a trademark of the Wikimedia Foundation; please don't use their logo or name for your site.

Licensed under the MIT License.
