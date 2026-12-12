/* v7: living character background, project scenes drawn in characters, and interface motion. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");
  var still = doc.classList.contains("still");
  function moving() { return !still && !reducedMq.matches; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  var GLYPHS = "abcdefghijklmnopqrstuvwxyz0123456789{}[]()<>/=+-*#$%&;:._|";
  function glyph() { return GLYPHS.charAt((Math.random() * GLYPHS.length) | 0); }
  var css = getComputedStyle(doc);
  var COL = {
    bg: css.getPropertyValue("--bg").trim() || "#18181D",
    fg: css.getPropertyValue("--fg").trim() || "#E8E8EC",
    mut: css.getPropertyValue("--mut").trim() || "#9A9AA6",
    sig: css.getPropertyValue("--sig").trim() || "#9B8CFF"
  };
  var MONO = '"Martian Mono", ui-monospace, Menlo, monospace';

  /* value noise */
  function hash(x, y) { var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  /* ---------------- living background ---------------- */
  var BG = (function () {
    var cv = document.querySelector(".bg");
    if (!cv || !cv.getContext) return null;
    var ctx = cv.getContext("2d");
    var W = 0, H = 0, dpr = 1, phone = false;
    var layers = [], packets = [], taps = [];
    var raf = 0, last = 0, acc = 0, t = 0;
    var scrollY = window.scrollY || 0, vel = 0, flood = 0;
    var LAY = [
      { cell: 13, size: 10, alpha: .12, speed: 6, par: .05, fill: .085 },
      { cell: 17, size: 12, alpha: .2, speed: 10, par: .1, fill: .07 },
      { cell: 23, size: 15, alpha: .3, speed: 16, par: .2, fill: .05 }
    ];
    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth; H = window.innerHeight;
      phone = W < 700;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textBaseline = "top";
      layers = LAY.map(function (L) {
        var cols = Math.ceil(W / L.cell) + 1, span = H + L.cell * 4;
        var n = Math.round(cols * (span / L.cell) * L.fill * (phone ? .85 : 1));
        var g = [];
        for (var i = 0; i < n; i++) {
          g.push({ c: (Math.random() * cols) | 0, y: Math.random() * span, ch: glyph(), next: Math.random() * 8, v: Math.random() < .05, ph: Math.random() * 6.28 });
        }
        return { L: L, g: g, span: span };
      });
      packets = [];
      var np = phone ? 4 : 7;
      for (var k = 0; k < np; k++) packets.push(spawn({}, true));
    }
    function spawn(p, anywhere) {
      var cell = 17;
      p.h = Math.random() < .62;
      p.dir = Math.random() < .5 ? 1 : -1;
      p.len = 6 + ((Math.random() * 9) | 0);
      p.speed = rnd(80, 140);
      p.chs = []; for (var i = 0; i < p.len; i++) p.chs.push(glyph());
      p.swap = 0;
      if (p.h) {
        p.line = Math.floor(Math.random() * (H / cell)) * cell;
        p.pos = anywhere ? Math.random() * W : (p.dir > 0 ? -p.len * cell : W + p.len * cell);
      } else {
        p.line = Math.floor(Math.random() * (W / cell)) * cell;
        p.pos = anywhere ? Math.random() * H : (p.dir > 0 ? -p.len * cell : H + p.len * cell);
      }
      return p;
    }
    function step(dt) {
      t += dt;
      vel *= Math.pow(.02, dt * 2.5);
      for (var li = 0; li < layers.length; li++) {
        var ly = layers[li], L = ly.L, g = ly.g;
        for (var i = 0; i < g.length; i++) {
          var q = g[i];
          q.y -= L.speed * dt;
          if (q.y < 0) q.y += ly.span;
          q.next -= dt;
          if (q.next <= 0) { q.ch = glyph(); q.next = rnd(4, 14); }
        }
      }
      for (var k = 0; k < packets.length; k++) {
        var p = packets[k];
        p.pos += p.dir * p.speed * dt;
        p.swap -= dt;
        if (p.swap <= 0) { p.chs[(Math.random() * p.len) | 0] = glyph(); p.swap = .08; }
        var lim = p.h ? W : H, tail = p.len * 17;
        if ((p.dir > 0 && p.pos - tail > lim) || (p.dir < 0 && p.pos + tail < 0)) spawn(p, false);
      }
      for (var r = taps.length - 1; r >= 0; r--) {
        var T = taps[r], age = t - T.t0;
        if (age > 1.1) { taps.splice(r, 1); continue; }
        for (var m = 0; m < T.cells.length; m++) {
          var C = T.cells[m];
          if (age > C.d && age < C.s && t >= C.nx) { C.ch = glyph(); C.nx = t + .05; }
        }
      }
    }
    var rects = [];
    function measure() {
      var sy0 = window.scrollY || 0;
      rects = [].map.call(document.querySelectorAll(".hero__text, .sec__note, .job__what, .job > p:not([class]), .job__name, .acc, .end__lede, .end__link, .sec__h"), function (el) {
        var b = el.getBoundingClientRect();
        return [b.left - 10, b.top + sy0 - 10, b.right + 10, b.bottom + sy0 + 10];
      });
    }
    function calm(x, Y, vis) {
      var f = 1;
      for (var i = 0; i < vis.length; i++) {
        var q = vis[i];
        if (x < q[0] || x > q[2] || Y < q[1] || Y > q[3]) continue;
        var d = Math.min(x - q[0], q[2] - x, Y - q[1], q[3] - Y);
        var v = 1 - Math.min(1, d / 60) * .78;
        if (v < f) f = v;
      }
      return f;
    }
    function vign(x) {
      if (W < 760) return .8;
      var c0 = Math.max(0, (W - 1200) / 2), c1 = Math.min(W, (W + 1200) / 2);
      if (x > c0 && x < c1) return .74;
      var d = x <= c0 ? c0 - x : x - c1;
      return .74 + .26 * Math.min(1, d / 140);
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      var sy = window.scrollY || 0;
      var vis = rects.filter(function (q) { return q[3] > sy - 30 && q[1] < sy + H + 30; });
      var boost = 1 + Math.min(.8, Math.abs(vel) / 2500);
      var fl = 1 + flood * 2.4;
      var streak = clamp(Math.abs(vel) / 2400, 0, 1);
      for (var li = 0; li < layers.length; li++) {
        var ly = layers[li], L = ly.L, g = ly.g, span = ly.span;
        ctx.font = L.size + "px " + MONO;
        var off = sy * L.par;
        for (var pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass ? COL.sig : COL.mut;
          for (var i = 0; i < g.length; i++) {
            var q = g[i];
            if (q.v !== !!pass) continue;
            var y = ((q.y - off) % span + span) % span - L.cell * 2;
            if (y < -L.cell || y > H) continue;
            var x = q.c * L.cell;
            var n = vnoise(x * .0042 + t * .03, (y + off) * .0042 - t * .015);
            var a = L.alpha * (.35 + 1.25 * n) * (.8 + .2 * Math.sin(t * 1.7 + q.ph)) * fl * boost * vign(x);
            if (vis.length && !flood) a *= calm(x, y + sy, vis);
            if (pass) a *= 1.5;
            if (a < .02) continue;
            ctx.globalAlpha = a > 1 ? 1 : a;
            ctx.fillText(q.ch, x, y);
            if (streak > .05 && li > 0) {
              var dy = vel > 0 ? -1 : 1;
              ctx.globalAlpha = a * .45 * streak;
              ctx.fillText(q.ch, x, y + dy * L.cell * .6 * streak * (li + 1));
              ctx.globalAlpha = a * .2 * streak;
              ctx.fillText(q.ch, x, y + dy * L.cell * 1.3 * streak * (li + 1));
            }
          }
        }
      }
      /* packets */
      ctx.font = "12px " + MONO;
      for (var k = 0; k < packets.length; k++) {
        var p = packets[k];
        for (var j = 0; j < p.len; j++) {
          var d = p.pos - p.dir * j * 17;
          var px = p.h ? d : p.line, py = p.h ? p.line : d;
          if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
          var fa = (1 - j / p.len);
          ctx.globalAlpha = (j === 0 ? .62 : .46 * fa) * (1 + flood) * (vis.length && !flood ? calm(px, py + sy, vis) : 1);
          ctx.fillStyle = j === 0 ? COL.fg : COL.sig;
          ctx.fillText(p.chs[j], px, py);
        }
      }
      /* tap: characters scramble and settle around the tap, four violet runs leave along the row and column */
      ctx.font = "12px " + MONO;
      for (var r = 0; r < taps.length; r++) {
        var T = taps[r], age = t - T.t0;
        for (var m = 0; m < T.cells.length; m++) {
          var C = T.cells[m];
          if (age < C.d) continue;
          var cx = T.x + C.dc * 17, cy = T.y + C.dr * 17, a;
          if (age < C.s) { ctx.fillStyle = COL.sig; a = .8; }
          else { ctx.fillStyle = COL.fg; a = .85 * (1 - clamp((age - C.s) / .45, 0, 1)); }
          if (vis.length) a *= Math.max(.35, calm(cx, cy + sy, vis));
          if (a < .02) continue;
          ctx.globalAlpha = a;
          ctx.fillText(C.ch, cx, cy);
        }
        var life = 1 - clamp(age / 1.05, 0, 1), dist = 17 + easeOut(clamp(age / 1.05, 0, 1)) * T.reach;
        for (var k = 0; k < 4; k++) {
          var ux = k === 0 ? 1 : k === 1 ? -1 : 0, uy = k === 2 ? 1 : k === 3 ? -1 : 0;
          for (var j = 0; j < T.runs[k].length; j++) {
            var dd = dist - j * 17;
            if (dd < 17) break;
            var rx = T.x + ux * dd, ry = T.y + uy * dd;
            ctx.globalAlpha = (j === 0 ? .7 : .5 * (1 - j / T.runs[k].length)) * life * (vis.length ? Math.max(.35, calm(rx, ry + sy, vis)) : 1);
            ctx.fillStyle = j === 0 ? COL.fg : COL.sig;
            ctx.fillText(T.runs[k][j], rx, ry);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
    function frame(now) {
      raf = 0;
      if (!last) last = now;
      var dt = Math.min(.1, (now - last) / 1000);
      last = now;
      acc += dt;
      if (acc >= 1 / 30) { step(acc); draw(); acc = 0; }
      if (running()) raf = requestAnimationFrame(frame);
    }
    function running() { return moving() && !document.hidden; }
    function start() { if (!raf && running()) { last = 0; raf = requestAnimationFrame(frame); } }
    function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function staticFrame() { flood = 0; t = 4; draw(); }
    var rt = 0;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(function () { build(); measure(); if (!running()) staticFrame(); }, 150);
    });
    var lastY = scrollY, lastT = performance.now();
    window.addEventListener("scroll", function () {
      var now = performance.now(), y = window.scrollY || 0, dtm = Math.max(16, now - lastT);
      var v = (y - lastY) / dtm * 1000;
      vel = vel * .6 + v * .4;
      lastY = y; lastT = now;
      if (!running()) draw();
    }, { passive: true });
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
    document.addEventListener("pointerdown", function (e) {
      if (!running() || e.button > 0) return;
      var gx = Math.round(e.clientX / 17) * 17, gy = Math.round(e.clientY / 17) * 17 - 6;
      var cells = [], seen = {}, want = phone ? 11 : 17, tries = 0;
      while (cells.length < want && tries++ < 200) {
        var dc = Math.round((Math.random() + Math.random() + Math.random() - 1.5) * 3.2);
        var dr = Math.round((Math.random() + Math.random() + Math.random() - 1.5) * 2.4);
        var key = dc + "," + dr;
        if (seen[key]) continue;
        seen[key] = 1;
        var d = Math.random() * .16;
        cells.push({ dc: dc, dr: dr, d: d, s: d + rnd(.22, .5), ch: glyph(), nx: 0 });
      }
      var runs = [];
      for (var k = 0; k < 4; k++) { var rr = []; for (var j = 0; j < 4 + ((Math.random() * 3) | 0); j++) rr.push(glyph()); runs.push(rr); }
      taps.push({ x: gx, y: gy, t0: t, cells: cells, runs: runs, reach: phone ? 150 : 230 });
      if (taps.length > 5) taps.shift();
    }, { passive: true });
    build();
    measure();
    if (running()) start(); else staticFrame();
    return {
      measure: function () { measure(); if (!running()) draw(); },
      start: start, stop: stop, staticFrame: staticFrame,
      setFlood: function (f) { flood = f; }
    };
  })();

  /* ---------------- rolling letters ---------------- */
  function rollify(host) {
    var nodes = [];
    host.childNodes.forEach(function (n) { if (n.nodeType === 3 && n.nodeValue.trim()) nodes.push(n); });
    nodes.forEach(function (n) {
      var txt = n.nodeValue.replace(/\s+/g, " ");
      var lead = /^\s/.test(txt), trail = /\s$/.test(txt);
      txt = txt.trim();
      var frag = document.createDocumentFragment();
      if (lead) frag.appendChild(document.createTextNode(" "));
      var rw = document.createElement("span");
      rw.className = "rw"; rw.setAttribute("aria-hidden", "true");
      for (var i = 0; i < txt.length; i++) {
        var l = document.createElement("span");
        l.className = "l"; l.style.setProperty("--i", i);
        l.textContent = txt.charAt(i) === " " ? "\u00a0" : txt.charAt(i);
        rw.appendChild(l);
      }
      var sr = document.createElement("span");
      sr.className = "sr"; sr.textContent = txt;
      frag.appendChild(rw); frag.appendChild(sr);
      if (trail) frag.appendChild(document.createTextNode(" "));
      host.replaceChild(frag, n);
    });
  }
  document.querySelectorAll(".roll, .roll__t, .end__t").forEach(rollify);

  /* ---------------- press bursts ---------------- */
  var BURST = ".btn, .card, .chips li, .acc__btn, .end__link, .scene__dots button, .pause, .menu, .lnk, .nav a, .logo";
  document.addEventListener("pointerdown", function (e) {
    if (!moving() || e.button > 0) return;
    var el = e.target.closest && e.target.closest(BURST);
    if (!el) return;
    var n = 7;
    for (var i = 0; i < n; i++) {
      var s = document.createElement("span");
      s.className = "burst"; s.setAttribute("aria-hidden", "true");
      s.textContent = glyph();
      var ang = (i / n) * Math.PI * 2 + Math.random() * .6, dist = rnd(22, 48);
      s.style.setProperty("--x", (e.clientX - 4) + "px");
      s.style.setProperty("--y", (e.clientY - 8) + "px");
      s.style.setProperty("--dx", Math.round(Math.cos(ang) * dist) + "px");
      s.style.setProperty("--dy", Math.round(Math.sin(ang) * dist) + "px");
      document.body.appendChild(s);
      s.addEventListener("animationend", function () { this.remove(); });
    }
  }, { passive: true });

  /* ---------------- header: solid, progress, nav line, spy, menu ---------------- */
  var bar = document.querySelector(".bar");
  var prog = document.querySelector(".bar__progress i");
  var nav = document.getElementById("nav");
  var navLine = document.querySelector(".nav__line");
  var navLinks = [].slice.call(document.querySelectorAll(".nav a"));
  var current = null;
  function placeLine(a) {
    if (!navLine) return;
    if (!a || window.innerWidth <= 760) { navLine.classList.remove("is-on"); return; }
    navLine.style.width = (a.offsetWidth - 24) + "px";
    navLine.style.transform = "translateX(" + (a.offsetLeft + 12) + "px)";
    navLine.classList.add("is-on");
  }
  navLinks.forEach(function (a) {
    a.addEventListener("mouseenter", function () { placeLine(a); });
    a.addEventListener("mouseleave", function () { placeLine(current); });
    a.addEventListener("focus", function () { placeLine(a); });
    a.addEventListener("blur", function () { placeLine(current); });
  });
  function onScroll() {
    var y = window.scrollY || 0, max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.classList.toggle("is-solid", y > 0);
    if (prog) prog.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0) + ")";
    var mid = window.innerHeight * .4, cur = null;
    navLinks.forEach(function (a) {
      var s = document.querySelector(a.getAttribute("href"));
      if (s) { var r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) cur = a; }
    });
    if (cur !== current) {
      navLinks.forEach(function (a) { a.toggleAttribute("aria-current", a === cur); if (a === cur) a.setAttribute("aria-current", "true"); });
      current = cur;
      placeLine(current);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () { placeLine(current); onScroll(); });
  onScroll();

  var menuBtn = document.querySelector(".menu");
  function setMenu(open) {
    if (!menuBtn) return;
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    menuBtn.querySelector(".menu__text").textContent = open ? "Close" : "Menu";
    nav.classList.toggle("is-open", open);
    bar.classList.toggle("is-menu", open);
    document.body.style.overflow = open ? "hidden" : "";
  }
  if (menuBtn) {
    menuBtn.addEventListener("click", function () { setMenu(menuBtn.getAttribute("aria-expanded") !== "true"); });
    navLinks.forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") { setMenu(false); menuBtn.focus(); } });
    window.addEventListener("resize", function () { if (window.innerWidth > 760) setMenu(false); });
  }

  /* ---------------- reveals and counters ---------------- */
  document.querySelectorAll(".chips").forEach(function (ul) {
    [].forEach.call(ul.children, function (li, i) { li.style.setProperty("--c", i); });
  });
  document.querySelectorAll(".wins .rv, .stats.rv").forEach(function (el, i) { el.style.setProperty("--d", (i % 2) * 120 + "ms"); });
  var heroRv = document.querySelectorAll(".hero .rv");
  heroRv.forEach(function (el, i) { el.style.setProperty("--d", i * 90 + "ms"); });
  function countUp(el) {
    var to = +el.getAttribute("data-to");
    if (!moving()) { el.textContent = to.toLocaleString("en-US"); return; }
    var t0 = performance.now(), dur = 1200;
    (function tick(now) {
      var u = clamp((now - t0) / dur, 0, 1), e = u === 1 ? 1 : 1 - Math.pow(2, -10 * u);
      el.textContent = Math.round(to * e).toLocaleString("en-US");
      if (u < 1) requestAnimationFrame(tick);
    })(t0);
  }
  function decode(el) {
    if (!el || !moving()) return;
    var txt = el.textContent, t0 = performance.now(), A = "abcdefghijklmnopqrstuvwxyz";
    el.setAttribute("aria-label", txt);
    (function tick(now) {
      var e = now - t0, out = "";
      for (var i = 0; i < txt.length; i++) out += e > 260 + i * 70 ? txt.charAt(i) : A.charAt((Math.random() * 26) | 0);
      el.textContent = out;
      if (e < 260 + txt.length * 70) requestAnimationFrame(tick); else { el.textContent = txt; el.removeAttribute("aria-label"); }
    })(t0);
  }
  function startReveals() {
    var items = document.querySelectorAll(".rv, .mask");
    if (!("IntersectionObserver" in window)) { items.forEach(function (el) { el.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        if (en.target.classList.contains("mask")) decode(en.target.querySelector("span"));
        en.target.querySelectorAll && en.target.querySelectorAll(".count").forEach(countUp);
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- accordions ---------------- */
  document.querySelectorAll(".acc__btn").forEach(function (b) {
    b.addEventListener("click", function () {
      var li = b.parentNode, open = !li.classList.contains("is-open");
      li.classList.toggle("is-open", open);
      b.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });

  /* ---------------- project scenes in characters ---------------- */
  var NAMES = ["CrownZero", "Recall", "PayGate", "Tesseract", "PQWM", "Sentri"];
  var IDS = ["crownzero", "recall", "paygate", "tesseract", "pqwm", "sentri"];

  function Grid(C, R) {
    this.C = C; this.R = R; this.ch = new Array(C * R); this.co = new Uint8Array(C * R); this.al = new Float32Array(C * R);
  }
  Grid.prototype.clear = function () { this.ch.fill(""); this.al.fill(0); };
  Grid.prototype.put = function (x, y, c, col, a) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.C || y >= this.R || !c) return;
    var k = y * this.C + x; this.ch[k] = c; this.co[k] = col || 0; this.al[k] = a == null ? 1 : a;
  };
  Grid.prototype.text = function (x, y, s, col, a) { for (var i = 0; i < s.length; i++) if (s[i] !== " ") this.put(x + i, y, s[i], col, a); };
  Grid.prototype.hline = function (x0, x1, y, c, col, a) { if (x1 < x0) { var t = x0; x0 = x1; x1 = t; } for (var x = Math.round(x0); x <= x1; x++) this.put(x, y, c, col, a); };
  Grid.prototype.vline = function (x, y0, y1, c, col, a) { if (y1 < y0) { var t = y0; y0 = y1; y1 = t; } for (var y = Math.round(y0); y <= y1; y++) this.put(x, y, c, col, a); };
  Grid.prototype.box = function (x, y, w, h, col, a) {
    this.hline(x + 1, x + w - 2, y, "-", col, a); this.hline(x + 1, x + w - 2, y + h - 1, "-", col, a);
    this.vline(x, y + 1, y + h - 2, "|", col, a); this.vline(x + w - 1, y + 1, y + h - 2, "|", col, a);
    this.put(x, y, "+", col, a); this.put(x + w - 1, y, "+", col, a); this.put(x, y + h - 1, "+", col, a); this.put(x + w - 1, y + h - 1, "+", col, a);
  };
  Grid.prototype.line = function (x0, y0, x1, y1, col, a) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
    var c = dy === 0 ? "-" : dx === 0 ? "|" : (dy * 2 < dx ? "-" : dx * 2 < dy ? "|" : ((sx === sy) ? "\\" : "/"));
    for (var n = 0; n < 400; n++) {
      if (this.ch[y0 * this.C + x0] !== "+" || x0 < 0 || y0 < 0 || x0 >= this.C || y0 >= this.R) this.put(x0, y0, c, col, a);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  };
  function center(g, y, s, col, a) { g.text(Math.floor((g.C - s.length) / 2), y, s, col, a); }
  function fr(x) { return x - Math.floor(x); }

  var M = 0, F = 1, S = 2; /* muted, text, violet */
  var SCENES = [
    /* CrownZero: an arena, units moving down two lanes, a move picked in milliseconds */
    function (g, t) {
      var C = g.C, R = g.R, top = 1, bot = R - 4, l = 2, r = C - 3;
      g.box(l, top, r - l + 1, bot - top + 1, M, .7);
      var mid = Math.round((top + bot) / 2);
      for (var x = l + 1; x < r; x++) g.put(x, mid, "=", M, .55);
      var laneA = Math.round(l + (r - l) * .27), laneB = Math.round(l + (r - l) * .73), kx = Math.round((l + r) / 2);
      g.text(laneA - 1, mid, "###", M, .8); g.text(laneB - 1, mid, "###", M, .8);
      g.text(laneA - 1, top + 2, "[T]", M, .9); g.text(laneB - 1, top + 2, "[T]", M, .9); g.text(kx - 2, top + 1, "[KK]", M, .9);
      g.text(laneA - 1, bot - 2, "[T]", S, 1); g.text(laneB - 1, bot - 2, "[T]", S, 1); g.text(kx - 2, bot - 1, "[KK]", S, 1);
      var travel = bot - top - 6;
      var units = [[laneA, 0, "k", S], [laneB, .35, "g", S], [laneA, .62, "a", S], [laneB, .5, "x", M], [laneA, .15, "w", M], [laneB, .85, "m", M]];
      for (var u = 0; u < units.length; u++) {
        var U = units[u], p = fr(t * .11 + U[1]);
        var y = U[3] === S ? bot - 3 - p * travel : top + 3 + p * travel;
        var off = Math.round(Math.sin(t * 2 + u) * .6);
        g.put(U[0] + off + (U[3] === S ? -2 : 2), y, U[2], U[3], 1);
        if (U[3] === S) g.put(U[0] + off - 2, y + 1, ".", S, .5);
        else g.put(U[0] + off + 2, y - 1, ".", M, .5);
      }
      var blink = fr(t * .7) < .2;
      if (blink) { g.text(laneA - 2, mid - 1, "\\|/", S, .9); g.text(laneA - 2, mid + 1, "/|\\", S, .9); }
      var ms = (2.75 + fr(t * .37) * 1.15).toFixed(2);
      var el = Math.floor(fr(t * .12) * 10);
      g.text(l, R - 2, "move picked in " + ms + " ms", F, .95);
      var bar = "elixir [" + "##########".slice(0, el) + "----------".slice(el) + "]";
      if (C - bar.length - 3 > l + 26) g.text(C - bar.length - 3, R - 2, bar, S, .9);
    },
    /* Recall: today's mistakes linked to the earlier answer they repeat */
    function (g, t) {
      var C = g.C, R = g.R, lx = 2, rx = Math.max(Math.round(C * .56), lx + 24);
      g.text(lx, 1, "today", F, .95); g.text(rx, 1, C - rx > 18 ? "earlier attempts" : "earlier", F, .95);
      g.hline(lx, lx + 16, 2, "-", M, .5); g.hline(rx, C - 3, 2, "-", M, .5);
      var rows = Math.min(8, Math.floor((R - 7) / 2));
      var todays = ["q03  B  wrong", "q07  D  right", "q11  A  wrong", "q12  C  right", "q15  A  wrong", "q18  B  right", "q19  C  wrong", "q20  D  right"];
      var earl = ["try 1  q11  A", "try 1  q04  C", "try 2  q03  B", "try 2  q09  D", "try 2  q15  C", "try 3  q19  C", "try 3  q02  A", "try 3  q16  B"];
      var links = [[0, 2], [2, 0], [6, 5]];
      var cur = Math.floor(t / 2.4) % (links.length + 1), ph = fr(t / 2.4);
      for (var i = 0; i < rows; i++) {
        var y = 4 + i * 2;
        var on = cur < links.length && (links[cur][0] === i);
        var onR = cur < links.length && (links[cur][1] === i);
        g.text(lx, y, todays[i], on ? S : M, on ? 1 : .7);
        g.text(rx, y, earl[i].slice(0, C - rx - 2), onR ? S : M, onR ? 1 : .6);
      }
      if (cur < links.length) {
        var a = links[cur], y0 = 4 + a[0] * 2, y1 = 4 + a[1] * 2, x0 = lx + 14, x1 = rx - 2, xm = Math.round((x0 + x1) / 2);
        var grow = clamp(ph * 2.2, 0, 1), total = (xm - x0) + Math.abs(y1 - y0) + (x1 - xm), n = Math.round(total * grow), k = 0;
        for (var x = x0; x <= xm && k < n; x++, k++) g.put(x, y0, "-", S, .9);
        for (var yy = y0; yy !== y1 && k < n; yy += (y1 > y0 ? 1 : -1), k++) g.put(xm, yy, "|", S, .9);
        for (var x2 = xm; x2 <= x1 && k < n; x2++, k++) g.put(x2, y1, "-", S, .9);
        if (grow >= 1) g.put(x1, y1, ">", S, 1);
        if (grow >= 1) g.text(lx, R - 2, C > 48 ? "came back: same answer as an earlier attempt" : "came back: matches an earlier try", F, .95);
      } else {
        g.text(lx, R - 2, C > 36 ? "q07 is new, so it is not flagged" : "q07 is new, not flagged", M, .85);
      }
    },
    /* PayGate: requests stop at a policy gate, big ones wait for a person, every call gets a receipt */
    function (g, t) {
      var C = g.C, R = g.R;
      var ax = 1, aw = 9, gx = Math.round(C * .48), api = C - 9;
      var lanes = Math.max(2, Math.min(4, Math.floor((R - 7) / 3)));
      var y0 = 3;
      g.box(ax, 1, aw, R - 5, M, .7);
      g.text(ax + 2, 2, "agent", F, .9);
      g.box(gx - 1, 1, 9, R - 5, S, .8); g.text(gx + 1, 2, "gate", S, 1);
      g.box(api, 1, 8, R - 5, M, .7); g.text(api + 2, 2, "api", F, .9);
      var amounts = ["$12", "$480", "$35", "$1200"], big = [false, true, false, true];
      for (var i = 0; i < lanes; i++) {
        var y = y0 + 2 + i * 3, per = 6, p = fr(t / per + i * .27), s = p * per;
        var startX = ax + aw + 1, gateX = gx - 1 - amounts[i].length - 3, endX = api - amounts[i].length - 4;
        var x, label = amounts[i] + " ->", col = M, note = "";
        var hold = big[i] ? 1.8 : 0, t1 = 1.6;
        if (s < t1) x = startX + (gateX - startX) * (s / t1);
        else if (s < t1 + .5 + hold) { x = gateX; col = big[i] ? S : F; note = big[i] ? "ask a person" : "policy ok"; }
        else { var u = clamp((s - t1 - .5 - hold) / 1.6, 0, 1); x = gateX + (endX - gateX) * u; col = F; if (u >= 1) note = "receipt signed"; }
        g.hline(startX, api - 2, y, ".", M, .25);
        g.text(Math.round(x), y, label, col, 1);
        if (note) g.text(note === "receipt signed" ? Math.max(gx + 9, api - note.length - 2) : gx + 9, y + 1, note, note === "ask a person" ? S : M, .9);
      }
      var n = 40 + Math.floor(t / 1.5) % 60;
      g.text(1, R - 2, "each request runs at most once  #" + ("000" + n).slice(-4), F, .9);
    },
    /* Tesseract: a rotating four-dimensional cube drawn in characters */
    function (g, t, asp) {
      var C = g.C, R = g.R, cx = C / 2, cy = (R - 3) / 2;
      var sc = Math.min(C / asp, R - 4) * .3;
      var a = t * .5, b = t * .33, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      var P = [];
      for (var i = 0; i < 16; i++) {
        var x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, w = i & 8 ? 1 : -1;
        var x1 = x * ca - w * sa, w1 = x * sa + w * ca;
        var y1 = y * cb - z * sb, z1 = y * sb + z * cb;
        var k4 = 2.2 / (3 - w1), X = x1 * k4, Y = y1 * k4, Z = z1 * k4;
        var k3 = 3 / (4.2 - Z);
        P.push([cx + X * k3 * sc * asp, cy + Y * k3 * sc, w1]);
      }
      for (var p = 0; p < 16; p++) for (var bit = 1; bit < 16; bit <<= 1) {
        var q = p | bit; if (q === p) continue;
        var inner = P[p][2] < 0 && P[q][2] < 0;
        g.line(P[p][0], P[p][1], P[q][0], P[q][1], inner ? M : S, inner ? .55 : .85);
      }
      for (var v = 0; v < 16; v++) g.put(P[v][0], P[v][1], "o", F, 1);
      var cap = "71 candidates, 14 shipped, 0 of 294 wrong solutions passed";
      if (cap.length > C - 2) cap = "14 of 71 shipped, 0 of 294 wrong passed";
      if (cap.length > C - 2) cap = "14 of 71 tasks shipped";
      g.text(1, R - 2, cap, F, .9);
    },
    /* PQWM: one encrypted file, an envelope per recipient, a leaked copy traced back */
    function (g, t) {
      var C = g.C, R = g.R, n = Math.max(2, Math.min(4, Math.floor((R - 6) / 3)));
      var fx = 1, fy = Math.round((R - 3) / 2) - 1;
      g.box(fx, fy - 1, 10, 3, F, .9); g.text(fx + 2, fy, "file", F, 1);
      var ex = Math.round(C * .3);
      g.box(ex, fy - 1, 13, 3, S, .9); g.text(ex + 2, fy, "aes-256", S, 1);
      g.line(fx + 10, fy, ex - 1, fy, M, .6);
      var rx = C - 15, cyc = 8, s = fr(t / cyc) * cyc, leak = 1 + (Math.floor(t / cyc) % n);
      for (var i = 0; i < n; i++) {
        var y = 2 + Math.round(i * (R - 7) / Math.max(1, n - 1));
        var reach = clamp((s - i * .4) / 1.2, 0, 1);
        if (reach > 0) {
          var mx = ex + 13, x2 = Math.round(mx + (rx - 2 - mx) * reach);
          var traced = s > 5 && i + 1 === leak;
          g.line(mx, fy, x2, y, traced ? S : M, traced ? 1 : .5);
        }
        var traced2 = s > 5 && i + 1 === leak;
        g.box(rx, y - 1, 13, 3, traced2 ? S : M, traced2 ? 1 : .7);
        g.text(rx + 2, y, "r" + (i + 1) + " kem", traced2 ? S : F, .95);
        if (s > 3) g.put(rx + 10, y, "*", S, .9);
      }
      if (s > 4) g.text(1, R - 3, "leaked copy found", M, .9);
      g.text(1, R - 2, s > 5 ? "its mark points to r" + leak : "every copy carries an invisible mark", s > 5 ? S : F, .95);
    },
    /* Sentri: a probe walks the endpoints, a judge records only measured hits */
    function (g, t) {
      var C = g.C, R = g.R;
      var eps = ["/login", "/search?q=", "/api/cart", "/api/orders/{id}", "/api/user/{id}", "/admin", "/upload", "/reset"];
      var res = ["200 ok", "200 ok", "200 ok", "hit, evidence saved", "200 ok", "403 ok", "200 ok", "hit, evidence saved"];
      var rows = Math.min(eps.length, R - 6);
      g.text(1, 1, "plan: act like a hostile user", F, .95);
      g.hline(1, C - 2, 2, "-", M, .5);
      var per = 1.1, cur = Math.floor(t / per) % (rows + 2), hits = 0;
      for (var i = 0; i < rows; i++) {
        var y = 3 + i;
        var done = i < cur, on = i === cur;
        g.text(3, y, eps[i].slice(0, Math.max(6, Math.floor(C * .45))), on ? F : M, on ? 1 : .7);
        if (on) g.put(1, y, ">", S, 1);
        if (done) {
          var hit = res[i].indexOf("hit") === 0; if (hit) hits++;
          var tx = Math.max(Math.floor(C * .5), 22);
          g.text(tx, y, res[i].slice(0, C - tx - 1), hit ? S : M, hit ? 1 : .6);
        } else if (on) {
          var dots = ".".repeat(1 + Math.floor(fr(t / per) * 3));
          g.text(Math.max(Math.floor(C * .5), 22), y, "judging" + dots, M, .8);
        }
      }
      g.text(1, R - 2, "ledger: " + hits + " confirmed, checked again next run", F, .9);
    },
    /* contact banner: GitHub spelled in characters with a bright wave running through it */
    function (g, t, asp) {
      var m = bannerMask(g.C, g.R, asp), C = g.C, R = g.R;
      var span = C * .6 + R * 1.2, wave = (fr(t / 6) * (span + 40)) - 20;
      for (var y = 0; y < R; y++) for (var x = 0; x < C; x++) {
        var k = y * C + x, d = Math.abs(x * .6 + y * 1.2 - wave);
        if (m[k]) {
          if (d < 2.6) g.put(x, y, "#", S, 1);
          else g.put(x, y, "#", F, d < 9 ? .95 : .72);
        } else if ((x + y) % 2 === 0) {
          g.put(x, y, ".", M, d < 3 ? .5 : .15);
        }
      }
    }
  ];
  var maskCache = {};
  function bannerMask(C, R, asp) {
    var key = C + "x" + R;
    if (maskCache[key]) return maskCache[key];
    var k = 4, c = document.createElement("canvas"); c.width = C * k; c.height = R * k;
    var x = c.getContext("2d"), word = "GitHub";
    x.fillStyle = "#fff"; x.textBaseline = "middle"; x.textAlign = "center";
    var fs = 200;
    x.font = "800 " + fs + "px 'Bricolage Grotesque', sans-serif";
    var wpx = x.measureText(word).width;
    fs = Math.min(fs * (C * k * .86) / wpx, (R * k * .9) * asp / 0.78);
    x.save(); x.translate(C * k / 2, R * k / 2); x.scale(1, 1 / asp);
    x.font = "800 " + fs + "px 'Bricolage Grotesque', sans-serif";
    x.fillText(word, 0, fs * .04); x.restore();
    var d = x.getImageData(0, 0, C * k, R * k).data, out = new Uint8Array(C * R);
    for (var yy = 0; yy < R; yy++) for (var xx = 0; xx < C; xx++) {
      var i = ((yy * k + (k >> 1)) * C * k + xx * k + (k >> 1)) * 4 + 3;
      out[yy * C + xx] = d[i] > 110 ? 1 : 0;
    }
    maskCache[key] = out;
    return out;
  }

  function SceneView(canvas, opts) {
    this.cv = canvas; this.ctx = canvas.getContext("2d");
    this.i = opts.index || 0; this.prev = -1; this.swapT = 9;
    this.t = 0; this.offset = 0; this.vel = 0; this.visible = false; this.raf = 0; this.last = 0; this.acc = 0;
    this.font = 12; this.cw = 7.6; this.lh = 15; this.grid = null; this.onIndex = opts.onIndex || null; this.small = !!opts.small;
    var self = this;
    this.layout();
    var drag = null;
    canvas.addEventListener("pointerdown", function (e) {
      drag = { x: e.clientX, y: e.clientY, moved: false, last: e.clientX, lt: performance.now() };
      self.vel = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
      canvas.classList.add("is-drag");
      if (opts.onGrab) opts.onGrab();
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.last, now = performance.now();
      if (Math.abs(e.clientX - drag.x) > 6) drag.moved = true;
      self.offset += dx * .02;
      self.vel = dx * .02 / Math.max(.008, (now - drag.lt) / 1000);
      drag.last = e.clientX; drag.lt = now;
      if (!self.raf) self.render();
    });
    function end(e) {
      if (!drag) return;
      canvas.classList.remove("is-drag");
      var tap = !drag.moved && e.type === "pointerup";
      drag = null;
      if (tap && opts.onTap) opts.onTap(self.i);
      self.kick();
    }
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        self.visible = es[0].isIntersecting;
        self.kick();
      }).observe(canvas);
    } else { this.visible = true; }
  }
  SceneView.prototype.layout = function () {
    var r = this.cv.getBoundingClientRect(), w = Math.max(10, r.width), h = Math.max(10, r.height);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.font = this.small ? (w < 560 ? 7 : w < 900 ? 9 : 10) : (w < 420 ? 10 : w < 560 ? 11 : 12);
    this.ctx.font = this.font + "px " + MONO;
    this.cw = this.ctx.measureText("M").width || this.font * .62;
    this.lh = Math.round(this.font * 1.32);
    this.padX = 10; this.padY = 8;
    var C = Math.max(30, Math.floor((w - this.padX * 2) / this.cw)), R = Math.max(12, Math.floor((h - this.padY * 2) / this.lh));
    this.grid = new Grid(C, R); this.W = w; this.H = h;
    this.render();
  };
  SceneView.prototype.set = function (i) {
    if (i === this.i) return;
    this.prev = this.i; this.i = i; this.swapT = 0;
    if (this.onIndex) this.onIndex(i);
    this.kick();
    if (!this.raf) this.render();
  };
  SceneView.prototype.render = function () {
    var g = this.grid, ctx = this.ctx;
    g.clear();
    var tt = this.t + this.offset;
    SCENES[this.i](g, tt, this.lh / this.cw);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.font = this.font + "px " + MONO; ctx.textBaseline = "top";
    var wr = this.swapT < .45 && moving() ? this.swapT / .45 * (g.R + 1) : 1e9;
    var cols = [COL.mut, COL.fg, COL.sig];
    /* faint dot grid for depth */
    ctx.fillStyle = COL.mut; ctx.globalAlpha = .12;
    for (var y = 0; y < g.R; y += 2) for (var x = (y / 2) % 2 ? 2 : 0; x < g.C; x += 4) if (!g.ch[y * g.C + x] || y > wr) ctx.fillText(".", this.padX + x * this.cw, this.padY + y * this.lh);
    if (wr < 1e8) {
      var wy = Math.floor(wr); ctx.fillStyle = COL.sig;
      for (var wx = 0; wx < g.C; wx++) { ctx.globalAlpha = .35 + .5 * Math.random(); ctx.fillText(glyph(), this.padX + wx * this.cw, this.padY + wy * this.lh); }
    }
    for (var c = 0; c < 3; c++) {
      ctx.fillStyle = cols[c];
      for (var k = 0; k < g.ch.length; k++) {
        if (!g.ch[k] || g.co[k] !== c) continue;
        var ch = g.ch[k], a = g.al[k], row = Math.floor(k / g.C);
        if (row >= wr - 1) continue;
        ctx.globalAlpha = a;
        ctx.fillText(ch, this.padX + (k % g.C) * this.cw, this.padY + Math.floor(k / g.C) * this.lh);
      }
    }
    ctx.globalAlpha = 1;
  };
  SceneView.prototype.frame = function (now) {
    this.raf = 0;
    if (!this.last) this.last = now;
    var dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
    this.acc += dt;
    if (this.acc >= 1 / 30) {
      var d = this.acc; this.acc = 0;
      this.t += d; this.swapT += d;
      if (Math.abs(this.vel) > .01) { this.offset += this.vel * d; this.vel *= Math.pow(.05, d); }
      this.render();
    }
    if (this.visible && moving() && !document.hidden) { var s = this; this.raf = requestAnimationFrame(function (n) { s.frame(n); }); }
  };
  SceneView.prototype.kick = function () {
    if (this.raf || !this.visible) return;
    if (!moving()) { this.swapT = 9; this.render(); return; }
    var s = this; this.last = 0;
    this.raf = requestAnimationFrame(function (n) { s.frame(n); });
  };
  SceneView.prototype.stop = function () { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; };

  var views = [];
  function goTo(i) {
    var el = document.getElementById(IDS[i]);
    if (el) el.scrollIntoView({ behavior: moving() ? "smooth" : "auto", block: "start" });
  }
  function labelSwap(fig, i) {
    var lab = fig.querySelector(".scene__label");
    if (!lab) return;
    lab.textContent = NAMES[i];
    lab.classList.remove("is-swap"); void lab.offsetWidth; lab.classList.add("is-swap");
  }

  /* hero window cycles through the projects */
  var heroFig = document.querySelector(".scene--hero");
  if (heroFig) {
    var dots = [].slice.call(heroFig.querySelectorAll(".scene__dots button"));
    var hold = 0, cycle = 0;
    var heroView = new SceneView(heroFig.querySelector(".scene__c"), {
      index: 0,
      onIndex: function (i) {
        labelSwap(heroFig, i);
        dots.forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      },
      onTap: function (i) { goTo(i); },
      onGrab: function () { hold = performance.now(); }
    });
    dots.forEach(function (b, k) {
      b.setAttribute("aria-pressed", k === 0 ? "true" : "false");
      b.addEventListener("click", function () { hold = performance.now(); heroView.set(k); });
    });
    heroFig.addEventListener("pointerenter", function () { hold = performance.now() + 1e9; });
    heroFig.addEventListener("pointerleave", function () { hold = performance.now(); });
    setInterval(function () {
      if (!moving() || !heroView.visible || document.hidden) return;
      if (performance.now() - hold < 7000) return;
      cycle = (heroView.i + 1) % 6;
      heroView.set(cycle);
    }, 6000);
    views.push(heroView);
  }

  /* work window follows the project in the middle of the screen */
  var workFig = document.querySelector(".scene--work");
  var jobs = [].slice.call(document.querySelectorAll(".job"));
  if (workFig) {
    var now = workFig.querySelector(".scene__now");
    var activeJob = 0, hoverJob = -1;
    var workView = new SceneView(workFig.querySelector(".scene__c"), {
      index: 0,
      onIndex: function (i) { labelSwap(workFig, i); if (now) now.textContent = ("0" + (i + 1)).slice(-2); },
      onTap: function (i) { goTo(i); }
    });
    views.push(workView);
    function show() { workView.set(hoverJob >= 0 ? hoverJob : activeJob); }
    function pickJob() {
      if (window.innerWidth < 1024) return;
      var mid = window.innerHeight * .5, best = 0, bd = 1e9;
      jobs.forEach(function (j, k) {
        var r = j.getBoundingClientRect(), c = r.top + Math.min(r.height, window.innerHeight) * .35, d = Math.abs(c - mid);
        if (r.top < mid && r.bottom > mid) d = 0;
        if (d < bd) { bd = d; best = k; }
      });
      if (best !== activeJob || !jobs[best].classList.contains("is-on")) {
        activeJob = best;
        jobs.forEach(function (j, k) { j.classList.toggle("is-on", k === best); });
        show();
      }
    }
    jobs.forEach(function (j, k) {
      j.addEventListener("mouseenter", function () { if (window.innerWidth >= 1024) { hoverJob = k; show(); } });
      j.addEventListener("mouseleave", function () { hoverJob = -1; show(); });
    });
    window.addEventListener("scroll", pickJob, { passive: true });
    window.addEventListener("resize", pickJob);
    pickJob();
  }

  /* on phones and tablets each project draws its own scene in place */
  var small = [];
  function buildSmall() {
    if (small.length || window.innerWidth >= 1024) return;
    jobs.forEach(function (j) {
      var c = j.querySelector(".job__scene");
      if (c) small.push(new SceneView(c, { index: +j.getAttribute("data-i") }));
    });
    views.push.apply(views, small);
  }
  buildSmall();
  document.querySelectorAll(".win__scene").forEach(function (c) {
    views.push(new SceneView(c, { index: +c.getAttribute("data-i"), onTap: function (i) { goTo(i); } }));
  });
  var lt = 0;
  window.addEventListener("resize", function () {
    clearTimeout(lt);
    lt = setTimeout(function () { buildSmall(); views.forEach(function (v) { v.layout(); }); }, 160);
  });
  var endFig = document.querySelector(".scene--end");
  if (endFig) views.push(new SceneView(endFig.querySelector(".scene__c"), { index: 6, small: true, onTap: function () { var a = document.querySelector(".end__link"); if (a) a.focus(); } }));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { maskCache = {}; views.forEach(function (v) { v.layout(); }); });

  if (BG) {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(BG.measure);
    setTimeout(BG.measure, 2600); setTimeout(BG.measure, 4500);
    if ("ResizeObserver" in window) { var lastH = 0; new ResizeObserver(function () { var h = document.body.scrollHeight; if (Math.abs(h - lastH) > 4) { lastH = h; BG.measure(); } }).observe(document.body); }
    document.querySelectorAll(".acc__btn").forEach(function (b) { b.addEventListener("click", function () { setTimeout(BG.measure, 560); }); });
  }

  /* ---------------- toolkit: which projects use a tool ---------------- */
  var kit = document.querySelector(".kit"), used = document.querySelector(".kit__used");
  if (kit && used) {
    function txt(el) { return [].map.call(el.querySelectorAll("h3, p, li, .acc__ev, .acc__proj"), function (e) { return e.textContent; }).join(" | "); }
    var projects = jobs.map(function (j) { return { name: j.querySelector(".job__name").textContent, text: txt(j) }; });
    document.querySelectorAll(".acc--more > li").forEach(function (li) { projects.push({ name: li.querySelector(".acc__ev").textContent, text: txt(li) }); });
    var defaultMsg = used.textContent;
    function esc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
    function pick(li) {
      var tool = li.textContent.trim();
      var re = new RegExp("(^|[^A-Za-z0-9+])" + esc(tool) + "(?=$|[^A-Za-z0-9+])", tool.length > 2 ? "i" : "");
      var names = projects.filter(function (p) { return re.test(p.text); }).map(function (p) { return p.name; });
      kit.classList.add("is-pick");
      kit.querySelectorAll(".chips li").forEach(function (c) { c.classList.toggle("is-pick", c === li); });
      used.classList.add("is-on");
      used.innerHTML = "";
      var b = document.createElement("b"); b.textContent = tool; used.appendChild(b);
      used.appendChild(document.createTextNode(names.length ? ": " + names.join(", ") : ": not named in the projects on this page"));
    }
    function unpick() {
      kit.classList.remove("is-pick");
      kit.querySelectorAll(".chips li.is-pick").forEach(function (c) { c.classList.remove("is-pick"); });
      used.classList.remove("is-on"); used.textContent = defaultMsg;
    }
    kit.querySelectorAll(".chips li").forEach(function (li) {
      li.setAttribute("tabindex", "0");
      li.addEventListener("mouseenter", function () { pick(li); });
      li.addEventListener("focus", function () { pick(li); });
      li.addEventListener("click", function () { pick(li); });
      li.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(li); } });
    });
    kit.addEventListener("mouseleave", unpick);
    kit.addEventListener("focusout", function (e) { if (!kit.contains(e.relatedTarget)) unpick(); });
  }

  /* ---------------- pause button ---------------- */
  var pauseBtn = document.querySelector(".pause");
  function syncPause() {
    if (!pauseBtn) return;
    pauseBtn.setAttribute("aria-pressed", still ? "true" : "false");
    pauseBtn.querySelector(".pause__text").textContent = still ? "Play motion" : "Pause motion";
    pauseBtn.setAttribute("aria-label", still ? "Play motion" : "Pause motion");
  }
  function applyMotion() {
    doc.classList.toggle("still", still);
    if (BG) { if (moving()) BG.start(); else { BG.stop(); BG.staticFrame(); } }
    views.forEach(function (v) { if (moving()) v.kick(); else { v.stop(); v.swapT = 9; v.render(); } });
  }
  if (pauseBtn) {
    syncPause();
    pauseBtn.addEventListener("click", function () {
      still = !still;
      try { localStorage.setItem("bk7-motion", still ? "off" : "on"); } catch (e) {}
      syncPause(); applyMotion();
    });
  }
  if (reducedMq.addEventListener) reducedMq.addEventListener("change", applyMotion);

  /* ---------------- intro ---------------- */
  function finishIntro() {
    doc.classList.remove("intro");
    if (BG) BG.setFlood(0);
    try { sessionStorage.setItem("bk7-intro", "1"); } catch (e) {}
    startReveals();
  }
  var heroName = document.querySelector(".hero__name");
  function fly() {
    var bn = document.querySelector(".boot__name"), boot = document.querySelector(".boot");
    boot.classList.add("is-fly");
    if (!heroName || !bn) return;
    heroName.style.transition = "none"; heroName.classList.add("in");
    var hr = heroName.getBoundingClientRect(), br = bn.getBoundingClientRect();
    var sc = hr.width / Math.max(1, br.width);
    bn.style.transform = "translate(" + (hr.left - br.left) + "px," + (hr.top - br.top) + "px) scale(" + sc + ")";
  }
  function keepBoot() {
    var boot = document.querySelector(".boot");
    boot.classList.add("is-keep");
    setTimeout(function () { boot.classList.add("is-fade"); }, 60);
    setTimeout(function () { boot.classList.remove("is-keep", "is-fade", "is-fly"); if (heroName) heroName.style.transition = ""; }, 760);
  }
  if (doc.classList.contains("intro")) {
    var boot = document.querySelector(".boot");
    var first = boot.querySelector(".boot__first"), ini = boot.querySelector(".boot__ini");
    var parts = [[first, "Barathkumar"], [ini, "M P"]];
    var t0 = performance.now(), done = false, END = 2200;
    var skip = function () { if (!done) { t0 = performance.now() - END + 350; } };
    ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (ev) { window.addEventListener(ev, skip, { once: true, passive: true }); });
    (function introTick(now) {
      var e = now - t0;
      var fl = e < 700 ? e / 700 : e < 1600 ? 1 : clamp(1 - (e - 1600) / 600, 0, 1);
      if (BG) BG.setFlood(fl);
      var idx = 0;
      parts.forEach(function (p) {
        var html = "";
        for (var i = 0; i < p[1].length; i++, idx++) {
          var ch = p[1].charAt(i), at = 500 + idx * 55;
          if (ch === " ") { html += " "; continue; }
          if (e >= at + 260) html += ch;
          else if (e >= at - 300) html += '<span class="gl">' + glyph() + "</span>";
          else html += '<span class="gl" style="opacity:.25">' + glyph() + "</span>";
        }
        p[0].innerHTML = html;
      });
      if (e > 1600 && !boot.classList.contains("is-fly")) {
        parts.forEach(function (p) { p[0].textContent = p[1]; });
        fly();
      }
      if (e >= END) { done = true; finishIntro(); keepBoot(); return; }
      requestAnimationFrame(introTick);
    })(t0);
  } else {
    startReveals();
  }
})();
