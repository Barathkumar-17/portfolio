// Portfolio v6. Plain JavaScript, no libraries.
// Calm motion only: text rises out of masks, sections ease in, the hero settles as you scroll,
// and a few things lean gently toward the pointer. Everything stops with Pause motion or reduced motion.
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
  function hash(i, j) { var h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y) {                                   // smooth value noise, 0..1
    var X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
    var u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    var a = hash(X, Y), b = hash(X + 1, Y), c = hash(X, Y + 1), d = hash(X + 1, Y + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // ---------- the living background: warm smoke that drifts, lit by the pointer ----------
  // Drawn small (one pixel per 12 CSS px) and scaled up, so it stays soft and cheap.
  var smoke = doc.querySelector(".smoke"), SM = { on: false, raf: 0, last: 0, t: 0, lx: 0.72, ly: 0.28, tx: 0.72, ty: 0.28, glow: 0, gt: 0.4, pulse: 0, sy: 0 };
  var sctx = smoke && smoke.getContext("2d"), simg = null, SW = 0, SH = 0, CELL = 12;
  function smokeSize() {
    if (!sctx) return;
    SW = Math.max(16, Math.ceil(window.innerWidth / CELL)); SH = Math.max(16, Math.ceil(window.innerHeight / CELL));
    smoke.width = SW; smoke.height = SH; simg = sctx.createImageData(SW, SH);
  }
  function smokeDraw() {
    if (!simg) return;
    var d = simg.data, t = SM.t, sy = SM.sy, asp = SW / SH, gl = SM.glow + SM.pulse;
    var lx = SM.lx * SW, ly = SM.ly * SH, rr = Math.pow(SW * 0.34, 2);
    for (var j = 0; j < SH; j++) {
      var y = j / SH * 1.9 + sy;
      for (var i = 0; i < SW; i++) {
        var x = i / SW * 1.9 * asp;
        // domain warp: the noise is pushed around by more noise, which reads as slow smoke
        var wx = vnoise(x * 1.3 + t * 0.05, y * 1.3 - t * 0.04), wy = vnoise(x * 1.3 - t * 0.03 + 5.2, y * 1.3 + t * 0.05 + 1.3);
        var n = vnoise(x + wx * 1.7 + t * 0.02, y + wy * 1.7 - t * 0.015) * 0.7 + vnoise(x * 2.6 - t * 0.03, y * 2.6 + wx) * 0.3;
        var m = n * n * (3 - 2 * n);                          // soften
        var dx = i - lx, dy = (j - ly) * 1.15, L = Math.exp(-(dx * dx + dy * dy) / rr) * gl;
        var ember = Math.max(0, m - 0.6) * 0.5;              // faint warm wisps where the smoke is thick
        var lit = ember + L * (0.3 + 0.7 * m), k = (j * SW + i) * 4;
        d[k]     = 24 + m * 13 + lit * 38;
        d[k + 1] = 21 + m * 9 + lit * 25;
        d[k + 2] = 18 + m * 6 + lit * 13;
        d[k + 3] = 255;
      }
    }
    sctx.putImageData(simg, 0, 0);
  }
  function smokeFrame(now) {
    SM.raf = requestAnimationFrame(smokeFrame);
    if (now - SM.last < 33) return;                          // about 30 frames a second is plenty for smoke
    var dt = Math.min(0.1, (now - (SM.last || now)) / 1000); SM.last = now;
    SM.t += dt;
    SM.lx = lerp(SM.lx, SM.tx, 0.05); SM.ly = lerp(SM.ly, SM.ty, 0.05);
    SM.glow = lerp(SM.glow, SM.gt, 0.04); SM.pulse *= 0.94;
    SM.sy = lerp(SM.sy, window.scrollY / Math.max(1, window.innerHeight) * 0.35, 0.08);   // the smoke drifts up as you scroll
    smokeDraw();
  }
  function smokeOn() { if (!sctx || SM.on) return; SM.on = true; SM.last = 0; SM.raf = requestAnimationFrame(smokeFrame); }
  function smokeOff() { if (!SM.on) { smokeDraw(); return; } SM.on = false; cancelAnimationFrame(SM.raf); SM.raf = 0; SM.glow = SM.gt; smokeDraw(); }
  if (sctx) {
    smokeSize(); SM.t = 40 + Math.random() * 40;
    window.addEventListener("resize", function () { smokeSize(); if (!SM.on) smokeDraw(); });
    window.addEventListener("pointermove", function (e) { SM.tx = e.clientX / window.innerWidth; SM.ty = e.clientY / window.innerHeight; SM.gt = 0.75; }, { passive: true });
    doc.addEventListener("pointerleave", function () { SM.gt = 0.4; });
    window.addEventListener("pointerdown", function (e) { SM.tx = e.clientX / window.innerWidth; SM.ty = e.clientY / window.innerHeight; if (e.pointerType !== "mouse") { SM.lx = SM.tx; SM.ly = SM.ty; } SM.pulse = 0.5; }, { passive: true });
    hooks.push(function (on) { if (on) smokeOn(); else smokeOff(); });
    requestAnimationFrame(function () { smoke.classList.add("is-on"); });
  }


  // ---------- scattered characters: drift on their own, never follow the pointer ----------
  // A sparse field of code characters, thick where a slow noise is high, coloured from parchment through
  // tan to ember. It drifts and breathes by itself; scroll moves it at a slower depth, the pointer only
  // tilts it a few pixels, and a tap brightens it for a moment.
  var fieldCv = doc.querySelector(".field"), fctx = fieldCv && fieldCv.getContext("2d");
  var GLY = ".:-=+*/<>01;{}[]#%$&?!~^|";
  var FD = { on: false, raf: 0, last: 0, t: 0, cols: 0, rows: 0, cw: 15, ch: 22, seed: null, pick: null, tx: 0, ty: 0, ox: 0, oy: 0, pulse: 0, boxes: [] };
  var PAL = [[240, 226, 204], [232, 168, 98], [236, 110, 72]];   // parchment, tan, ember
  function fieldSize() {
    if (!fctx) return;
    var small = window.innerWidth < 720;
    FD.cw = small ? 12 : 15; FD.ch = small ? 18 : 22;
    var d = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
    fieldCv.width = Math.round(W * d); fieldCv.height = Math.round(H * d); fctx.setTransform(d, 0, 0, d, 0, 0);
    FD.cols = Math.ceil(W / FD.cw) + 4; FD.rows = Math.ceil(H / FD.ch) + 4;
    FD.font = "500 " + (small ? 10.5 : 12.5) + "px \"JetBrains Mono\", ui-monospace, monospace";
    // text blocks, in page coordinates: characters behind them stay faint so words always read
    fieldBoxes();
    var heroEl = doc.querySelector(".hero"), endEl = doc.querySelector(".sec--end");
    FD.heroH = heroEl ? heroEl.offsetHeight : H; FD.endTop = endEl ? endEl.getBoundingClientRect().top + window.scrollY : 1e9;
  }
  var BOXSEL = ".hero__name, .hero__role, .hero__side, .end__h, .end__side, .sec__h, .win > *, .log__h, .log li > *, .job__big, .job__body > *, .more__h, .more li, .kit dt, .kit dd, .ticker, .foot";
  function fieldBoxes() {
    FD.boxes = [];
    var sy = window.scrollY;
    doc.querySelectorAll(BOXSEL).forEach(function (el) {
      var r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      FD.boxes.push({ l: r.left - 16, r: r.right + 16, t: r.top + sy - 12, b: r.bottom + sy + 12 });
    });
  }
  function cellSeed(i, j) { return hash(i * 1.37 + 11.3, j * 0.91 - 4.7); }
  function fieldDraw() {
    if (!fctx) return;
    var W = window.innerWidth, H = window.innerHeight, cw = FD.cw, chh = FD.ch, t = FD.t, sy = window.scrollY;
    fctx.clearRect(0, 0, W, H); fctx.font = FD.font; fctx.textBaseline = "top";
    // stronger in the hero and the contact section, quieter behind the long reading parts, changing gradually
    var heroVis = clamp(1 - sy / Math.max(1, FD.heroH * 0.9), 0, 1), endVis = clamp((sy + H - FD.endTop) / H, 0, 1);
    var strength = (0.62 + 0.38 * Math.max(heroVis, endVis)) * (1 + FD.pulse);
    var py = sy * 0.32 + FD.oy, px = FD.ox;                 // the field sits deeper than the page, so it scrolls slower
    var j0 = Math.floor(py / chh) - 1, i0 = Math.floor(px / cw) - 1, last = "";
    for (var jj = 0; jj < FD.rows; jj++) {
      var j = j0 + jj, y = j * chh - py;
      for (var ii = 0; ii < FD.cols; ii++) {
        var i = i0 + ii, x = i * cw - px;
        var r = cellSeed(i, j);
        var wx = vnoise(i * 0.035 + t * 0.05, j * 0.05 - t * 0.03);
        var n = vnoise(i * 0.028 + wx * 1.6 - t * 0.035, j * 0.045 + t * 0.022);   // where the field gathers
        var dens = Math.max(0, n - 0.28) * 1.35;
        if (r > dens * 0.7) continue;
        var wave = vnoise(i * 0.012 - t * 0.09, j * 0.02 + t * 0.04);              // slow bright swells drifting across
        var a = (0.16 + 0.78 * dens + Math.max(0, wave - 0.52) * 1.9) * strength;
        if (r < dens * 0.05) a *= 1.7;                       // a few stand out
        var docY = y + sy;
        for (var b = 0; b < FD.boxes.length; b++) { var B = FD.boxes[b]; if (x + cw * 0.5 > B.l && x < B.r && docY + chh * 0.5 > B.t && docY < B.b) { a *= 0.22; break; } }
        if (y < 70) a *= 0.3;                                // stay quiet behind the header
        if (a < 0.03) continue;
        a = Math.min(a, 0.92);
        var hue = vnoise(i * 0.02 + 40 + t * 0.02, j * 0.03 - t * 0.015), c0, c1, k;
        if (hue < 0.5) { c0 = PAL[0]; c1 = PAL[1]; k = hue * 2; } else { c0 = PAL[1]; c1 = PAL[2]; k = (hue - 0.5) * 2; }
        k = k * k * (3 - 2 * k);
        var col = "rgba(" + ((c0[0] + (c1[0] - c0[0]) * k) | 0) + "," + ((c0[1] + (c1[1] - c0[1]) * k) | 0) + "," + ((c0[2] + (c1[2] - c0[2]) * k) | 0) + "," + a.toFixed(2) + ")";
        var g = GLY[(((hash(i, j * 7.1) * 97) | 0) + ((t * 0.3 + r * 10) | 0)) % GLY.length];   // each character changes now and then, on its own clock
        if (col !== last) { fctx.fillStyle = col; last = col; }
        fctx.fillText(g, x, y);
      }
    }
  }
  function fieldFrame(now) {
    FD.raf = requestAnimationFrame(fieldFrame);
    if (now - FD.last < 40) return;                          // about 25 frames a second
    var dt = Math.min(0.1, (now - (FD.last || now)) / 1000); FD.last = now;
    FD.t += dt; FD.pulse *= 0.93;
    FD.ox = lerp(FD.ox, FD.tx, 0.04); FD.oy = lerp(FD.oy, FD.ty, 0.04);
    fieldDraw();
  }
  function fieldOn() { if (!fctx || FD.on) return; FD.on = true; FD.last = 0; FD.raf = requestAnimationFrame(fieldFrame); }
  function fieldOff() { if (!fctx) return; if (FD.on) { FD.on = false; cancelAnimationFrame(FD.raf); FD.raf = 0; } FD.ox = FD.oy = 0; FD.pulse = 0; fieldDraw(); }
  if (fctx) {
    fieldSize(); FD.t = 30 + Math.random() * 30;
    var fRs; window.addEventListener("resize", function () { clearTimeout(fRs); fRs = setTimeout(function () { fieldSize(); if (!FD.on) fieldDraw(); }, 120); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { setTimeout(function () { fieldSize(); if (!FD.on) fieldDraw(); }, 60); });
    // page height shifts as sections reveal and fonts land, so the text boxes are measured again now and then
    if (window.ResizeObserver) { var fBo; new ResizeObserver(function () { clearTimeout(fBo); fBo = setTimeout(fieldBoxes, 200); }).observe(doc.body); }
    window.addEventListener("scroll", function () { if (!FD.on) fieldDraw(); }, { passive: true });
    window.addEventListener("pointermove", function (e) { if (e.pointerType !== "mouse") return; FD.tx = (e.clientX / window.innerWidth - 0.5) * 28; FD.ty = (e.clientY / window.innerHeight - 0.5) * 18; }, { passive: true });
    window.addEventListener("pointerdown", function () { FD.pulse = 0.45; }, { passive: true });
    hooks.push(function (on) { if (on) fieldOn(); else fieldOff(); });
    requestAnimationFrame(function () { fieldCv.classList.add("is-on"); });
  }

  var hero = doc.querySelector(".hero"), heroIn = doc.querySelector(".hero__in");
  function refresh() {}

  // ---------- the name rises in, letter by letter ----------
  var first = doc.querySelector(".hero__first"), nameEl = doc.querySelector(".hero__name"), ini = doc.querySelector(".hero__ini");
  if (first && moving()) {
    var word = first.textContent; first.textContent = "";
    for (var q = 0; q < word.length; q++) {
      var r = doc.createElement("span"), c = doc.createElement("span");
      r.className = "rise"; c.textContent = word[q]; c.style.setProperty("--d", (0.12 + q * 0.045).toFixed(3) + "s");
      r.appendChild(c); first.appendChild(r);
    }
    if (ini) { var w = ini.textContent; ini.textContent = ""; var c2 = doc.createElement("span"); c2.textContent = w; c2.style.display = "inline-block"; c2.style.setProperty("--d", (0.2 + word.length * 0.045).toFixed(3) + "s"); ini.appendChild(c2); }
    root.classList.add("play-name");
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add("name-in"); }); });
  }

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

  // ---------- header, menu, nav ----------
  var bar = doc.getElementById("top-bar"), lastY = window.scrollY;
  var menuBtn = doc.querySelector(".menu-btn"), nav = doc.getElementById("nav");
  function onScroll() {
    var y = window.scrollY, open = nav.classList.contains("is-open");
    bar.classList.toggle("is-solid", y > 24);
    if (!open && y > 320 && y > lastY + 4) bar.classList.add("is-hidden");
    else if (y < lastY - 4 || y < 320) bar.classList.remove("is-hidden");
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

  if ("IntersectionObserver" in window) {
    var near = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle("is-near", e.isIntersecting); }); }, { rootMargin: "-30% 0px -40% 0px" });
    doc.querySelectorAll(".job").forEach(function (j) { near.observe(j); });
  }

  // cards keep a soft light under the pointer
  doc.querySelectorAll(".win, .more li").forEach(function (el) {
    el.addEventListener("pointermove", function (e) { var r = el.getBoundingClientRect(); el.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px"); el.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px"); }, { passive: true });
  });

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
    var reBox = 0;
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        if (moving()) e.target.querySelectorAll(".count").forEach(countUp);
        seen.unobserve(e.target);
        clearTimeout(reBox); reBox = setTimeout(function () { if (typeof fieldBoxes === "function") fieldBoxes(); }, 1500);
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
  var mags = [], heads = Array.prototype.slice.call(doc.querySelectorAll(".sec__h .ln, .end__h"));
  function frame() {
    M.raf = requestAnimationFrame(frame);
    paintBar();
    var y = window.scrollY, v = y - M.lastY; M.lastY = y;
    M.vel = lerp(M.vel, v, 0.18);
    if (heroIn) {                                            // the hero settles back as you scroll past it
      var hh = hero.offsetHeight, k = clamp(y / Math.max(1, hh), 0, 1), hk = (k * 100).toFixed(1);
      if (M.hk !== hk) { M.hk = hk; heroIn.style.transform = k > 0 ? "translate3d(0," + (y * 0.18).toFixed(1) + "px,0)" : ""; heroIn.style.opacity = k > 0 ? (1 - k * 0.85).toFixed(3) : ""; }
    }
    for (var hI = 0; hI < heads.length; hI++) {             // big headings drift sideways a little as they pass
      var H = heads[hI], hr = H.getBoundingClientRect();
      if (hr.bottom < -50 || hr.top > window.innerHeight + 50) continue;
      var pr = clamp((window.innerHeight - hr.top) / (window.innerHeight + hr.height), 0, 1), hx = ((0.5 - pr) * Math.min(44, window.innerWidth * 0.03)).toFixed(1);
      if (H._x !== hx) { H._x = hx; H.style.transform = "translate3d(" + hx + "px,0,0)"; }
    }
    if (track) {
      M.tick -= 0.45 + Math.min(5, Math.abs(M.vel) * 0.12);
      if (!M.half) M.half = track.scrollWidth / 2;
      if (M.half > 0 && -M.tick > M.half) M.tick += M.half;
      track.style.transform = "translate3d(" + M.tick.toFixed(1) + "px,0,0)";
    }
    for (var i = 0; i < mags.length; i++) {
      var G = mags[i];
      G.x = lerp(G.x, G.tx, 0.1); G.y = lerp(G.y, G.ty, 0.1);
      var key = G.x.toFixed(1) + "," + G.y.toFixed(1);
      if (G.key !== key) { G.key = key; G.el.style.transform = Math.abs(G.x) + Math.abs(G.y) < 0.05 ? "" : "translate3d(" + G.x.toFixed(1) + "px," + G.y.toFixed(1) + "px,0)"; }
    }
  }
  function motionOn() { if (M.on) return; M.on = true; root.classList.add("moving"); M.lastY = window.scrollY; M.raf = requestAnimationFrame(frame); }
  function motionOff() {
    if (!M.on) return; M.on = false; root.classList.remove("moving");
    cancelAnimationFrame(M.raf); M.raf = 0; M.half = 0;
    if (track) track.style.transform = "";
    if (heroIn) { heroIn.style.transform = ""; heroIn.style.opacity = ""; M.hk = ""; }
    heads.forEach(function (H) { H.style.transform = ""; H._x = ""; });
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
      G.tx = (e.clientX - (r.left + r.width / 2)) * 0.14; G.ty = (e.clientY - (r.top + r.height / 2)) * 0.2;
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
      root.classList.add("name-in");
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
