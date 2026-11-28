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

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- Table of contents (rendered at build time) ---------- */
  var tocItems = Array.prototype.slice.call(document.querySelectorAll(".vector-toc-list-item"));
  var firstToc = document.querySelector("[data-toc]");
  var headings = firstToc
    ? Array.prototype.map.call(firstToc.querySelectorAll(".vector-toc-list-item[data-target]:not([data-target=''])"), function (li) {
      return document.getElementById(li.getAttribute("data-target"));
    }).filter(Boolean)
    : [];

  document.addEventListener("click", function (ev) {
    var toggle = ev.target.closest(".vector-toc-toggle");
    if (!toggle) return;
    ev.preventDefault();
    toggle.parentElement.classList.toggle("expanded");
  });

  // Highlight the section currently in view
  var activeId = null;
  function setActive(id) {
    if (id === activeId) return;
    activeId = id;
    tocItems.forEach(function (li) {
      li.classList.toggle("vector-toc-list-item-active", li.getAttribute("data-target") === id);
    });
    if (!id) return;
    tocItems.forEach(function (li) {
      if (li.getAttribute("data-target") !== id) return;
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
      if (searchBox) searchBox.classList.remove("open");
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
      openSearch(decodeURIComponent(location.pathname.replace(/^\/|\/$/g, "").split("/").pop() || "").replace(/[-_]/g, " "));
    } else if (action === "open-search") {
      openSearch(null);
    }
  });

  /* ---------- Appearance ---------- */
  // Each setting is a data-<name> attribute on <html>, absent when it has its default value
  var APPEARANCE_DEFAULTS = { theme: "auto", "text-size": "standard", width: "standard" };

  Array.prototype.forEach.call(document.querySelectorAll(".vector-appearance input"), function (input) {
    input.checked = input.value === (root.getAttribute("data-" + input.name) || APPEARANCE_DEFAULTS[input.name]);
  });

  document.addEventListener("change", function (ev) {
    var input = ev.target;
    if (!input.closest || !input.closest(".vector-appearance") || !(input.name in APPEARANCE_DEFAULTS)) return;
    var custom = input.value !== APPEARANCE_DEFAULTS[input.name];
    if (custom) root.setAttribute("data-" + input.name, input.value);
    else root.removeAttribute("data-" + input.name);
    store(input.name, custom ? input.value : null);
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

  var searchBox = document.querySelector(".vector-search-box");
  var input = document.querySelector("[data-search-input]");
  var results = document.querySelector("[data-search-results]");
  var form = document.querySelector("[data-search-form]");
  var activeIndex = -1;

  // Open the search box and focus it; with a query, prefill it and show suggestions
  function openSearch(query) {
    if (searchBox) searchBox.classList.add("open");
    if (!input) return;
    if (query !== null) input.value = query;
    input.focus();
    if (query !== null) loadIndex(render);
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
