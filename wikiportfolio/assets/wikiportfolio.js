/* Wikiportfolio client script: table of contents, menus, appearance, search. */
(function () {
  "use strict";

  var root = document.documentElement;

  function store(key, value) {
    try {
      key = "wikiportfolio-" + key;
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch (e) { /* storage unavailable */ }
  }

  function slug(text) {
    return text.trim().replace(/\s+/g, "_").replace(/[^\w\-.]/g, "");
  }

  /* ---------- Section headings: [edit] links ---------- */
  var parser = document.querySelector(".mw-parser-output");
  var editUrl = parser ? parser.getAttribute("data-edit-url") : null;
  var headings = parser ? Array.prototype.slice.call(parser.querySelectorAll("h2, h3")) : [];

  headings.forEach(function (h) {
    if (!h.id) h.id = slug(h.textContent);
    if (h.parentElement.classList.contains("mw-heading")) return;
    var wrap = document.createElement("div");
    wrap.className = "mw-heading mw-heading" + h.tagName.charAt(1);
    h.parentNode.insertBefore(wrap, h);
    wrap.appendChild(h);
    if (editUrl && !h.hasAttribute("data-noedit")) {
      var edit = document.createElement("span");
      edit.className = "mw-editsection";
      edit.innerHTML = '<span class="mw-editsection-bracket">[</span><a href="' + editUrl +
        '" title="Edit section: ' + h.textContent.replace(/"/g, "&quot;") + '">edit</a><span class="mw-editsection-bracket">]</span>';
      wrap.appendChild(edit);
    }
  });

  /* ---------- Table of contents ---------- */
  var tocLists = document.querySelectorAll("[data-toc]");

  function buildToc(list) {
    var top = document.createElement("li");
    top.className = "vector-toc-list-item vector-toc-level-1";
    top.setAttribute("data-target", "");
    top.innerHTML = '<a class="vector-toc-link" href="#"><div class="vector-toc-text">(Top)</div></a>';
    list.appendChild(top);

    var currentH2 = null;
    headings.forEach(function (h) {
      var li = document.createElement("li");
      li.className = "vector-toc-list-item vector-toc-level-" + (h.tagName === "H2" ? 1 : 2);
      li.setAttribute("data-target", h.id);
      var a = document.createElement("a");
      a.className = "vector-toc-link";
      a.href = "#" + h.id;
      var text = document.createElement("div");
      text.className = "vector-toc-text";
      text.textContent = h.textContent;
      a.appendChild(text);
      li.appendChild(a);

      if (h.tagName === "H2" || !currentH2) {
        list.appendChild(li);
        currentH2 = h.tagName === "H2" ? li : currentH2;
      } else {
        var sub = currentH2.querySelector("ul");
        if (!sub) {
          sub = document.createElement("ul");
          currentH2.appendChild(sub);
          var toggle = document.createElement("button");
          toggle.type = "button";
          toggle.className = "vector-toc-toggle";
          toggle.setAttribute("aria-label", "Toggle subsection");
          toggle.innerHTML = '<svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="m17.5 4.75-7.5 7.5-7.5-7.5L1 6.25l9 9 9-9z"/></svg>';
          toggle.addEventListener("click", function (ev) {
            ev.preventDefault();
            this.parentElement.classList.toggle("expanded");
          });
          currentH2.insertBefore(toggle, currentH2.firstChild);
        }
        sub.appendChild(li);
      }
    });
  }

  Array.prototype.forEach.call(tocLists, buildToc);

  if (!headings.length) {
    root.classList.add("no-toc");
    var start = document.querySelector(".vector-column-start");
    if (start) start.style.visibility = "hidden";
    var tocBtn = document.querySelector(".vector-page-titlebar-toc");
    if (tocBtn) tocBtn.style.display = "none";
  }

  // Highlight the section currently in view
  function setActive(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".vector-toc-list-item"), function (li) {
      var on = li.getAttribute("data-target") === id;
      li.classList.toggle("vector-toc-list-item-active", on);
    });
    if (!id) return;
    Array.prototype.forEach.call(document.querySelectorAll('.vector-toc-list-item[data-target="' + id + '"]'), function (li) {
      var parent = li.parentElement.closest(".vector-toc-list-item");
      if (parent) {
        parent.classList.add("vector-toc-list-item-active", "expanded");
      } else {
        li.classList.add("expanded");
      }
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var current = "";
      for (var i = 0; i < headings.length; i++) {
        if (headings[i].getBoundingClientRect().top < 80) current = headings[i].id;
        else break;
      }
      setActive(current);
    });
  }
  if (headings.length) {
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Dropdowns ---------- */
  function closeAll(except) {
    Array.prototype.forEach.call(document.querySelectorAll(".vector-dropdown.open"), function (d) {
      if (d !== except && !d.contains(except)) {
        d.classList.remove("open");
        var b = d.querySelector("[data-dropdown]");
        if (b) b.setAttribute("aria-expanded", "false");
      }
    });
  }

  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-dropdown]");
    if (btn) {
      var dd = btn.closest(".vector-dropdown");
      var open = !dd.classList.contains("open");
      closeAll(dd);
      dd.classList.toggle("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      return;
    }
    if (!ev.target.closest(".vector-dropdown-content")) closeAll(null);
    if (ev.target.closest(".vector-page-titlebar-toc .vector-toc-link")) closeAll(null);
    if (!ev.target.closest(".vector-search-box") && !ev.target.closest("[data-action='open-search']")) {
      closeSuggestions();
      var box = document.querySelector(".vector-search-box");
      if (box) box.classList.remove("open");
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { closeAll(null); closeSuggestions(); }
  });

  /* ---------- Actions ---------- */
  document.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-action]");
    if (!el) return;
    var action = el.getAttribute("data-action");

    if (action === "hide-toc") {
      root.classList.add("toc-hidden");
      store("toc-hidden", "1");
    } else if (action === "show-toc") {
      root.classList.remove("toc-hidden");
      store("toc-hidden", null);
      closeAll(null);
    } else if (action === "hide-appearance") {
      root.classList.add("appearance-hidden");
      store("appearance-hidden", "1");
    } else if (action === "print") {
      ev.preventDefault();
      closeAll(null);
      window.print();
    } else if (action === "copy-link") {
      ev.preventDefault();
      if (navigator.clipboard) navigator.clipboard.writeText(location.origin + location.pathname);
      el.textContent = "Link copied";
    } else if (action === "random") {
      ev.preventDefault();
      loadIndex(function () {
        var pages = index.filter(function (p) { return p.url !== location.pathname; });
        if (pages.length) location.href = pages[Math.floor(Math.random() * pages.length)].url;
      });
    } else if (action === "focus-search") {
      ev.preventDefault();
      var searchInput = document.querySelector("[data-search-input]");
      var searchBox = document.querySelector(".vector-search-box");
      if (searchBox) searchBox.classList.add("open");
      if (searchInput) {
        searchInput.value = decodeURIComponent(location.pathname.replace(/^\/|\/$/g, "").split("/").pop() || "").replace(/[-_]/g, " ");
        searchInput.focus();
        loadIndex(render);
      }
    } else if (action === "open-search") {
      var box = document.querySelector(".vector-search-box");
      box.classList.add("open");
      box.querySelector("input").focus();
    }
  });

  /* ---------- Appearance ---------- */
  function syncRadios() {
    var theme = root.getAttribute("data-theme") || "auto";
    var size = root.getAttribute("data-text-size") || "standard";
    var width = root.getAttribute("data-width") || "standard";
    Array.prototype.forEach.call(document.querySelectorAll(".vector-appearance input"), function (input) {
      var value = { theme: theme, "text-size": size, width: width }[input.name];
      input.checked = input.value === value;
    });
  }
  syncRadios();

  document.addEventListener("change", function (ev) {
    var input = ev.target;
    if (!input.closest || !input.closest(".vector-appearance")) return;
    if (input.name === "theme") {
      if (input.value === "auto") root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", input.value);
      store("theme", input.value === "auto" ? null : input.value);
    } else if (input.name === "text-size") {
      if (input.value === "standard") root.removeAttribute("data-text-size");
      else root.setAttribute("data-text-size", input.value);
      store("text-size", input.value === "standard" ? null : input.value);
    } else if (input.name === "width") {
      if (input.value === "wide") root.setAttribute("data-width", "wide");
      else root.removeAttribute("data-width");
      store("width", input.value === "wide" ? "wide" : null);
    }
  });

  /* ---------- Search ---------- */
  var index = [];
  var indexState = "idle";
  var indexWaiters = [];
  function loadIndex(done) {
    if (indexState === "ready") { done(); return; }
    indexWaiters.push(done);
    if (indexState === "loading") return;
    indexState = "loading";
    fetch("/wikiportfolio/search-index.json")
      .then(function (r) { return r.json(); })
      .catch(function () { return []; })
      .then(function (data) {
        index = Array.isArray(data) ? data : [];
        indexState = "ready";
        indexWaiters.splice(0).forEach(function (fn) { fn(); });
      });
  }

  var input = document.querySelector("[data-search-input]");
  var results = document.querySelector("[data-search-results]");
  var form = document.querySelector("[data-search-form]");
  var activeIndex = -1;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function closeSuggestions() {
    if (results) results.classList.remove("open");
    activeIndex = -1;
  }

  function match(q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    return index
      .map(function (p) {
        var t = p.title.toLowerCase();
        var score = t.indexOf(q) === 0 ? 3 : t.indexOf(q) > -1 ? 2 : (p.desc || "").toLowerCase().indexOf(q) > -1 ? 1 : 0;
        return { p: p, score: score };
      })
      .filter(function (r) { return r.score > 0; })
      .sort(function (a, b) { return b.score - a.score || a.p.title.localeCompare(b.p.title); })
      .slice(0, 10)
      .map(function (r) { return r.p; });
  }

  function highlight(title, q) {
    var i = title.toLowerCase().indexOf(q.trim().toLowerCase());
    if (i < 0) return '<span>' + escapeHtml(title) + '</span>';
    var end = i + q.trim().length;
    return '<span>' + escapeHtml(title.slice(0, i)) + '</span><mark>' + escapeHtml(title.slice(i, end)) +
      '</mark><span>' + escapeHtml(title.slice(end)) + '</span>';
  }

  function render() {
    var q = input.value;
    if (!q.trim()) { closeSuggestions(); return; }
    var found = match(q);
    var html = found.map(function (p) {
      var thumb = p.image
        ? '<span class="thumb" style="background-image:url(\'' + escapeHtml(p.image) + '\')"></span>'
        : '<span class="thumb"><svg class="icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 1a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2zm0 3h10v1H5zm0 2h10v1H5zm0 2h10v1H5zm0 2h10v1H5zm0 2h10v1H5zm0 2h5v1H5z"/></svg></span>';
      return '<li role="option"><a href="' + escapeHtml(p.url) + '">' + thumb +
        '<span><div class="s-title">' + highlight(p.title, q) + '</div>' +
        (p.desc ? '<div class="s-desc">' + escapeHtml(p.desc) + '</div>' : '') + '</span></a></li>';
    }).join("");
    if (!found.length) html = '<li class="s-empty">No results found</li>';
    results.innerHTML = html;
    results.classList.add("open");
    activeIndex = -1;
  }

  if (input && results && form) {
    input.addEventListener("input", function () { loadIndex(render); });
    input.addEventListener("focus", function () { loadIndex(render); });
    input.addEventListener("keydown", function (ev) {
      var links = results.querySelectorAll("a");
      if (!links.length) return;
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        activeIndex += ev.key === "ArrowDown" ? 1 : -1;
        if (activeIndex >= links.length) activeIndex = 0;
        if (activeIndex < 0) activeIndex = links.length - 1;
        Array.prototype.forEach.call(links, function (a, i) { a.classList.toggle("active", i === activeIndex); });
      }
    });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var links = results.querySelectorAll("a");
      if (activeIndex > -1 && links[activeIndex]) { location.href = links[activeIndex].href; return; }
      loadIndex(function () {
        var found = match(input.value);
        if (found.length) location.href = found[0].url;
        else if (input.value.trim()) render();
      });
    });
  }

  /* ---------- Citation highlight ---------- */
  function highlightRef() {
    Array.prototype.forEach.call(document.querySelectorAll(".references li.highlight"), function (li) {
      li.classList.remove("highlight");
    });
    if (location.hash.indexOf("#cite_note") === 0) {
      var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) target.classList.add("highlight");
    }
  }
  window.addEventListener("hashchange", highlightRef);
  highlightRef();
})();
