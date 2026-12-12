// Portfolio v6. Plain JavaScript, no libraries.
// The background is a living field of code characters: a sparse stipple that drifts, breathes and changes
// on its own clock. Nothing follows the pointer. Each project draws its own name in characters, which
// decode as it scrolls into view. The page colour blends slowly from petrol night to sea mist and back.
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduceMQ = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var state = { paused: load("bk6-motion") === "off", reduced: reduceMQ.matches, hidden: doc.hidden };
  function moving() { return !state.paused && !state.reduced && !state.hidden; }
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var hooks = [];

  // ---------- small helpers ----------
  function hash(i, j, s) { var h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y) {                                   // smooth value noise, 0..1
    var X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
    var u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    var a = hash(X, Y, 1), b = hash(X + 1, Y, 1), c = hash(X, Y + 1, 1), d = hash(X + 1, Y + 1, 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fit(canvas, w, h) {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    var W = Math.max(1, Math.round(w * d)), H = Math.max(1, Math.round(h * d));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return ctx;
  }
  function colors(el) {
    var cs = getComputedStyle(el || root);
    return { fg: cs.getPropertyValue("--fg").trim() || "#DCEBE7", mut: cs.getPropertyValue("--mut").trim() || "#8EABA7", sig: cs.getPropertyValue("--sig").trim() || "#CFF25B" };
  }
  var COL = colors();
  var DIM = " .:-=+*/<>01;,";                              // the quiet field: real code characters
  var HOT = "01<>/\\{}[]#%&$@*+=?!;:";                      // what the pointer stirs up
  var RAMP = " .,:;-=+*#%@";                                // ink coverage, light to heavy

  // ---------- one field of characters ----------
  // o: { cw, ch, font, density, poster: word or null, boxes: fn -> [rect] }
  function Field(canvas, o) {
    this.cv = canvas; this.o = o; this.cols = 0; this.rows = 0;
    this.heat = null; this.mask = null; this.born = null; this.t0 = performance.now();
    this.ptr = { x: -1e4, y: -1e4, px: -1e4, py: -1e4, on: false };
    this.vis = true; this.dirty = true; this.revealAt = -1;
  }
  Field.prototype.layout = function () {
    var r = this.cv.getBoundingClientRect(), o = this.o;
    if (o.poster) {                                          // a poster's height follows its word
      var w = this.cv.parentNode.clientWidth, g0 = doc.createElement("canvas").getContext("2d");
      g0.font = "800 100px \"Funnel Display\", Arial, sans-serif";
      var lines = o.poster.length > 7 ? o.poster.replace(/([a-z])([A-Z])/g, "$1\n$2").split("\n") : [o.poster];
      var mt = g0.measureText("Hk"), asc = mt.actualBoundingBoxAscent || 72, dsc = Math.max(mt.actualBoundingBoxDescent || 0, 2);
      var wide = Math.max.apply(null, lines.map(function (L) { return g0.measureText(L).width; }));
      this.lines = lines; this.lh = (asc + dsc) * 1.06;
      this.fs = 100 * (w * 0.96) / Math.max(1, wide);              // the widest line fills the width
      if (lines.length > 1) this.fs = Math.min(this.fs, 100 * (w * 0.7) / (this.lh * lines.length / 100) / 100);
      this.h = Math.round(Math.min(w * 0.75, (this.lh * (lines.length - 1) + asc + dsc) * this.fs / 100 + o.ch * 3));
      this.asc = asc; this.dsc = dsc; this.w = w;
      this.cv.style.height = this.h + "px";
    } else { this.w = r.width; this.h = r.height; }
    this.ctx = fit(this.cv, this.w, this.h); this.COL = colors(this.cv);
    this.cols = Math.ceil(this.w / o.cw); this.rows = Math.ceil(this.h / o.ch);
    var n = this.cols * this.rows;
    this.heat = new Float32Array(n); this.seed = new Float32Array(n); this.pick = new Uint8Array(n);
    for (var k = 0; k < n; k++) { this.seed[k] = hash(k % this.cols, (k / this.cols) | 0, 3); this.pick[k] = (hash(k, 7, 9) * 64) | 0; }
    if (o.poster) this.buildMask();
    this.boxes = o.boxes ? o.boxes() : [];
    this.dirty = true;
  };
  // draw the word on a hidden canvas and keep how much ink falls in each cell
  Field.prototype.buildMask = function () {
    var o = this.o, c = doc.createElement("canvas"), W = this.cols, H = this.rows;
    var sx = 4, sy = Math.max(4, Math.round(4 * o.ch / o.cw)); c.width = W * sx; c.height = H * sy;
    var g = c.getContext("2d"), size = (this.fs || 100) * sx / o.cw, lines = this.lines || [o.poster];
    var font = function (z) { return "800 " + z + "px \"Funnel Display\", Arial, sans-serif"; };
    g.font = font(size);
    var tw = Math.max.apply(null, lines.map(function (L) { return g.measureText(L).width; })), room = W * sx * 0.97;
    if (tw > room) { size *= room / tw; g.font = font(size); }
    var lh = this.lh * size / 100, th = lh * (lines.length - 1) + (this.asc + this.dsc) * size / 100, top = (H * sy - th) / 2;
    g.fillStyle = "#000"; g.textBaseline = "alphabetic";
    lines.forEach(function (L, n) { g.fillText(L, (W * sx - g.measureText(L).width) / 2, top + n * lh + this.asc * size / 100); }, this);
    var data = g.getImageData(0, 0, c.width, c.height).data;
    this.mask = new Float32Array(W * H);
    for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) {
      var sum = 0;
      for (var y = 0; y < sy; y++) for (var x = 0; x < sx; x++) sum += data[((j * sy + y) * c.width + i * sx + x) * 4 + 3];
      this.mask[j * W + i] = sum / (sx * sy * 255);
    }
    this.born = new Float32Array(W * H);
    for (var k = 0; k < W * H; k++) this.born[k] = (k % W) / W * 0.75 + hash(k, 2, 5) * 0.35;   // left to right, a little ragged
  };
  Field.prototype.inBox = function (x, y) {
    for (var b = 0; b < this.boxes.length; b++) { var R = this.boxes[b]; if (x > R.l && x < R.r && y > R.t && y < R.b) return true; }
    return false;
  };
  Field.prototype.stir = function (x, y, amt) {
    var o = this.o, ci = x / o.cw, cj = y / o.ch, rad = o.reach || 5;
    var i0 = Math.max(0, Math.floor(ci - rad)), i1 = Math.min(this.cols - 1, Math.ceil(ci + rad));
    var j0 = Math.max(0, Math.floor(cj - rad * 0.6)), j1 = Math.min(this.rows - 1, Math.ceil(cj + rad * 0.6));
    for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
      var dx = (i - ci) / rad, dy = (j - cj) / (rad * 0.6), d = dx * dx + dy * dy;
      if (d > 1) continue;
      var k = j * this.cols + i, add = amt * (1 - d) * (0.55 + 0.45 * this.seed[k]);   // ragged edge, never a clean ring
      this.heat[k] = Math.min(1, this.heat[k] + add);
    }
  };
  Field.prototype.draw = function (now, still) {
    var o = this.o, ctx = this.ctx, W = this.cols, H = this.rows, t = (now - this.t0) / 1000;
    if (!ctx) return 0;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.font = o.font; ctx.textBaseline = "top";
    var p = this.ptr, busy = 0;
    if (!still && p.on) {                                    // lay heat along the path since last frame
      var steps = Math.max(1, Math.ceil(Math.hypot(p.x - p.px, p.y - p.py) / (o.cw * 1.5)));
      for (var s = 1; s <= steps; s++) this.stir(lerp(p.px, p.x, s / steps), lerp(p.py, p.y, s / steps), 0.32 / Math.sqrt(steps));
      p.px = p.x; p.py = p.y;
    }
    var intro = still ? 1 : clamp(t / 0.9, 0, 1), drift = still ? 0 : t;
    var poster = !!this.mask, rev = poster ? (this.revealAt < 0 ? -1 : (still ? 9 : (now - this.revealAt) / 1000)) : 0;
    var C = this.COL || COL, fg = C.fg, mut = C.mut, sig = C.sig, last = "";
    for (var j = 0; j < H; j++) {
      var y = j * o.ch;
      for (var i = 0; i < W; i++) {
        var k = j * W + i, x = i * o.cw, h = this.heat[k], ch = "", col = mut, a = 0;
        if (h > 0.001) { if (!still) { h *= o.cool || 0.93; this.heat[k] = h < 0.004 ? 0 : h; busy++; } }
        if (poster) {
          var m = this.mask[k];
          if (m > 0.04) {
            var born = this.born[k];
            if (rev < 0) continue;                           // not on screen yet
            if (rev < born) { if (rev > born - 0.35) { ch = HOT[(this.pick[k] + (t * 30 | 0)) % HOT.length]; a = 0.35; } }
            else { ch = RAMP[clamp(Math.round(3 + m * (RAMP.length - 3)), 2, RAMP.length - 1)]; col = fg; a = 0.62 + 0.38 * m; }
            if (rev < born + 0.2 && rev > born - 0.02 && !still) { col = sig; a = 1; }
          } else {
            var sp = this.seed[k];
            if (sp < 0.045 && rev >= 0) { ch = DIM[1 + (this.pick[k] % (DIM.length - 1))]; a = 0.35; }
          }
        } else {
          var d = o.density * (0.45 + 0.9 * vnoise(i * 0.045 + drift * 0.05, j * 0.08 - drift * 0.03));
          var r = this.seed[k];
          if (r < d) {
            var pk = this.pick[k];
            if (!still) pk = (pk + ((t * 0.25 + this.seed[(k * 7) % this.seed.length] * 9) | 0)) & 63;   // every cell changes on its own slow clock
            ch = DIM[1 + (pk % (DIM.length - 1))]; a = 0.12 + 0.34 * (1 - r / d);
            var glow = vnoise(i * 0.02 - drift * 0.08, j * 0.05 + drift * 0.02);   // a slow bright drift crosses the field
            if (glow > 0.6) { a += (glow - 0.6) * 1.3; if (glow > 0.84 && r < d * 0.22) { col = sig; a = Math.min(1, a + 0.15); } }
          }
          if (intro < 1) a *= clamp(intro * 1.6 - (j / H) * 0.6, 0, 1);
          if (o.fadeTop && j < o.fadeTop) a *= j / o.fadeTop;   // eases in under the soft band
          if (a > 0 && this.boxes.length && this.inBox(x + o.cw / 2, y + o.ch / 2)) a *= 0.35;
        }
        if (h > 0.06) {                                      // stirred: scramble, brighten, the core turns signal red
          ch = HOT[(this.pick[k] + (t * 24 | 0) + i) % HOT.length];
          col = h > 0.72 ? sig : fg; a = Math.max(a, 0.25 + 0.75 * h);
        }
        if (!ch || ch === " " || a < 0.02) continue;
        var key = col + a.toFixed(2);
        if (key !== last) { ctx.fillStyle = col; ctx.globalAlpha = a; last = key; }
        ctx.fillText(ch, x, y + 1);
      }
    }
    ctx.globalAlpha = 1;
    if (poster && this.revealAt >= 0 && rev < 1.6) busy++;
    if (!poster && intro < 1) busy++;
    return busy;
  };

  // ---------- loop: one frame clock for every field ----------
  var fields = [], raf = 0, lastF = 0;
  function tick(now) {
    raf = 0;
    if (now - lastF < 32) { raf = requestAnimationFrame(tick); return; }   // about 30 fps is plenty for characters
    lastF = now;
    var any = false;
    for (var n = 0; n < fields.length; n++) {
      var F = fields[n];
      if (!F.vis) continue;
      if (!F.cols) F.layout();
      var b = F.draw(now, false);
      if (b || F.ptr.on || F.always) any = true;
    }
    if (any && moving()) raf = requestAnimationFrame(tick);
  }
  function wake() { if (!raf && moving()) raf = requestAnimationFrame(tick); }
  function stillAll() { fields.forEach(function (F) { if (!F.cols) F.layout(); if (F.mask && F.revealAt < 0) F.revealAt = 0; F.draw(performance.now(), true); }); }
  function refresh() { if (moving()) { fields.forEach(function (F) { F.t0 = F.t0 || performance.now(); }); wake(); } else { if (raf) cancelAnimationFrame(raf); raf = 0; stillAll(); } }

  function attach(F, host) {
    fields.push(F);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
      F.vis = es[0].isIntersecting;
      if (F.vis && F.mask && F.revealAt < 0 && es[0].intersectionRatio >= 0.3) F.revealAt = moving() ? performance.now() + 150 : 0;
      if (F.vis) { if (moving()) wake(); else { if (!F.cols) F.layout(); F.draw(performance.now(), true); } }
    }, { threshold: [0, 0.35] }).observe(F.cv);
  }

  // hero and contact fields
  var hero = doc.querySelector(".hero");
  function heroBoxes() {
    var cr = hero.getBoundingClientRect(), out = [];
    doc.querySelectorAll(".hero__first, .hero__ini, .hero__role, .hero__lede, .hero__wins, .hero__acts .btn").forEach(function (el) {
      var rects = el.classList.contains("hero__role") || el.classList.contains("hero__lede") ? (function () { var rg = doc.createRange(); rg.selectNodeContents(el); return rg.getClientRects(); })() : [el.getBoundingClientRect()];
      for (var q = 0; q < rects.length; q++) { var R = rects[q]; if (R.width) out.push({ l: R.left - cr.left - 14, r: R.right - cr.left + 14, t: R.top - cr.top - 10, b: R.bottom - cr.top + 10 }); }
    });
    return out;
  }
  var small = window.innerWidth < 720;
  var mono = function (px) { return "400 " + px + "px \"JetBrains Mono\", ui-monospace, Menlo, monospace"; };
  var heroF = null;
  if (hero) {
    heroF = new Field(hero.querySelector(".field"), { cw: small ? 10 : 11, ch: small ? 17 : 19, font: mono(small ? 12 : 13), density: small ? 0.5 : 0.46, reach: small ? 4 : 6, boxes: heroBoxes });
    heroF.always = true; attach(heroF, hero);
  }
  var endS = doc.querySelector(".sec--end");
  var endF = null;
  if (endS) attach(endF = new Field(endS.querySelector(".field"), { cw: 11, ch: 19, font: mono(13), density: 0.4, fadeTop: 8, boxes: function () {
    var cr = endS.getBoundingClientRect(), out = [];
    endS.querySelectorAll(".end__h .ln, .end__side").forEach(function (el) { var R = el.getBoundingClientRect(); out.push({ l: R.left - cr.left - 12, r: R.right - cr.left + 12, t: R.top - cr.top - 10, b: R.bottom - cr.top + 10 }); });
    return out;
  } }), endS);
  if (endF) endF.always = true;
  // project posters
  doc.querySelectorAll(".poster").forEach(function (cv) {
    var F = new Field(cv, { cw: small ? 4 : 5.5, ch: small ? 6.5 : 8.5, font: "500 " + (small ? 6.5 : 8.5) + "px \"JetBrains Mono\", monospace", poster: cv.getAttribute("data-word"), reach: 4, cool: 0.9 });
    attach(F, cv.closest(".job"));
  });

  function relayout() { COL = colors(); fields.forEach(function (F) { F.cols = 0; }); if (moving()) wake(); else stillAll(); }
  var rsT; window.addEventListener("resize", function () { clearTimeout(rsT); rsT = setTimeout(relayout, 120); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { setTimeout(relayout, 30); });

  // ---------- the name decodes from random characters ----------
  var first = doc.querySelector(".hero__first"), nameEl = doc.querySelector(".hero__name");
  var letters = [];
  if (first) {
    var word = first.textContent; first.textContent = "";
    for (var q = 0; q < word.length; q++) { var sp = doc.createElement("span"); sp.className = "ch"; sp.textContent = word[q]; first.appendChild(sp); letters.push(sp); }
    var ini = doc.querySelector(".hero__ini"); if (ini) { ini.classList.add("ch"); letters.push(ini); }
  }
  function decode(els, holder, delay, each) {
    if (!els.length) return;
    if (!moving()) { els.forEach(function (el) { el.classList.add("is-set"); }); return; }
    holder.classList.add("is-decoding");
    var t0 = performance.now() + delay, done = 0;
    var at = els.map(function (_, i) { return i * each + Math.random() * 90; });
    (function step(now) {
      done = 0;
      els.forEach(function (el, i) {
        var e = now - t0 - at[i];
        if (e >= 260) { if (!el.classList.contains("is-set")) { el.classList.add("is-set"); el.classList.add("is-hot"); setTimeout(function () { el.classList.remove("is-hot"); }, 220); } done++; }
        else el.setAttribute("data-g", HOT[(Math.random() * HOT.length) | 0]);
      });
      if (done < els.length && moving()) requestAnimationFrame(step);
      else { els.forEach(function (el) { el.classList.add("is-set"); }); holder.classList.remove("is-decoding"); }
    })(performance.now());
  }
  if (nameEl) decode(letters, nameEl, 180, 55);
  // ---------- smooth wheel scrolling (fine pointers only; keys, touch and scrollbar stay native) ----------
  var S = { cur: window.scrollY, target: window.scrollY, raf: 0 };
  function maxY() { return Math.max(0, root.scrollHeight - window.innerHeight); }
  function glide() {
    S.raf = 0;
    S.cur = lerp(S.cur, S.target, 0.12);
    if (Math.abs(S.target - S.cur) < 0.5) S.cur = S.target;
    window.scrollTo(0, S.cur);
    if (S.cur !== S.target) S.raf = requestAnimationFrame(glide);
  }
  function glideTo(y) { S.target = clamp(y, 0, maxY()); if (!S.raf) { S.cur = window.scrollY; S.raf = requestAnimationFrame(glide); } }
  if (fine) {
    window.addEventListener("wheel", function (e) {
      if (!moving() || e.ctrlKey || e.defaultPrevented || doc.querySelector(".nav.is-open")) return;
      e.preventDefault();
      var d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1);
      if (!S.raf) S.target = window.scrollY;
      glideTo(S.target + d);
    }, { passive: false });
  }
  window.addEventListener("scroll", function () {
    if (S.raf && Math.abs(window.scrollY - S.cur) > 3) { cancelAnimationFrame(S.raf); S.raf = 0; }   // keys, scrollbar or a script moved the page: stop gliding
    if (!S.raf) S.cur = S.target = window.scrollY;
  }, { passive: true });
  doc.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1), el = id ? doc.getElementById(id) : null;
    if (!el) return;
    e.preventDefault();
    var y = id === "top" ? 0 : el.getBoundingClientRect().top + window.scrollY - (id === "main" ? 0 : 72);
    if (moving()) glideTo(y); else window.scrollTo(0, y);
    if (history.replaceState) history.replaceState(null, "", "#" + id);
    var f = id === "top" ? doc.getElementById("name") : el;
    if (f) { if (!f.hasAttribute("tabindex")) f.setAttribute("tabindex", "-1"); f.focus({ preventScroll: true }); }
  });

  // ---------- the header takes the colours of whatever sits under it ----------
  // Sections carry their own colours, and a tall soft band fades night into mist, so the page itself never flips.
  var themed = Array.prototype.slice.call(doc.querySelectorAll("main [data-theme], .foot[data-theme]"));
  var themeMeta = doc.querySelector('meta[name="theme-color"]'), barEl = doc.getElementById("top-bar"), blendRaf = 0;
  var BG = { dark: "#06191F", light: "#C9DCD8" };
  function themeAt(y) {
    var pick = "dark";
    for (var n = 0; n < themed.length; n++) {
      var s = themed[n], r = s.getBoundingClientRect(), t = r.top, th = s.getAttribute("data-theme");
      var fade = s.querySelector(":scope > .fade");
      if (fade) t += fade.offsetHeight * 0.5;                 // the band changes hands halfway through
      if (y >= t && y < r.bottom) pick = th;
    }
    return pick;
  }
  function paintBlend() {
    blendRaf = 0;
    var t = themeAt(36);
    if (barEl && barEl.getAttribute("data-theme") !== t) barEl.setAttribute("data-theme", t);
    var m = themeAt(window.innerHeight * 0.5);
    if (themeMeta && themeMeta.getAttribute("content") !== BG[m]) themeMeta.setAttribute("content", BG[m]);
  }
  function blendSoon() { if (!blendRaf) blendRaf = requestAnimationFrame(paintBlend); }
  window.addEventListener("scroll", blendSoon, { passive: true });
  window.addEventListener("resize", blendSoon);
  paintBlend();

  // ---------- header, menu, nav ----------
  var bar = doc.getElementById("top-bar"), lastY = window.scrollY;
  var menuBtn = doc.querySelector(".menu-btn"), nav = doc.getElementById("nav");
  function onScroll() {
    var y = window.scrollY, open = nav.classList.contains("is-open");
    if (!open && y > 320 && y > lastY + 4) bar.classList.add("is-hidden");
    else if (y < lastY - 4 || y < 320) bar.classList.remove("is-hidden");
    bar.classList.toggle("is-solid", y > 24);
    lastY = y;
  }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  bar.addEventListener("focusin", function () { bar.classList.remove("is-hidden"); });
  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    bar.classList.toggle("is-menu", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
    if (open) bar.classList.remove("is-hidden");
  }
  menuBtn.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); menuBtn.focus(); } });
  var navLinks = nav.querySelectorAll("a"), mask = nav.querySelector(".nav__mask"), hoverLink = null;
  function placeMask() {
    if (!mask) return;
    navLinks.forEach(function (l) { l.classList.toggle("is-over", l === hoverLink); });
    if (!hoverLink) { mask.classList.remove("is-on"); return; }
    var nr = nav.getBoundingClientRect(), r = hoverLink.getBoundingClientRect();
    var was = mask.classList.contains("is-on");
    if (!was) { mask.style.transition = "opacity .25s ease"; }
    mask.style.width = r.width + "px"; mask.style.transform = "translateX(" + (r.left - nr.left) + "px)";
    if (!was) { mask.offsetWidth; mask.style.transition = ""; }
    mask.classList.add("is-on");
  }
  navLinks.forEach(function (a) {
    a.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { hoverLink = a; placeMask(); } });
    a.addEventListener("focus", function () { if (fine) { hoverLink = a; placeMask(); } });
    a.addEventListener("blur", function () { hoverLink = null; placeMask(); });
  });
  nav.addEventListener("pointerleave", function () { hoverLink = null; placeMask(); });
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { if (a.getAttribute("href") === "#" + e.target.id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    doc.querySelectorAll(".sec").forEach(function (s) { spy.observe(s); });
    if (hero) new IntersectionObserver(function (es) { if (es[0].isIntersecting) navLinks.forEach(function (a) { a.removeAttribute("aria-current"); }); }, { rootMargin: "-45% 0px -50% 0px" }).observe(hero);
  }

  // ---------- ticker ----------
  var tools = ["Python", "Java", "C++", "TypeScript", "Dart", "FastAPI", "React", "Flutter", "PyTorch", "Streamlit", "Playwright", "SQLite", "MySQL", "Docker", "liboqs", "Git"];
  var track = doc.querySelector(".ticker__track");
  if (track) { var th = ""; for (var c = 0; c < 2; c++) tools.forEach(function (t) { th += "<span>" + t + "</span><i></i>"; }); track.innerHTML = th; }

  // ---------- reveal and count-up ----------
  function countUp(el) {
    var to = +el.getAttribute("data-to"), t0 = performance.now(), dur = 1400;
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(to * e).toLocaleString("en-US");
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  doc.querySelectorAll(".hero__grid, .wins, .jobs, .more ul, .kit, .end__side").forEach(function (g) {
    var kids = g.querySelectorAll(".rv"); if (!kids.length) kids = g.children;
    Array.prototype.forEach.call(kids, function (el, i) { el.style.setProperty("--d", (Math.min(i, 4) * 0.07).toFixed(2) + "s"); });
  });
  doc.querySelectorAll(".hero .rv").forEach(function (el, i) { el.style.setProperty("--d", (0.55 + i * 0.08).toFixed(2) + "s"); });
  if (moving() && "IntersectionObserver" in window) {
    root.classList.add("reveal");
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        if (moving()) e.target.querySelectorAll(".count").forEach(countUp);
        seen.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.04 });
    doc.querySelectorAll(".rv, .sec__h, .end__h").forEach(function (el) { seen.observe(el); });
  }

  // ---------- frame loop for things that follow the reader ----------
  var M = { on: false, raf: 0, lastY: window.scrollY, vel: 0, tick: 0, half: 0, bar: "" };
  var prog = doc.querySelector(".progress i");
  function paintBar() {
    var v = (window.scrollY / Math.max(1, maxY())).toFixed(4);
    if (M.bar !== v) { M.bar = v; prog.style.transform = "scaleX(" + v + ")"; }
  }
  var mags = [];
  function frame() {
    M.raf = requestAnimationFrame(frame);
    paintBar();
    var y = window.scrollY, v = y - M.lastY; M.lastY = y;
    M.vel = lerp(M.vel, v, 0.18);
    if (track) {
      M.tick -= 0.8 + Math.min(16, Math.abs(M.vel) * 0.35);
      if (!M.half) M.half = track.scrollWidth / 2;
      if (M.half > 0 && -M.tick > M.half) M.tick += M.half;
      track.style.transform = "translate3d(" + M.tick.toFixed(1) + "px,0,0)";
    }
    for (var i = 0; i < mags.length; i++) {
      var G = mags[i];
      G.x = lerp(G.x, G.tx, 0.16); G.y = lerp(G.y, G.ty, 0.16);
      var key = G.x.toFixed(1) + "," + G.y.toFixed(1);
      if (G.key !== key) { G.key = key; G.el.style.transform = Math.abs(G.x) + Math.abs(G.y) < 0.05 ? "" : "translate3d(" + G.x.toFixed(1) + "px," + G.y.toFixed(1) + "px,0)"; }
    }
  }
  function motionOn() { if (M.on) return; M.on = true; root.classList.add("moving"); M.lastY = window.scrollY; M.raf = requestAnimationFrame(frame); }
  function motionOff() {
    if (!M.on) return; M.on = false; root.classList.remove("moving");
    cancelAnimationFrame(M.raf); M.raf = 0; M.half = 0;
    if (track) track.style.transform = "";
    mags.forEach(function (G) { G.x = G.y = G.tx = G.ty = 0; G.key = ""; G.el.style.transform = ""; });
    paintBar();
  }
  window.addEventListener("scroll", function () { if (!M.on) paintBar(); }, { passive: true });
  hooks.push(function (on) { if (on) motionOn(); else motionOff(); });
  // buttons lean toward the pointer
  if (fine) doc.querySelectorAll(".mag").forEach(function (el) {
    var G = { el: el, x: 0, y: 0, tx: 0, ty: 0, key: "" }; mags.push(G);
    el.addEventListener("pointermove", function (e) {
      if (!M.on) return;
      var r = el.getBoundingClientRect();
      G.tx = (e.clientX - (r.left + r.width / 2)) * 0.22; G.ty = (e.clientY - (r.top + r.height / 2)) * 0.3;
    });
    el.addEventListener("pointerleave", function () { G.tx = G.ty = 0; });
  });

  // ---------- pause button ----------
  var btn = doc.querySelector(".motion"), btnText = btn.querySelector(".motion__text");
  function label() {
    btn.classList.toggle("is-paused", state.paused);
    btnText.textContent = state.paused ? "Play motion" : "Pause motion";
    btn.setAttribute("aria-label", state.paused ? "Play motion" : "Pause motion");
    btn.hidden = state.reduced;
  }
  function apply() {
    root.classList.toggle("still", state.paused || state.reduced);
    label();
    hooks.forEach(function (f) { f(moving()); });
    if (!moving()) {
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
      letters.forEach(function (el) { el.classList.add("is-set"); el.classList.remove("is-hot"); });
      if (nameEl) nameEl.classList.remove("is-decoding");
      doc.querySelectorAll(".rv, .sec__h, .end__h").forEach(function (el) { el.classList.add("is-in"); });
    }
    refresh();
  }
  btn.addEventListener("click", function () { state.paused = !state.paused; save("bk6-motion", state.paused ? "off" : "on"); apply(); });
  doc.addEventListener("visibilitychange", function () { state.hidden = doc.hidden; if (!state.hidden) apply(); else refresh(); });
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function (e) { state.reduced = e.matches; apply(); });
  apply();
  requestAnimationFrame(function () { root.classList.add("play"); });
})();
