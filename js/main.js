// Portfolio scripts: the sea chart, the ship, the mobile menu and the current-section marker.
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var SVG_NS = "http://www.w3.org/2000/svg";

  // One island per project, in the order the route visits them.
  var ISLANDS = [
    { id: "p-recall", name: "Recall", note: "1st, Agent-A-Thon" },
    { id: "p-pqwm", name: "PQWM", note: "Smart India Hackathon" },
    { id: "p-resumematch", name: "ResumeMatch", note: "Java course project" },
    { id: "p-budget", name: "Budget Tracker", note: "SE course project" },
    { id: "p-brainstorm", name: "Project Brainstorm", note: "Open-source skill" },
    { id: "p-sentri", name: "Sentri", note: "Attack agent" },
    { id: "p-crownzero", name: "CrownZero", note: "1st, Clash of Commits" }
  ];

  // Two hand-placed layouts: wide for desktop, tall for phones.
  var LAYOUTS = {
    wide: {
      w: 1200, h: 460,
      start: [24, 200],
      pts: [[130, 290], [300, 150], [470, 315], [645, 165], [800, 330], [955, 160], [1100, 300]],
      sizes: [34, 42, 30, 38, 30, 34, 46],
      compass: [1110, 80],
      gridStep: 100
    },
    tall: {
      w: 400, h: 1000,
      start: [215, 52],
      pts: [[110, 105], [290, 235], [110, 370], [290, 505], [110, 640], [290, 775], [160, 890]],
      sizes: [30, 36, 27, 33, 27, 30, 38],
      compass: [335, 60],
      gridStep: 100
    }
  };

  // Small seeded random so the islands keep their shapes between visits.
  function rng(seed) {
    var s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function el(name, attrs, parent) {
    var node = document.createElementNS(SVG_NS, name);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }

  // A closed, slightly lumpy outline around (cx, cy).
  function blob(cx, cy, r, rand, spread) {
    var n = 13, pts = [];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var k = 1 + (rand() - 0.5) * spread;
      pts.push([cx + Math.cos(a) * r * k * 1.25, cy + Math.sin(a) * r * k * 0.85]);
    }
    var d = "";
    for (var j = 0; j < n; j++) {
      var p = pts[j], q = pts[(j + 1) % n];
      var mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
      if (j === 0) {
        var last = pts[n - 1];
        d += "M" + ((last[0] + p[0]) / 2).toFixed(1) + " " + ((last[1] + p[1]) / 2).toFixed(1);
      }
      d += "Q" + p[0].toFixed(1) + " " + p[1].toFixed(1) + " " + mx.toFixed(1) + " " + my.toFixed(1);
    }
    return d + "Z";
  }

  // Smooth curve through points (Catmull-Rom turned into cubic Beziers).
  function curve(points) {
    var d = "M" + points[0][0] + " " + points[0][1];
    for (var i = 0; i < points.length - 1; i++) {
      var p0 = points[i - 1] || points[i];
      var p1 = points[i];
      var p2 = points[i + 1];
      var p3 = points[i + 2] || p2;
      var c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
      var c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += "C" + c1x.toFixed(1) + " " + c1y.toFixed(1) + " " + c2x.toFixed(1) + " " + c2y.toFixed(1) + " " + p2[0] + " " + p2[1];
    }
    return d;
  }

  function wave(x, y) {
    return "M" + x + " " + y + "q5 -5 10 0t10 0";
  }

  function drawChart(svg, L, k) {
    // k = viewBox units per screen pixel, so labels never render below 14px and 12px
    var nameSize = Math.max(L.h > L.w ? 22 : 17, 14 * k);
    var noteSize = Math.max(L.h > L.w ? 18 : 14, 12 * k);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("viewBox", "0 0 " + L.w + " " + L.h);
    svg.classList.toggle("is-tall", L.h > L.w);

    var defs = el("defs", {}, svg);
    var hatch = el("pattern", { id: "hatch", width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(35)" }, defs);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 7, stroke: "#1c2733", "stroke-opacity": 0.22, "stroke-width": 1.2 }, hatch);
    var mask = el("mask", { id: "route-mask", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: L.w, height: L.h }, defs);

    // faint latitude and longitude lines
    var grid = el("g", { "class": "grid", "aria-hidden": "true" }, svg);
    for (var gx = L.gridStep; gx < L.w; gx += L.gridStep) el("line", { x1: gx, y1: 0, x2: gx, y2: L.h }, grid);
    for (var gy = L.gridStep; gy < L.h; gy += L.gridStep) el("line", { x1: 0, y1: gy, x2: L.w, y2: gy }, grid);

    // little wave marks, in two layers that drift against each other
    var rand = rng(L.w * 7 + L.h);
    var layers = [el("g", { "class": "waves", "aria-hidden": "true" }, svg), el("g", { "class": "waves waves--b", "aria-hidden": "true" }, svg)];
    var count = Math.round((L.w * L.h) / 9000);
    for (var w = 0; w < count; w++) {
      var x = 10 + rand() * (L.w - 40), y = 14 + rand() * (L.h - 28);
      var clear = true;
      for (var c = 0; c < L.pts.length; c++) {
        var dx = x - L.pts[c][0], dy = y - L.pts[c][1];
        if (dx * dx + dy * dy < Math.pow(L.sizes[c] * 2.6, 2)) { clear = false; break; }
      }
      if (clear) el("path", { d: wave(x.toFixed(0), y.toFixed(0)) }, layers[w % 2]);
    }

    // the route: dotted line, revealed by a mask that draws itself once
    var routePts = [L.start].concat(L.pts);
    var d = curve(routePts);
    var reveal = el("path", { d: d, fill: "none", stroke: "#fff", "stroke-width": 14, "class": "route-reveal" }, mask);
    var route = el("path", { d: d, "class": "route", mask: "url(#route-mask)", "aria-hidden": "true" }, svg);

    // compass
    var cp = L.compass;
    var compass = el("g", { "class": "compass", transform: "translate(" + cp[0] + " " + cp[1] + ")", "aria-hidden": "true" }, svg);
    el("circle", { r: 26 }, compass);
    el("path", { d: "M0 -38L6 0L0 38L-6 0Z" }, compass);
    el("path", { d: "M-38 0L0 -6L38 0L0 6Z", "class": "compass__light" }, compass);
    el("path", { d: "M0 -38L6 0L-6 0Z", style: "fill:#a93419" }, compass);
    var nText = el("text", { x: 0, y: -46, "text-anchor": "middle" }, compass);
    nText.textContent = "N";

    // the ship, drawn before the islands so land covers it as it passes
    var ship = el("g", { "class": "ship", "aria-hidden": "true" }, svg);
    var inner = el("g", {}, ship);
    el("path", { d: "M-15 0H15L10 7H-10Z", "class": "ship__hull" }, inner);
    el("path", { d: "M-1 -2V-27L-13 -3Z", "class": "ship__sail" }, inner);
    el("path", { d: "M1 -2V-22L11 -3Z", "class": "ship__sail" }, inner);
    el("path", { d: "M-1 -27V-34L6 -31Z", "class": "ship__flag" }, inner);

    // islands, each a link to its project
    var islandRand = rng(42);
    ISLANDS.forEach(function (isl, i) {
      var p = L.pts[i], r = L.sizes[i];
      var a = el("a", { href: "#" + isl.id, "class": "island" }, svg);
      a.setAttributeNS("http://www.w3.org/1999/xlink", "href", "#" + isl.id);
      var title = el("title", {}, a);
      title.textContent = isl.name + ": " + isl.note;
      el("path", { d: blob(p[0], p[1], r * 1.55, islandRand, 0.35), "class": "island__depth" }, a);
      var land = blob(p[0], p[1], r, islandRand, 0.5);
      el("path", { d: land, "class": "island__land" }, a);
      el("path", { d: land, "class": "island__hatch" }, a);
      var labelY = p[1] + r * 0.85 + nameSize * 1.45;
      var name = el("text", { x: p[0], y: labelY, "text-anchor": "middle", "class": "island__name", "font-size": nameSize.toFixed(1) }, a);
      name.textContent = isl.name;
      var note = el("text", { x: p[0], y: (labelY + noteSize * 1.35).toFixed(1), "text-anchor": "middle", "class": "island__note", "font-size": noteSize.toFixed(1) }, a);
      note.textContent = isl.note;
      // keep both lines inside the chart when the labels grow on mid-size screens
      var half = Math.max(name.getComputedTextLength(), note.getComputedTextLength()) / 2 + 8;
      var lx = Math.min(L.w - half, Math.max(half, p[0]));
      if (lx !== p[0]) { name.setAttribute("x", lx.toFixed(1)); note.setAttribute("x", lx.toFixed(1)); }
    });

    return { route: route, reveal: reveal, ship: ship, shipInner: inner };
  }

  function setupChart() {
    var svg = document.getElementById("chart");
    if (!svg) return;

    var mq = window.matchMedia("(max-width: 640px)");
    var parts, length = 0, progress = 0, last = 0, rafId = 0, visible = false, revealed = false, builtK = 0;
    var LAP_MS = 42000, paused = false;

    function place(t) {
      var at = parts.route.getPointAtLength(t * length);
      var ahead = parts.route.getPointAtLength(Math.min(length, t * length + 4));
      var facing = ahead.x < at.x - 0.2 ? -1 : 1;
      parts.ship.setAttribute("transform", "translate(" + at.x.toFixed(1) + " " + (at.y - 2).toFixed(1) + ")");
      parts.shipInner.setAttribute("transform", "scale(" + facing + " 1)");
    }

    function frame(now) {
      if (!last) last = now;
      progress = (progress + (now - last) / LAP_MS) % 1;
      last = now;
      place(progress);
      rafId = visible ? requestAnimationFrame(frame) : 0;
    }

    function start() {
      if (reduceMotion.matches || paused || rafId || !visible) return;
      last = 0;
      rafId = requestAnimationFrame(frame);
    }

    function stop() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    }

    function showRoute(animate) {
      var len = parts.reveal.getTotalLength();
      parts.reveal.style.strokeDasharray = len + " " + len;
      if (!animate) {
        parts.reveal.style.strokeDashoffset = "0";
        return;
      }
      parts.reveal.style.strokeDashoffset = "0";
      if (parts.reveal.animate) {
        parts.reveal.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 2600, easing: "cubic-bezier(0.45, 0, 0.25, 1)" });
      }
    }

    function build() {
      stop();
      var layout = mq.matches ? LAYOUTS.tall : LAYOUTS.wide;
      builtK = layout.w / Math.max(1, svg.clientWidth || layout.w);
      parts = drawChart(svg, layout, builtK);
      length = parts.route.getTotalLength();
      if (reduceMotion.matches) {
        place(0);
        showRoute(false);
      } else {
        place(progress);
        if (revealed) showRoute(false);
        else {
          var len = parts.reveal.getTotalLength();
          parts.reveal.style.strokeDasharray = len + " " + len;
          parts.reveal.style.strokeDashoffset = String(len);
        }
      }
      start();
    }

    var pauseBtn = document.querySelector(".chart__pause");
    if (pauseBtn) pauseBtn.addEventListener("click", function () {
      paused = !paused;
      pauseBtn.setAttribute("aria-pressed", String(paused));
      svg.classList.toggle("is-paused", paused);
      if (paused) stop(); else start();
    });

    build();
    // label widths change once the web fonts arrive, so measure again then
    var fontsReady = (document.fonts && document.fonts.status !== "loaded") ? document.fonts.ready.then(build) : Promise.resolve();
    if (mq.addEventListener) mq.addEventListener("change", build);
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", build);

    // redraw the labels when the chart's width changes enough to matter
    if ("ResizeObserver" in window) {
      var pending = 0;
      new ResizeObserver(function () {
        clearTimeout(pending);
        pending = setTimeout(function () {
          var layout = mq.matches ? LAYOUTS.tall : LAYOUTS.wide;
          var k = layout.w / Math.max(1, svg.clientWidth || layout.w);
          if (Math.abs(k - builtK) / builtK > 0.08) build();
        }, 150);
      }).observe(svg);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible && !revealed) {
          revealed = true;
          fontsReady.then(function () { showRoute(!reduceMotion.matches); });
        }
        if (visible) start(); else stop();
      }, { threshold: 0.2 }).observe(svg);
    } else {
      visible = true;
      revealed = true;
      showRoute(false);
      start();
    }
  }

  setupChart();

  var toggle = document.querySelector(".nav__toggle");
  var list = document.getElementById("nav-list");
  if (toggle && list) {
    var setOpen = function (open) {
      list.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Close" : "Menu";
    };
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    list.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });
    // close when a tap lands outside the menu, when focus leaves it, or when the screen gets wide
    document.addEventListener("click", function (e) {
      if (toggle.getAttribute("aria-expanded") === "true" && !e.target.closest(".nav")) setOpen(false);
    });
    document.querySelector(".nav").addEventListener("focusout", function (e) {
      if (e.relatedTarget && !e.relatedTarget.closest(".nav")) setOpen(false);
    });
    window.matchMedia("(min-width: 761px)").addEventListener("change", function (e) {
      if (e.matches) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  // Underline the nav link for the section that has reached the top of the screen.
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav__list a"));
  var sections = links.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
  if (links.length) {
    var ticking = false;
    var mark = function () {
      ticking = false;
      var line = 64 + 24 + 1; // header height plus the scroll offset
      var current = -1;
      sections.forEach(function (sec, i) {
        if (sec && sec.getBoundingClientRect().top <= line) current = i;
      });
      // at the very bottom, the last section counts even if its top never reaches the line
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = sections.length - 1;
      links.forEach(function (a, i) {
        if (i === current) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(mark); }
    }, { passive: true });
    window.addEventListener("resize", mark);
    mark();
  }
})();
