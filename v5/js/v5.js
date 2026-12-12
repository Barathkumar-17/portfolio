// Portfolio v5. Plain JavaScript, no libraries.
// The hero is a wall of flip panels, like a kinetic facade or a flip-panel sign. Each panel turns on its
// vertical axis with a small spring: stone in front, apricot or Klein blue on the back. Slow noise decides
// which panels rest turned, the pointer turns the ones near it, and a tap sends a square ripple out.
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduceMQ = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var state = { paused: load("bk5-motion") === "off", reduced: reduceMQ.matches, hidden: doc.hidden };
  function moving() { return !state.paused && !state.reduced && !state.hidden; }
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  // ---------- noise ----------
  var perm = new Uint8Array(512);
  (function () {
    var p = [], s = 5151;
    for (var i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; var j = s % (i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) perm[i] = p[i & 255];
  })();
  var grads = [];
  for (var gi = 0; gi < 256; gi++) { var an = gi / 256 * Math.PI * 2; grads.push([Math.cos(an), Math.sin(an)]); }
  function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function noise(x, y) {
    var X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y;
    X &= 255; Y &= 255;
    var g00 = grads[perm[X + perm[Y]]], g10 = grads[perm[X + 1 + perm[Y]]];
    var g01 = grads[perm[X + perm[Y + 1]]], g11 = grads[perm[X + 1 + perm[Y + 1]]];
    var u = fade(xf), v = fade(yf);
    return lerp(lerp(g00[0] * xf + g00[1] * yf, g10[0] * (xf - 1) + g10[1] * yf, u),
                lerp(g01[0] * xf + g01[1] * (yf - 1), g11[0] * (xf - 1) + g11[1] * (yf - 1), u), v);
  }
  function hash(i, j, s) { var h = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return h - Math.floor(h); }

  function fit(canvas) {
    var r = canvas.getBoundingClientRect();
    var d = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx: ctx, w: r.width, h: r.height };
  }

  // shade a hex colour: k > 0 toward white, k < 0 toward black
  var shadeCache = {};
  function shade(hex, k) {
    var key = hex + (Math.round(k * 20) / 20);
    if (shadeCache[key]) return shadeCache[key];
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, t = k < 0 ? 0 : 255, a = Math.abs(Math.round(k * 20) / 20);
    r = Math.round(r + (t - r) * a); g = Math.round(g + (t - g) * a); b = Math.round(b + (t - b) * a);
    return (shadeCache[key] = "rgb(" + r + "," + g + "," + b + ")");
  }

  // ---------- one wall of flip panels ----------
  // o: { cw, ch, gap, front, edge, backs: [hex,...], blueShare, seed, scale, rest, dim(x,y,W,H) -> 0..1, intro }
  function Wall(canvas, o) {
    this.c = canvas; this.o = o; this.p = []; this.cols = 0; this.rows = 0; this.W = 0; this.H = 0;
    this.ptr = { x: -999, y: -999, on: 0, tx: -999, ty: -999, ton: 0 };
    this.waves = []; this.t0 = performance.now() / 1000; this.awake = 0;
  }
  Wall.prototype.layout = function () {
    var f = fit(this.c), o = this.o;
    this.ctx = f.ctx; this.W = f.w; this.H = f.h;
    var cols = Math.ceil(f.w / o.cw) + 1, rows = Math.ceil(f.h / o.ch) + 1;
    if (cols === this.cols && rows === this.rows) return;
    var old = this.p, oc = this.cols; this.cols = cols; this.rows = rows; this.p = [];
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      var prev = i < oc && old[j * oc + i];
      var hb = hash(i, j, o.seed);
      this.p.push(prev || { a: 0, v: 0, back: hb < o.blueShare ? o.backs[1] : o.backs[0], dir: hash(j, i, o.seed + 3) < 0.5 ? 1 : -1, ph: hb * 6.28 });
    }
  };
  Wall.prototype.target = function (i, j, t, still, dim) {
    var o = this.o, n = noise(i * o.scale + o.seed, j * o.scale * 1.3 + o.seed * 0.7 + (state.reduced ? 0 : performance.now() / 1000 * 0.045));
    var a = n > o.rest && dim > 0.99 ? Math.PI : 0;         // panels that rest turned (never behind text)
    if (!still) a += 0.08 * Math.sin(t * 0.9 + i * 0.35 - j * 0.22);   // a faint sway across the wall
    var P = this.ptr;
    if (P.on > 0.01) {
      var cx = (i + 0.5) * o.cw, cy = (j + 0.5) * o.ch;
      var d = Math.max(Math.abs(cx - P.x) / o.cw, Math.abs(cy - P.y) / o.ch);   // square reach, no round blob
      var reach = o.reach || 3.2;
      if (d < reach) a += Math.PI * P.on * Math.pow(1 - d / reach, 1.4);
    }
    var now = performance.now() / 1000;
    for (var w = 0; w < this.waves.length; w++) {
      var W8 = this.waves[w], age = now - W8.at, dd = Math.max(Math.abs(i - W8.i), Math.abs(j - W8.j));
      var ring = age * 13 - dd;
      if (ring > 0 && ring < 1.6) a += Math.PI * Math.max(0, 1 - age / 1.8);
    }
    return a;
  };
  Wall.prototype.step = function (t, dt, still) {
    this.layout();
    var o = this.o, ctx = this.ctx, W = this.W, H = this.H, now = performance.now() / 1000;
    var P = this.ptr;
    P.x = P.x < -900 ? P.tx : lerp(P.x, P.tx, 0.25); P.y = P.y < -900 ? P.ty : lerp(P.y, P.ty, 0.25);
    P.on = lerp(P.on, P.ton, 0.12);
    this.waves = this.waves.filter(function (w) { return now - w.at < 1.9; });
    var age = now - this.t0, k = Math.min(2.5, dt * 60), busy = 0;
    ctx.clearRect(0, 0, W, H);
    var gap = o.gap, pw = o.cw - gap, ph = o.ch - gap, depth = o.depth || 4;
    for (var j = 0; j < this.rows; j++) for (var i = 0; i < this.cols; i++) {
      var x = i * o.cw + gap / 2, y = j * o.ch + gap / 2, dim = o.dim ? o.dim(x + pw / 2, y + ph / 2, W, H) : 1;
      var p = this.p[j * this.cols + i], T = this.target(i, j, t, still, dim) * p.dir;
      if (o.intro && !still) {                                   // the wall turns in from the left on load
        var start = 0.15 + i * 0.03 + j * 0.012;
        if (age < start) { p.a = Math.PI / 2; p.v = 0; }
      }
      if (still) { p.a = T; p.v = 0; }
      else {
        p.v += (T - p.a) * 0.075 * k; p.v *= Math.pow(0.8, k); p.a += p.v * k;
        if (Math.abs(p.v) > 0.002 || Math.abs(T - p.a) > 0.01) busy++;
      }
      var c = Math.cos(p.a), s = Math.sin(p.a);
      var w = pw * Math.abs(c);
      var face = c >= 0 ? o.front : p.back;
      var light = (Math.abs(c) - 1) * 0.16;                     // turning faces darken a touch
      if (c < 0 && dim < 1) face = shade(face, (1 - dim) * 0.55);
      if (w < pw * 0.3) continue;                              // edge-on panels are skipped, so no thin slivers
      ctx.fillStyle = Math.abs(light) > 0.02 ? shade(face, light) : face;
      ctx.fillRect(x + (pw - w) / 2, y, w, ph);
      var edge = depth * Math.abs(s);
      if (Math.abs(s) > 0.4 && w > 2) {                          // the panel's thickness shows only mid-turn
        ctx.fillStyle = shade(face, -0.12);                        // edge is a darker tone of the face it belongs to
        ctx.globalAlpha = 0.4 + 0.6 * dim;
        var ex = (s * (c >= 0 ? 1 : -1)) > 0 ? x + (pw + w) / 2 : x + (pw - w) / 2 - edge;
        ctx.fillRect(ex, y, edge, ph);
        ctx.globalAlpha = 1;
      }
    }
    return busy;
  };
  Wall.prototype.tap = function (x, y) {
    this.waves.push({ i: Math.floor(x / this.o.cw), j: Math.floor(y / this.o.ch), at: performance.now() / 1000 });
    if (this.waves.length > 3) this.waves.shift();
  };

  // ---------- loops: each wall draws while it is on screen and has something to do ----------
  var walls = [];
  function run(canvas, o, opts) {
    var wall = new Wall(canvas, o), host = opts.host || canvas;
    var R = { wall: wall, raf: 0, last: 0, vis: true, idleUntil: 0, always: !!opts.always, fps: opts.fps || 60 };
    function frame(nowMs) {
      R.raf = requestAnimationFrame(frame);
      var dt = R.last ? (nowMs - R.last) / 1000 : 1 / 60;
      if (dt < 1 / R.fps - 0.004) return;
      R.last = nowMs;
      var busy = wall.step(nowMs / 1000, Math.min(dt, 0.05), false);
      if (!R.always && !busy && wall.ptr.on < 0.02 && nowMs / 1000 > R.idleUntil) stop();
    }
    function start() { if (R.raf || !moving() || !R.vis) return; R.last = 0; R.raf = requestAnimationFrame(frame); }
    function stop() { if (R.raf) cancelAnimationFrame(R.raf); R.raf = 0; }
    function still() { stop(); wall.step(0, 0, true); }
    R.start = start; R.stop = stop; R.still = still;
    R.wake = function (sec) { R.idleUntil = Math.max(R.idleUntil, performance.now() / 1000 + (sec || 0.5)); start(); };
    host.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !moving()) return;
      var r = canvas.getBoundingClientRect();
      wall.ptr.tx = e.clientX - r.left; wall.ptr.ty = e.clientY - r.top; wall.ptr.ton = 1; R.wake(0.6);
    });
    host.addEventListener("pointerleave", function () { wall.ptr.ton = 0; R.wake(1.2); });
    host.addEventListener("pointerdown", function (e) {
      if (!moving()) return;
      var r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (x < 0 || y < 0 || x > r.width || y > r.height) return;
      wall.tap(x, y);
      if (e.pointerType !== "mouse") { wall.ptr.tx = x; wall.ptr.ty = y; wall.ptr.x = x; wall.ptr.y = y; wall.ptr.ton = 1; setTimeout(function () { wall.ptr.ton = 0; }, 450); }
      R.wake(2);
    });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
      R.vis = es[0].isIntersecting;
      if (!R.vis) stop(); else if (R.always) start(); else if (!fine) R.wake(2.2);
    }).observe(canvas);
    var rs = 0;
    window.addEventListener("resize", function () { clearTimeout(rs); rs = setTimeout(function () { wall.cols = 0; if (!R.raf) wall.step(0, 0, true); }, 80); });
    wall.step(0, 0, true);
    walls.push(R);
    return R;
  }
  var hooks = {};
  function refresh() {
    walls.forEach(function (R) { if (moving() && (R.always || R.raf)) R.start(); else if (!moving()) R.still(); });
    if (hooks.motion) hooks.motion(moving());
  }

  var C = { stone: "#ECE9E2", stone2: "#D9D4C9", blue: "#002FA7", apri: "#FFB38A", ink: "#17181B", deep: "#00268A", card: "#E5E1D8" };

  // hero wall
  var hero = doc.querySelector(".hero"), heroCanvas = doc.querySelector(".field");
  var heroWall = null, textBoxes = [];
  function measureText() {
    if (!heroCanvas) return;
    var cr = heroCanvas.getBoundingClientRect(), pad = 18;
    textBoxes = [];
    doc.querySelectorAll(".hero__first, .hero__ini, .hero__role, .hero__lede, .hero__wins li, .hero__acts .btn").forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (el.classList.contains("hero__role") || el.classList.contains("hero__lede")) {
        // use the width of the text itself, not the whole block
        var rg = doc.createRange(); rg.selectNodeContents(el); var rr = rg.getBoundingClientRect(); r = { left: rr.left, top: rr.top, right: rr.right, bottom: rr.bottom };
      }
      textBoxes.push([r.left - cr.left - pad, r.top - cr.top - pad, r.right - cr.left + pad, r.bottom - cr.top + pad]);
    });
    if (heroWall && !heroWall.raf) heroWall.wall.step(0, 0, true);
  }
  if (heroCanvas) {
    var small = heroCanvas.getBoundingClientRect().width < 620;
    var nameBox = null;
    heroWall = run(heroCanvas, {
      cw: small ? 26 : 34, ch: small ? 40 : 52, gap: small ? 4 : 5, depth: small ? 3 : 4,
      front: C.stone, backs: [C.apri, C.blue], blueShare: 0.16, seed: 7, scale: small ? 0.16 : 0.11, rest: small ? 0.08 : 0.26, reach: small ? 2.6 : 3.4, intro: true,
      // panels behind any line of hero text turn paler, so the text stays easy to read
      dim: function (x, y) {
        for (var q = 0; q < textBoxes.length; q++) { var b = textBoxes[q]; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) return 0.28; }
        return 1;
      }
    }, { always: true, host: hero });
  }
  // card strips and the contact block
  doc.querySelectorAll(".glyph").forEach(function (cv, n) {
    var seed = +cv.getAttribute("data-seed") || 1, end = cv.classList.contains("glyph--end");
    run(cv, end ? {
      cw: 30, ch: 46, gap: 5, depth: 4, front: "#00278F", backs: [C.apri, "#EEEBE4"], blueShare: 0.25, seed: seed, scale: 0.15, rest: 0.04, reach: 3.2
    } : {
      cw: 18, ch: 28, gap: 3, depth: 2.5, front: "#DDD9CF", backs: n % 2 ? [C.blue, C.apri] : [C.apri, C.blue], blueShare: 0.22, seed: seed, scale: 0.16, rest: 0.22, reach: 3
    }, { always: end, host: cv.closest(".card") });
  });

  // ---------- the name: letters turn up like the panels ----------
  var nameEl = doc.querySelector(".hero__first"), iniEl = doc.querySelector(".hero__ini");
  if (nameEl) {
    var txt = nameEl.textContent.trim();
    nameEl.textContent = "";
    for (var li = 0; li < txt.length; li++) {
      var ch = doc.createElement("span");
      ch.className = "ch"; ch.textContent = txt[li]; ch.setAttribute("aria-hidden", "true");
      ch.style.setProperty("--i", li);
      nameEl.appendChild(ch);
    }
    if (iniEl) { iniEl.classList.add("ch"); iniEl.setAttribute("aria-hidden", "true"); iniEl.style.setProperty("--i", txt.length + 2); }
  }

  measureText();
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(measureText);
  window.addEventListener("resize", function () { setTimeout(measureText, 120); });
  setTimeout(measureText, 1600);

  // ---------- header, menu, nav ----------
  var bar = doc.getElementById("top-bar"), lastY = window.scrollY;
  function onScroll() {
    var y = window.scrollY;
    bar.classList.toggle("is-stuck", y > 8);
    var open = nav.classList.contains("is-open");
    if (!open && y > 320 && y > lastY + 4) bar.classList.add("is-hidden");
    else if (y < lastY - 4 || y < 320) bar.classList.remove("is-hidden");
    lastY = y;
  }
  var menuBtn = doc.querySelector(".menu-btn"), nav = doc.getElementById("nav");
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  bar.addEventListener("focusin", function () { bar.classList.remove("is-hidden"); });
  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
    if (open) bar.classList.remove("is-hidden");
  }
  menuBtn.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); menuBtn.focus(); } });
  var navLinks = nav.querySelectorAll("a"), navBar = nav.querySelector(".nav__bar"), current = null, hoverLink = null;
  function placeBar() {
    var a = hoverLink || current;
    if (!navBar) return;
    if (!a || !a.offsetWidth) { navBar.classList.remove("is-on"); return; }
    var nr = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
    navBar.style.width = r.width + "px";
    navBar.style.transform = "translateX(" + (r.left - nr.left) + "px)";
    navBar.classList.add("is-on");
    navLinks.forEach(function (l) { l.style.color = hoverLink ? (l === hoverLink ? "#fff" : "") : ""; });
  }
  navLinks.forEach(function (a) {
    a.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { hoverLink = a; placeBar(); } });
    a.addEventListener("pointerleave", function () { hoverLink = null; placeBar(); });
  });
  function setCurrent(a) {
    current = a;
    navLinks.forEach(function (l) { if (l === a) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); });
    placeBar();
  }
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var hit = null; navLinks.forEach(function (a) { if (a.getAttribute("href") === "#" + e.target.id) hit = a; });
        setCurrent(hit);
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    doc.querySelectorAll(".sec").forEach(function (s) { spy.observe(s); });
    if (hero) new IntersectionObserver(function (es) { if (es[0].isIntersecting) setCurrent(null); }, { rootMargin: "-45% 0px -50% 0px" }).observe(hero);
  }
  window.addEventListener("resize", placeBar);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(placeBar);

  // ---------- ticker ----------
  var tools = ["Python", "Java", "C++", "TypeScript", "Dart", "FastAPI", "React", "Flutter", "PyTorch", "Streamlit", "Playwright", "SQLite", "MySQL", "Docker", "liboqs", "Git"];
  var track = doc.querySelector(".ticker__track");
  if (track) {
    var html = "";
    for (var c = 0; c < 2; c++) tools.forEach(function (t) { html += "<span>" + t + "</span><i></i>"; });
    track.innerHTML = html;
  }

  // ---------- reveal and count-up ----------
  doc.querySelectorAll(".wins, .grid").forEach(function (g) { Array.prototype.forEach.call(g.children, function (el, i) { el.style.setProperty("--i", i % 2); }); });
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
        if (e.target.classList.contains("card")) setTimeout(function (el) { el.classList.add("settled"); }, 900, e.target);
        if (moving()) e.target.querySelectorAll(".count").forEach(countUp);
        seen.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    doc.querySelectorAll(".sec .rv, .sec__h").forEach(function (el) { seen.observe(el); });
  }

  // ---------- frame loop for things that follow the reader ----------
  var M = { on: false, raf: 0, lastY: window.scrollY, vel: 0, tick: 0, s: {}, half: 0 };
  var prog = doc.createElement("div"); prog.className = "progress"; prog.setAttribute("aria-hidden", "true"); doc.body.appendChild(prog);
  function paintBar() {
    var max = Math.max(1, root.scrollHeight - window.innerHeight), v = (window.scrollY / max).toFixed(4);
    if (M.s.bar !== v) { M.s.bar = v; prog.style.transform = "scaleX(" + v + ")"; }
  }
  var tilts = [];
  function frame() {
    M.raf = requestAnimationFrame(frame);
    paintBar();
    var y = window.scrollY, v = y - M.lastY; M.lastY = y;
    M.vel = lerp(M.vel, v, 0.18);
    if (track) {
      M.tick -= 0.7 + Math.min(14, Math.abs(M.vel) * 0.3);
      if (!M.half) M.half = track.scrollWidth / 2;
      if (M.half > 0 && -M.tick > M.half) M.tick += M.half;
      track.style.transform = "translate3d(" + M.tick.toFixed(1) + "px,0,0)";
    }
    for (var i = 0; i < tilts.length; i++) {
      var T = tilts[i];
      T.rx = lerp(T.rx, T.trx, 0.12); T.ry = lerp(T.ry, T.try, 0.12); T.ty = lerp(T.ty, T.tty, 0.12);
      var key = T.rx.toFixed(2) + "," + T.ry.toFixed(2) + "," + T.ty.toFixed(1);
      if (T.key !== key) { T.key = key; T.el.style.setProperty("--rx", T.rx.toFixed(2) + "deg"); T.el.style.setProperty("--ry", T.ry.toFixed(2) + "deg"); T.el.style.setProperty("--ty", T.ty.toFixed(1) + "px"); }
    }
  }
  function motionOn() { if (M.on) return; M.on = true; root.classList.add("moving"); M.lastY = window.scrollY; M.raf = requestAnimationFrame(frame); }
  function motionOff() {
    if (!M.on) return; M.on = false; root.classList.remove("moving");
    cancelAnimationFrame(M.raf); M.raf = 0; M.s = {}; M.half = 0;
    if (track) track.style.transform = "";
    tilts.forEach(function (T) { T.rx = T.ry = T.ty = T.trx = T.try = T.tty = 0; T.key = ""; T.el.style.removeProperty("--rx"); T.el.style.removeProperty("--ry"); T.el.style.removeProperty("--ty"); });
    paintBar();
  }
  window.addEventListener("scroll", function () { if (!M.on) paintBar(); }, { passive: true });
  hooks.motion = function (on) { if (on) motionOn(); else motionOff(); };
  // cards lean a little toward the pointer
  if (fine) doc.querySelectorAll(".card").forEach(function (el) {
    var T = { el: el, rx: 0, ry: 0, ty: 0, trx: 0, try: 0, tty: 0, key: "" };
    tilts.push(T); el.classList.add("tilt");
    el.addEventListener("pointermove", function (e) {
      if (!M.on) return;
      var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      var lim = r.width > 900 ? 1.2 : 2.6;
      T.try = px * lim * 2; T.trx = -py * lim * 2; T.tty = -4;
    });
    el.addEventListener("pointerleave", function () { T.trx = T.try = 0; T.tty = 0; });
  });

  // ---------- pause button ----------
  var btn = doc.querySelector(".motion"), btnText = btn.querySelector(".motion__text");
  function label() {
    btn.classList.toggle("is-off", state.paused);
    btnText.textContent = state.paused ? "Play motion" : "Pause motion";
    btn.hidden = state.reduced;
  }
  btn.addEventListener("click", function () {
    state.paused = !state.paused; save("bk5-motion", state.paused ? "off" : "on");
    root.classList.toggle("still", state.paused); label(); refresh();
  });
  doc.addEventListener("visibilitychange", function () { state.hidden = doc.hidden; refresh(); });
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function (e) { state.reduced = e.matches; root.classList.toggle("still", state.paused || state.reduced); label(); refresh(); });
  root.classList.toggle("still", state.paused || state.reduced);
  label();

  requestAnimationFrame(function () { setTimeout(function () { root.classList.add("play"); }, moving() ? 120 : 0); });
  if (heroWall && moving()) heroWall.wall.t0 = performance.now() / 1000;
  refresh();
})();
