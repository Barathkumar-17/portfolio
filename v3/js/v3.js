// Portfolio v3. Plain JavaScript, no libraries.
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;

  var reduceMQ = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  function load(store, key) { try { return window[store].getItem(key); } catch (e) { return null; } }
  function save(store, key, value) { try { window[store].setItem(key, value); } catch (e) {} }

  var state = { paused: load("localStorage", "bk3-motion") === "off", reduced: reduceMQ.matches, hidden: doc.hidden };
  var loops = [];
  var hooks = {};
  function moving() { return !state.paused && !state.reduced && !state.hidden; }

  // A drawing loop capped at a frame rate. When motion stops it draws one still frame.
  function Loop(fps, draw, el) {
    this.fps = fps; this.draw = draw; this.el = el; this.raf = 0; this.last = 0; this.onScreen = true;
    loops.push(this);
  }
  Loop.prototype.start = function () {
    if (this.raf || !this.onScreen) return;
    var self = this;
    function step(now) {
      self.raf = requestAnimationFrame(step);
      if (now - self.last < 1000 / self.fps - 2) return;
      self.last = now;
      self.draw(now / 1000, false);
    }
    this.raf = requestAnimationFrame(step);
  };
  Loop.prototype.stop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  };
  Loop.prototype.still = function () { this.stop(); this.draw(0, true); };
  function refresh() {
    loops.forEach(function (l) { if (moving()) l.start(); else l.still(); });
  }

  // Size a canvas to its box at up to 2x pixel density.
  function fit(canvas) {
    var r = canvas.getBoundingClientRect();
    var d = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx: ctx, w: r.width, h: r.height };
  }

  // Pause the loops of canvases that are off screen.
  var watch = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      loops.forEach(function (l) {
        if (l.el !== e.target) return;
        l.onScreen = e.isIntersecting;
        if (!l.onScreen) l.stop(); else if (moving()) l.start();
      });
    });
  }) : null;

  // Redraw still frames when the layout changes.
  if ("ResizeObserver" in window) {
    var ro = new ResizeObserver(function () { if (!moving()) loops.forEach(function (l) { l.draw(0, true); }); });
    doc.querySelectorAll(".lines, .sea").forEach(function (c) { ro.observe(c); });
  }
  doc.addEventListener("visibilitychange", function () { state.hidden = doc.hidden; refresh(); });
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function (e) { state.reduced = e.matches; refresh(); });

  // Underline the nav link for the section in the middle of the screen.
  var links = Array.prototype.slice.call(doc.querySelectorAll(".nav a"));
  if ("IntersectionObserver" in window) {
    var marks = [doc.getElementById("top")].concat(links.map(function (a) { return doc.querySelector(a.getAttribute("href")); }));
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = "#" + e.target.id;
        links.forEach(function (a) {
          if (a.getAttribute("href") === id) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    marks.forEach(function (m) { if (m) spy.observe(m); });
  }

  var menuBtn = doc.querySelector(".menu-btn"), nav = doc.getElementById("nav");
  function setMenu(open, focusBack) {
    menuBtn.setAttribute("aria-expanded", String(open));
    nav.classList.toggle("is-open", open);
    if (!open && focusBack) menuBtn.focus();
  }
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", function () { setMenu(menuBtn.getAttribute("aria-expanded") !== "true"); });
    links.forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) setMenu(false, true);
    });
    doc.addEventListener("click", function (e) {
      if (nav.classList.contains("is-open") && !nav.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
    });
    window.addEventListener("resize", function () { if (window.innerWidth >= 860) setMenu(false); });
  }

  refresh();
})();
