// Portfolio v7, built from v3. Plain JavaScript, no libraries.
// One contour map, drawn live from layered noise, runs behind the whole page; the pointer
// raises a hill in it, a tap sends a ripple through it, and scrolling slides it along.
// On each project card the lines gather into the project's name as the card scrolls in.
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduceMQ = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  // With reduced motion asked for, the page starts still and "Play motion" can start it.
  var saved = load("bk7-motion");
  var state = { paused: saved === "off" || (reduceMQ.matches && saved !== "on"), reduced: reduceMQ.matches, hidden: doc.hidden };
  function moving() { return !state.paused && !state.hidden; }
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // ---------- noise ----------
  var perm = new Uint8Array(512);
  (function () {
    var p = [], s = 1337;
    for (var i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; var j = s % (i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  var grads = [];
  for (var gi = 0; gi < 256; gi++) { var a = gi / 256 * Math.PI * 2; grads.push([Math.cos(a), Math.sin(a)]); }
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  // 2D gradient noise, roughly -0.7..0.7
  function noise(x, y) {
    var X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y;
    X &= 255; Y &= 255;
    var g00 = grads[perm[X + perm[Y]]], g10 = grads[perm[X + 1 + perm[Y]]];
    var g01 = grads[perm[X + perm[Y + 1]]], g11 = grads[perm[X + 1 + perm[Y + 1]]];
    var n00 = g00[0] * xf + g00[1] * yf, n10 = g10[0] * (xf - 1) + g10[1] * yf;
    var n01 = g01[0] * xf + g01[1] * (yf - 1), n11 = g11[0] * (xf - 1) + g11[1] * (yf - 1);
    var u = fade(xf), v = fade(yf);
    return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
  }

  // ---------- canvas helpers ----------
  function fit(canvas, maxD, w, h) {
    var r = w ? null : canvas.getBoundingClientRect();
    var W = w || r.width, Hh = h || r.height;
    var d = Math.min(window.devicePixelRatio || 1, maxD || 2);
    var cw = Math.max(1, Math.round(W * d)), ch = Math.max(1, Math.round(Hh * d));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx: ctx, w: W, h: Hh };
  }

  // Draw contour lines of a scalar field with marching squares.
  // value(x, y, i, j) gives the height at a grid node.
  // kind(x, y) sorts a segment: 0 plain, 1 under the pointer (orange), 2 part of a project name.
  // style(L, kind) returns [r, g, b, alpha, width] for that level and kind.
  function contours(ctx, W, H, cell, levels, value, opt) {
    var cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
    var v = opt.buf && opt.buf.length >= cols * rows ? opt.buf : new Float32Array(cols * rows);
    opt.buf = v;
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) v[j * cols + i] = value(i * cell, j * cell, i, j, cols);
    var shown = opt.shown == null ? levels.length : opt.shown;
    for (var L = 0; L < levels.length; L++) {
      var lv = levels[L];
      var vis = clamp(shown - L, 0, 1);
      if (vis <= 0) continue;
      var paths = [new Path2D(), new Path2D(), new Path2D()], used = [false, false, false];
      for (j = 0; j < rows - 1; j++) {
        for (i = 0; i < cols - 1; i++) {
          var k = j * cols + i;
          var a0 = v[k], a1 = v[k + 1], a2 = v[k + cols + 1], a3 = v[k + cols];
          var c = (a0 > lv ? 8 : 0) | (a1 > lv ? 4 : 0) | (a2 > lv ? 2 : 0) | (a3 > lv ? 1 : 0);
          if (c === 0 || c === 15) continue;
          var x = i * cell, y = j * cell;
          var tx = x + cell * (lv - a0) / (a1 - a0), ry = y + cell * (lv - a1) / (a2 - a1);
          var bx = x + cell * (lv - a3) / (a2 - a3), ly = y + cell * (lv - a0) / (a3 - a0);
          var segs;
          switch (c) {
            case 1: case 14: segs = [x, ly, bx, y + cell]; break;
            case 2: case 13: segs = [bx, y + cell, x + cell, ry]; break;
            case 3: case 12: segs = [x, ly, x + cell, ry]; break;
            case 4: case 11: segs = [tx, y, x + cell, ry]; break;
            case 5: segs = [x, ly, tx, y, bx, y + cell, x + cell, ry]; break;
            case 6: case 9: segs = [tx, y, bx, y + cell]; break;
            case 7: case 8: segs = [x, ly, tx, y]; break;
            case 10: segs = [x, ly, bx, y + cell, tx, y, x + cell, ry]; break;
          }
          for (var s = 0; s < segs.length; s += 4) {
            var kd = opt.kind ? opt.kind((segs[s] + segs[s + 2]) / 2, (segs[s + 1] + segs[s + 3]) / 2, i, j, cols) : 0;
            paths[kd].moveTo(segs[s], segs[s + 1]); paths[kd].lineTo(segs[s + 2], segs[s + 3]); used[kd] = true;
          }
        }
      }
      for (var q = 0; q < 3; q++) {
        if (!used[q]) continue;
        var st = opt.style(L, q);
        if (!st || st[3] <= 0) continue;
        ctx.lineWidth = st[4];
        ctx.strokeStyle = "rgba(" + st[0] + "," + st[1] + "," + st[2] + "," + Math.min(1, st[3] * vis).toFixed(3) + ")";
        ctx.stroke(paths[q]);
      }
    }
  }
  var WARM = [236, 232, 223], ORANGE = [255, 106, 61];
  function mixC(a, b, k) { return [Math.round(lerp(a[0], b[0], k)), Math.round(lerp(a[1], b[1], k)), Math.round(lerp(a[2], b[2], k))]; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  // A drawing loop capped at a frame rate. When motion stops it draws one still frame.
  var loops = [];
  function Loop(fps, draw) { this.fps = fps; this.draw = draw; this.raf = 0; this.last = 0; this.want = true; loops.push(this); }
  Loop.prototype.start = function () {
    if (this.raf || !this.want) return;
    var self = this;
    function step(now) {
      self.raf = requestAnimationFrame(step);
      if (now - self.last < 1000 / self.fps - 2) return;
      self.last = now; self.draw(now / 1000, false);
    }
    this.raf = requestAnimationFrame(step);
  };
  Loop.prototype.stop = function () { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; };
  Loop.prototype.still = function () { this.stop(); this.draw(0, true); };
  Loop.prototype.set = function (want) { this.want = want; if (!want) this.stop(); else if (moving()) this.start(); };
  var hooks = {};
  function refresh() {
    loops.forEach(function (l) { if (moving() && l.want) l.start(); else if (!moving()) l.still(); });
    if (hooks.motion) hooks.motion(moving());
  }

  // ---------- one contour map behind the whole page ----------
  // It is fixed to the window and slides at half the scroll speed, so it reads as one
  // large map under everything. The pointer raises a hill in it and a tap sends a ripple.
  var hero = doc.querySelector(".hero"), fieldCanvas = doc.querySelector(".field");
  var F = { mx: -1e4, my: -1e4, tx: -1e4, ty: -1e4, lift: 0, liftT: 0, ripples: [], t0: performance.now() / 1000, buf: null };
  var bgLevels = []; for (var hl = 0; hl < 14; hl++) bgLevels.push(-0.52 + hl * 0.08);
  function drawField(t, still) {
    if (!fieldCanvas) return;
    var W = window.innerWidth, H = window.innerHeight;
    var f = fit(fieldCanvas, 1.5, W, H), ctx = f.ctx;
    ctx.clearRect(0, 0, W, H);
    var tt = still ? 0 : t;
    F.mx = lerp(F.mx, F.tx, 0.16); F.my = lerp(F.my, F.ty, 0.16);
    F.lift = lerp(F.lift, F.liftT, 0.08);
    var sy = still ? 0 : window.scrollY * 0.5;              // the map slides at half the scroll speed
    var heroH = hero ? hero.offsetHeight : H;
    var dim = still ? 1 : lerp(1, 0.62, smooth(window.scrollY / heroH));   // quieter under the text below the hero
    var now = performance.now() / 1000;
    F.ripples = F.ripples.filter(function (r) { return now - r.at < 2.4; });
    var sig = Math.max(110, Math.min(W, H) * 0.17), s2 = 2 * sig * sig;
    var reveal = still ? 99 : (now - F.t0) * 9;
    var opt = {
      buf: F.buf, shown: reveal,
      style: function (L, kd) {
        var major = L % 4 === 1;
        if (kd === 1) return [ORANGE[0], ORANGE[1], ORANGE[2], (major ? 0.7 : 0.32), major ? 1.2 : 1];
        return [WARM[0], WARM[1], WARM[2], (major ? 0.2 : 0.085) * dim, major ? 1.2 : 1];
      },
      kind: fine || F.ripples.length ? function (x, y) {
        var dx = x - F.mx, dy = y - F.my;
        if (F.lift > 0.05 && dx * dx + dy * dy < sig * sig * 1.1) return 1;
        for (var r = 0; r < F.ripples.length; r++) {
          var R = F.ripples[r], age = now - R.at, d = Math.hypot(x - R.x, y - R.y);
          if (Math.abs(d - age * 260) < 26) return 1;
        }
        return 0;
      } : null
    };
    contours(ctx, W, H, W < 600 ? 12 : 14, bgLevels, function (x, y) {
      var Y = y + sy;
      var h = noise(x * 0.0021 + tt * 0.018, Y * 0.0021) * 0.78 + noise(x * 0.0052 - tt * 0.024 + 40, Y * 0.0052 + tt * 0.012) * 0.32;
      var dx = x - F.mx, dy = y - F.my;
      h += 0.42 * F.lift * Math.exp(-(dx * dx + dy * dy) / s2);
      for (var r = 0; r < F.ripples.length; r++) {
        var R = F.ripples[r], age = now - R.at, d = Math.hypot(x - R.x, y - R.y);
        h += 0.16 * Math.sin(d * 0.045 - age * 11) * Math.exp(-age * 1.6) * Math.exp(-Math.pow((d - age * 260) / 120, 2));
      }
      return h;
    }, opt);
    F.buf = opt.buf;
  }
  var fieldLoop = fieldCanvas ? new Loop(30, drawField) : null;
  if (fieldCanvas) {
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      F.tx = e.clientX; F.ty = e.clientY;
      if (F.mx < -1000) { F.mx = F.tx; F.my = F.ty; }
      F.liftT = e.target.closest && e.target.closest(".card, .top") ? 0 : 1;   // the hill stays on the open map
    }, { passive: true });
    doc.addEventListener("pointerleave", function () { F.liftT = 0; });
    window.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse") return;                   // touch never reacts, so a finger only scrolls
      if (e.target.closest && e.target.closest(".card, .top, a, button")) return;
      F.ripples.push({ x: e.clientX, y: e.clientY, at: performance.now() / 1000 });
      if (F.ripples.length > 4) F.ripples.shift();
    }, { passive: true });
    window.addEventListener("resize", function () { if (!fieldLoop.raf) drawField(0, true); });
  }

  // ---------- small maps on each project card and the contact card ----------
  var cardLevels = []; for (var cl = 0; cl < 9; cl++) cardLevels.push(-0.5 + cl * 0.11);
  doc.querySelectorAll(".glyph").forEach(function (cv) {
    var seed = +cv.getAttribute("data-seed") || 1, card = cv.closest(".card");
    var G = { mx: -1e4, my: -1e4, tx: -1e4, ty: -1e4, lift: 0, liftT: 0, buf: null, until: 0, hover: false };
    var big = cv.classList.contains("glyph--end");
    var lv = big ? [] : cardLevels; if (big) for (var i = 0; i < 12; i++) lv.push(-0.5 + i * 0.085);
    function draw(t, still) {
      var f = fit(cv, 1.5), ctx = f.ctx, W = f.w, H = f.h;
      ctx.clearRect(0, 0, W, H);
      G.mx = lerp(G.mx, G.tx, 0.18); G.my = lerp(G.my, G.ty, 0.18); G.lift = lerp(G.lift, G.liftT, 0.1);
      var tt = still ? 0 : t, sig = big ? 160 : 70;
      var opt = {
        buf: G.buf,
        style: function (L, kd) {
          if (kd === 1) return [ORANGE[0], ORANGE[1], ORANGE[2], big ? 0.55 : 0.6, 1];
          return [WARM[0], WARM[1], WARM[2], L % 3 === 1 ? 0.2 : 0.09, 1];
        },
        kind: function (x, y) { var dx = x - G.mx, dy = y - G.my; return G.lift > 0.05 && dx * dx + dy * dy < sig * sig ? 1 : 0; }
      };
      contours(ctx, W, H, big ? 12 : 8, lv, function (x, y) {
        var h = noise(x * (big ? 0.003 : 0.008) + seed * 7.1 + tt * 0.05, y * (big ? 0.003 : 0.008) + seed * 3.3) * 0.8 + noise(x * 0.016 + seed, y * 0.016 - tt * 0.04) * 0.25;
        var dx = x - G.mx, dy = y - G.my;
        return h + 0.4 * G.lift * Math.exp(-(dx * dx + dy * dy) / (2 * sig * sig));
      }, opt);
      G.buf = opt.buf;
    }
    var loop = new Loop(24, draw);
    loop.want = big;
    card.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = cv.getBoundingClientRect();
      G.tx = e.clientX - r.left; G.ty = e.clientY - r.top;
      if (G.mx < -1000) { G.mx = G.tx; G.my = G.ty; }
      G.liftT = 1; G.hover = true; loop.set(true);
      if (!moving()) draw(0, true);
    });
    card.addEventListener("pointerleave", function () { G.liftT = 0; G.hover = false; if (!moving()) { G.lift = 0; draw(0, true); } });
    if (false) card.addEventListener("pointerdown", function (e) {   // touch never reacts on the cards
      if (e.pointerType === "mouse") return;
      var r = cv.getBoundingClientRect();
      G.mx = G.tx = e.clientX - r.left; G.my = G.ty = e.clientY - r.top; G.liftT = 1;
      loop.set(true);
      setTimeout(function () { G.liftT = 0; }, 700);
    });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
      var on = es[0].isIntersecting;
      if (on) { if (moving()) loop.set(true); else draw(0, true); }
      else loop.set(false);
    }).observe(cv);
    hooks.redraw = hooks.redraw || [];
    hooks.redraw.push(function () { if (!loop.raf) draw(0, true); });
    draw(0, true);
  });
  var rsT;
  window.addEventListener("resize", function () { clearTimeout(rsT); rsT = setTimeout(function () { (hooks.redraw || []).forEach(function (fn) { fn(); }); }, 120); });
  // ---------- header, menu, nav ----------
  var bar = doc.getElementById("top-bar");
  function stuck() { bar.classList.toggle("is-stuck", window.scrollY > 8); }
  window.addEventListener("scroll", stuck, { passive: true }); stuck();
  var menuBtn = doc.querySelector(".menu-btn"), nav = doc.getElementById("nav");
  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
  }
  menuBtn.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); menuBtn.focus(); } });
  var navLinks = nav.querySelectorAll("a");
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { if (a.getAttribute("href") === "#" + e.target.id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    doc.querySelectorAll(".sec").forEach(function (s) { spy.observe(s); });
  }

  // ---------- ticker ----------
  var tools = ["Python", "Java", "C++", "TypeScript", "Dart", "FastAPI", "React", "Flutter", "PyTorch", "Streamlit", "Playwright", "SQLite", "MySQL", "Docker", "liboqs", "Git"];
  var track = doc.querySelector(".ticker__track");
  if (track) {
    var html = "";
    for (var c = 0; c < 2; c++) tools.forEach(function (t) { var x = c ? " data-copy" : ""; html += "<span" + x + ">" + t + "</span><i" + x + "></i>"; });
    track.innerHTML = html;
  }

  // ---------- reveal and count-up ----------
  doc.querySelectorAll(".wins, .grid").forEach(function (g) { Array.prototype.forEach.call(g.children, function (el, i) { el.style.setProperty("--i", i % 3); }); });
  function countUp(el) {
    var to = +el.getAttribute("data-to"), t0 = performance.now(), dur = 1400;
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(to * e).toLocaleString("en-US");
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  if (moving() && "IntersectionObserver" in window) {
    root.classList.add("reveal");
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        if (moving()) e.target.querySelectorAll(".count").forEach(countUp);
        seen.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.1 });
    doc.querySelectorAll(".sec .rv, .sec__h").forEach(function (el) { seen.observe(el); });
  }

  // ---------- motion that follows the reader ----------
  var M = { on: false, raf: 0, px: 0, py: 0, tx: 0, ty: 0, cx: -100, cy: -100, ccx: -100, ccy: -100, lastY: window.scrollY, vel: 0, tick: 0, tilt: null, s: {} };
  var prog = doc.createElement("div"); prog.className = "progress"; prog.setAttribute("aria-hidden", "true"); doc.body.appendChild(prog);
  var cur = null;
  if (fine) { cur = doc.createElement("div"); cur.className = "cur"; cur.setAttribute("aria-hidden", "true"); doc.body.appendChild(cur); }
  function put(key, val, fn) { if (M.s[key] !== val) { M.s[key] = val; fn(val); } }
  function paintBar() {
    var max = Math.max(1, root.scrollHeight - window.innerHeight);
    put("bar", (window.scrollY / max).toFixed(4), function (v) { prog.style.transform = "scaleX(" + v + ")"; });
  }
  function frame() {
    M.raf = requestAnimationFrame(frame);
    paintBar();
    var y = window.scrollY, v = y - M.lastY; M.lastY = y;
    M.vel = lerp(M.vel, v, 0.18);
    if (!fine && hero) { M.tx = 0; M.ty = clamp(y / Math.max(1, hero.offsetHeight), 0, 1) * 2; }
    M.px = lerp(M.px, M.tx, 0.08); M.py = lerp(M.py, M.ty, 0.08);
    if (hero) put("p", M.px.toFixed(3) + "," + M.py.toFixed(3), function () { hero.style.setProperty("--px", M.px.toFixed(3)); hero.style.setProperty("--py", M.py.toFixed(3)); });
    if (cur) {
      M.ccx = lerp(M.ccx, M.cx, 0.24); M.ccy = lerp(M.ccy, M.cy, 0.24);
      put("c", M.ccx.toFixed(1) + "," + M.ccy.toFixed(1), function () { cur.style.transform = "translate3d(" + M.ccx.toFixed(1) + "px," + M.ccy.toFixed(1) + "px,0)"; });
    }
    if (track) {
      M.tick -= 0.5 + Math.min(14, Math.abs(M.vel) * 0.3);
      var half = track.scrollWidth / 2;
      if (half > 0 && -M.tick > half) M.tick += half;
      track.style.transform = "translate3d(" + M.tick.toFixed(1) + "px,0,0)";
    }
    var tl = M.tilt;
    if (tl) {
      tl.rx = lerp(tl.rx, tl.trx, 0.14); tl.ry = lerp(tl.ry, tl.try_, 0.14);
      tl.el.style.setProperty("--rx", tl.rx.toFixed(2) + "deg"); tl.el.style.setProperty("--ry", tl.ry.toFixed(2) + "deg");
      if (!tl.active && Math.abs(tl.rx) < 0.02 && Math.abs(tl.ry) < 0.02) { tl.el.style.removeProperty("--rx"); tl.el.style.removeProperty("--ry"); M.tilt = null; }
    }
  }
  function motionOn() { if (M.on) return; M.on = true; root.classList.add("moving"); M.lastY = window.scrollY; M.raf = requestAnimationFrame(frame); }
  function motionOff() {
    if (!M.on) return; M.on = false; root.classList.remove("moving");
    cancelAnimationFrame(M.raf); M.raf = 0; M.s = {};
    if (hero) { hero.style.removeProperty("--px"); hero.style.removeProperty("--py"); }
    if (track) track.style.transform = "";
    doc.querySelectorAll(".tilt, .mag").forEach(function (el) { ["--rx", "--ry", "--mx", "--my"].forEach(function (p) { el.style.removeProperty(p); }); });
    M.tilt = null; paintBar();
  }
  window.addEventListener("scroll", function () { if (!M.on) paintBar(); }, { passive: true });
  hooks.motion = function (on) { if (on) motionOn(); else motionOff(); };
  window.addEventListener("pointermove", function (e) {
    if (!M.on || e.pointerType !== "mouse") return;
    M.cx = e.clientX; M.cy = e.clientY;
    if (cur) cur.classList.add("is-on");
    if (hero) {
      var r = hero.getBoundingClientRect();
      if (e.clientY < r.bottom) { M.tx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); M.ty = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1); }
    }
  }, { passive: true });
  doc.addEventListener("pointerleave", function () { if (cur) cur.classList.remove("is-on"); M.tx = M.ty = 0; });
  if (cur) doc.addEventListener("pointerover", function (e) {
    var t = e.target.closest ? e.target : null;
    cur.classList.toggle("is-top", !!(t && t.closest(".top")));        // the top bar keeps the plain pointer
    cur.classList.toggle("is-link", !!(t && t.closest("a, button")));
  });
  doc.querySelectorAll(".card").forEach(function (el) {
    var tilts = false;   // cards never tilt: a tilted card looked like it was growing under the mouse
    if (tilts) el.classList.add("tilt");
    el.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = el.getBoundingClientRect();
      el.style.setProperty("--gx", (e.clientX - r.left).toFixed(0) + "px");
      el.style.setProperty("--gy", (e.clientY - r.top).toFixed(0) + "px");
      if (!M.on || !tilts) return;
      var nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      var amp = clamp(1600 / Math.max(r.width, r.height), 1.6, 4.5);
      if (!M.tilt || M.tilt.el !== el) {
        if (M.tilt) { M.tilt.el.style.removeProperty("--rx"); M.tilt.el.style.removeProperty("--ry"); }
        M.tilt = { el: el, rx: 0, ry: 0, trx: 0, try_: 0, active: true };
      }
      M.tilt.active = true; M.tilt.trx = -ny * amp; M.tilt.try_ = nx * amp;
    });
    el.addEventListener("pointerleave", function () { if (M.tilt && M.tilt.el === el) { M.tilt.active = false; M.tilt.trx = M.tilt.try_ = 0; } });
  });
  doc.querySelectorAll(".btn, .nav a").forEach(function (el) {
    el.classList.add("mag");
    el.addEventListener("pointermove", function (e) {
      if (!M.on || e.pointerType !== "mouse") return;
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (((e.clientX - r.left) / r.width - 0.5) * 10).toFixed(1) + "px");
      el.style.setProperty("--my", (((e.clientY - r.top) / r.height - 0.5) * 8).toFixed(1) + "px");
    });
    el.addEventListener("pointerleave", function () { el.style.removeProperty("--mx"); el.style.removeProperty("--my"); });
  });
  doc.addEventListener("pointerdown", function (e) {
    if (true) return;                                         // no ring on a tap: touch only scrolls
    var b = doc.createElement("span"); b.className = "ring"; b.setAttribute("aria-hidden", "true");
    b.style.left = e.clientX + "px"; b.style.top = e.clientY + "px";
    doc.body.appendChild(b);
    setTimeout(function () { b.remove(); }, 800);
  }, { passive: true });

  // ---------- pause button ----------
  var btn = doc.querySelector(".motion"), btnText = btn.querySelector(".motion__text");
  function label() {
    btn.classList.toggle("is-off", state.paused);
    btnText.textContent = state.paused ? "Play motion" : "Pause motion";
  }
  btn.addEventListener("click", function () {
    state.paused = !state.paused; save("bk7-motion", state.paused ? "off" : "on");
    root.classList.toggle("still", state.paused); label(); refresh();
  });
  doc.addEventListener("visibilitychange", function () { state.hidden = doc.hidden; refresh(); });
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function (e) { state.reduced = e.matches; if (e.matches) { state.paused = true; root.classList.add("still"); } label(); refresh(); });
  root.classList.toggle("still", state.paused);
  label();

  // ---------- start ----------
  F.t0 = performance.now() / 1000;
  if (!moving()) F.t0 -= 100;
  requestAnimationFrame(function () { setTimeout(function () { root.classList.add("play"); }, moving() ? 220 : 0); });
  refresh();
})();
