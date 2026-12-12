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
    if (hooks.motion) hooks.motion(moving());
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

  // Background: a halftone field that swells slowly, drifts with scroll
  // and thickens around the mouse.
  var toneCanvas = doc.querySelector(".tone");
  var mouse = { x: -9999, y: -9999 };
  function drawTone(t) {
    var f = fit(toneCanvas), ctx = f.ctx, W = f.w, H = f.h;
    ctx.clearRect(0, 0, W, H);
    var sp = W < 600 ? 18 : 16, drift = window.scrollY * 0.25;
    var first = Math.floor(drift / sp) * sp - sp;
    ctx.fillStyle = "#CFCFC8";
    ctx.beginPath();
    for (var gy = first; gy - drift < H + sp; gy += sp) {
      var y = gy - drift, row = Math.round(gy / sp), shift = (row & 1) ? sp / 2 : 0;
      for (var x = -sp + shift; x < W + sp; x += sp) {
        var v = Math.sin(x * 0.0075 + t * 0.45) * Math.cos(gy * 0.0062 - t * 0.33) + 0.6 * Math.sin((x + gy) * 0.004 + t * 0.25);
        var n = (v + 1.6) / 3.2, r = 2.5 * Math.pow(n, 2.4);
        var dx = x - mouse.x, dy = y - mouse.y, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 170) { var k = 1 - d / 170; r += 2 * k * k; }
        if (r < 0.35) continue;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }
  if (toneCanvas && toneCanvas.getContext) {
    var toneLoop = new Loop(30, function (t) { drawTone(t); }, null);
    var toneQueued = false;
    var redrawTone = function () {
      if (toneLoop.raf || toneQueued) return;
      toneQueued = true;
      requestAnimationFrame(function () { toneQueued = false; drawTone(0); });
    };
    window.addEventListener("scroll", redrawTone, { passive: true });
    window.addEventListener("resize", redrawTone);
    // the halo follows a mouse, and a finger while it is down
    var halo = { x: -9999, y: -9999 };
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" && e.buttons === 0) return;
      halo.x = e.clientX; halo.y = e.clientY;
      if (mouse.x < -999) { mouse.x = halo.x; mouse.y = halo.y; }
    }, { passive: true });
    window.addEventListener("pointerdown", function (e) {
      halo.x = mouse.x = e.clientX; halo.y = mouse.y = e.clientY;
    }, { passive: true });
    window.addEventListener("pointerup", function (e) {
      if (e.pointerType !== "mouse") setTimeout(function () { halo.x = halo.y = mouse.x = mouse.y = -9999; }, 450);
    }, { passive: true });
    doc.addEventListener("pointerleave", function () { halo.x = halo.y = mouse.x = mouse.y = -9999; });
    // ease the halo toward the pointer so it trails instead of jumping
    toneLoop.draw = function (t) {
      if (halo.x > -999) { mouse.x += (halo.x - mouse.x) * 0.22; mouse.y += (halo.y - mouse.y) * 0.22; }
      drawTone(t);
    };
  }

  // Speed lines behind the name. They burst in with the name, then hold
  // still and only lean toward the mouse.
  var linesCanvas = doc.querySelector(".lines");
  var panelA = doc.querySelector(".pnl--a");
  var L = { list: [], focus: null, target: null, burstAt: -1, speed: 0 };
  function linesHome() {
    var phone = window.innerWidth < 600;
    return phone ? { x: 0.8, y: 0.3 } : { x: 0.68, y: 0.36 };
  }
  function seedLines() {
    L.list = [];
    for (var i = 0; i < 120; i++) {
      L.list.push({ a: Math.random() * Math.PI * 2, w: 0.5 + Math.random() * 2.4, r: 0.3 + Math.random() * 0.24 });
    }
  }
  function drawLines(t, still) {
    var f = fit(linesCanvas), ctx = f.ctx, W = f.w, H = f.h;
    var home = linesHome();
    if (!L.focus || still) { L.focus = { x: home.x, y: home.y }; L.target = { x: home.x, y: home.y }; }
    L.focus.x += (L.target.x - L.focus.x) * 0.12;
    L.focus.y += (L.target.y - L.focus.y) * 0.12;
    var fx = L.focus.x * W, fy = L.focus.y * H;
    var R = Math.sqrt(Math.pow(Math.max(fx, W - fx), 2) + Math.pow(Math.max(fy, H - fy), 2)) + 8;
    var span = Math.min(W, H * 1.4);
    // p goes from 0 to 1 during the burst; settled lines sit at p = 1.
    var p = 1, alpha = 0.12, shake = false;
    if (!still && L.burstAt >= 0) {
      var e = t - L.burstAt;
      if (e < 0) p = 0;
      else if (e < 0.5) p = 1 - Math.pow(1 - e / 0.5, 3);
      if (e >= 0 && e < 1.2) alpha = 0.12 + 0.3 * Math.max(0, 1 - Math.max(0, e - 0.3) / 0.9);
      if (e < 0) alpha = 0;
      shake = e >= 0 && e < 0.6;
    }
    // fast scrolling darkens the lines and pulls them in toward the focus
    if (!still) alpha += L.speed * 0.22;
    var pull = still ? 1 : 1 - L.speed * 0.35;
    ctx.clearRect(0, 0, W, H);
    if (alpha <= 0) return;
    ctx.fillStyle = "rgba(17, 17, 20, " + alpha.toFixed(3) + ")";
    ctx.beginPath();
    for (var i = 0; i < L.list.length; i++) {
      var l = L.list[i];
      if (shake) l.a += (Math.random() - 0.5) * 0.006;
      var r0 = l.r * span * pull * (1 + (1 - p) * 2.4);
      if (r0 >= R) continue;
      var half = (l.w * 1.7) / R;
      ctx.moveTo(fx + Math.cos(l.a) * r0, fy + Math.sin(l.a) * r0);
      ctx.lineTo(fx + Math.cos(l.a - half) * R, fy + Math.sin(l.a - half) * R);
      ctx.lineTo(fx + Math.cos(l.a + half) * R, fy + Math.sin(l.a + half) * R);
      ctx.closePath();
    }
    ctx.fill();
  }
  var linesLoop = null;
  if (linesCanvas && linesCanvas.getContext) {
    seedLines();
    linesLoop = new Loop(30, drawLines, linesCanvas);
    if (watch) watch.observe(linesCanvas);
    panelA.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !L.target) return;
      var r = panelA.getBoundingClientRect(), home = linesHome();
      var rx = (e.clientX - r.left) / r.width, ry = (e.clientY - r.top) / r.height;
      L.target = { x: home.x + (rx - home.x) * 0.35, y: home.y + (ry - home.y) * 0.35 };
    });
    panelA.addEventListener("pointerleave", function () { L.target = linesHome(); });
    hooks.burst = function (at) { L.burstAt = at; };
    hooks.speed = function (v) { L.speed = Math.min(1, v); };
  }

  // The desk panel: a laptop at night typing code and running its tests,
  // a window with a toned night sky and a moon, and a mug that steams.
  var deskCanvas = doc.querySelector(".desk");
  var deskStart = -1;
  var INK = "#111114", PAPER = "#F5F5F0", TONE = "#CFCFC8", BLUE = "#3255A4";
  // One fixed page of "code": indent and length of each line.
  var CODE = [[0, .55], [1, .7], [1, .42], [2, .62], [2, .35], [1, .5], [0, .3], [0, .6], [1, .48], [1, .66], [2, .4]];
  function dots(ctx, x0, y0, x1, y1, gap, r) {
    ctx.beginPath();
    for (var y = y0, row = 0; y < y1; y += gap, row++) {
      for (var x = x0 + ((row & 1) ? gap / 2 : 0); x < x1; x += gap) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
    }
    ctx.fill();
  }
  function drawDesk(t, still) {
    var f = fit(deskCanvas), ctx = f.ctx, W = f.w, H = f.h;
    if (deskStart < 0) deskStart = t;
    var tt = still ? 99 : t - deskStart;
    var narrow = W < 560;
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    // wall tone, lighter at the top
    ctx.fillStyle = TONE;
    var deskY = Math.round(H * 0.6);
    ctx.beginPath();
    for (var y = 5, row = 0; y < deskY - 2; y += 7, row++) {
      var r = 0.35 + 0.9 * (y / deskY);
      for (var x = (row & 1) ? 3.5 : 0; x < W; x += 7) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
    }
    ctx.fill();
    // window with a night sky and a moon
    var ww = Math.min(W * (narrow ? 0.26 : 0.3), 140), wh = Math.min(deskY * 0.48, ww * 1.1);
    var wx = W - ww - Math.max(14, W * 0.06), wy = Math.max(12, deskY * 0.08);
    ctx.fillStyle = PAPER; ctx.fillRect(wx, wy, ww, wh);
    ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
    ctx.fillStyle = INK; dots(ctx, wx, wy + 2, wx + ww + 4, wy + wh + 4, 4, 1.25);
    var mr = ww * 0.17, mx = wx + ww * 0.62, my = wy + wh * 0.34;
    // crescent: a paper disc with an offset disc of night sky over it
    ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(mx + mr * 0.5, my - mr * 0.22, mr * 0.92, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = PAPER; ctx.fillRect(mx - mr * 2, my - mr * 2, mr * 4, mr * 4);
    ctx.fillStyle = INK; dots(ctx, wx, wy + 2, wx + ww + 4, wy + wh + 4, 4, 1.25);
    ctx.restore();
    // a slow star blink
    var tw = still ? 1 : 0.5 + 0.5 * Math.sin(tt * 2.2);
    ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(wx + ww * 0.22, wy + wh * 0.7, 1.2 + 1.3 * tw, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(wx, wy, ww, wh);
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
    // desk
    ctx.fillStyle = INK; ctx.fillRect(0, deskY - 1, W, 2.5);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath();
    for (var hx = -H; hx < W; hx += 9) { ctx.moveTo(hx, H + 2); ctx.lineTo(hx + (H - deskY) * 0.9, deskY + 3); }
    ctx.globalAlpha = 0.28; ctx.stroke(); ctx.globalAlpha = 1;
    // laptop
    var s = Math.max(0.6, Math.min(1.2, Math.min(W / 300, deskY / 150)));
    var lw = 170 * s, lh = 108 * s, lx = Math.max(16, W * (narrow ? 0.08 : 0.1)), ly = deskY - 10 * s - lh;
    ctx.fillStyle = INK; ctx.fillRect(lx - 5 * s, ly - 5 * s, lw + 10 * s, lh + 10 * s);
    ctx.fillStyle = PAPER; ctx.fillRect(lx, ly, lw, lh);
    ctx.beginPath(); ctx.moveTo(lx - 24 * s, deskY - 1); ctx.lineTo(lx + lw + 24 * s, deskY - 1); ctx.lineTo(lx + lw + 6 * s, ly + lh + 5 * s); ctx.lineTo(lx - 6 * s, ly + lh + 5 * s); ctx.closePath();
    ctx.fillStyle = INK; ctx.fill();
    // screen: code types in line by line, then the test dots run, then a pass bar
    var cycle = 9, c = still ? cycle : tt % cycle;
    var lineH = 8.2 * s, pad = 10 * s, cx0 = lx + pad, cy0 = ly + pad + 2 * s;
    var maxLines = Math.min(CODE.length, Math.floor((lh - pad * 2 - 18 * s) / lineH));
    var typed = Math.min(maxLines, c / 0.42);
    ctx.fillStyle = INK;
    for (var i = 0; i < maxLines; i++) {
      if (i >= typed) break;
      var part = Math.min(1, typed - i), ind = CODE[i][0] * 10 * s, len = (lw - pad * 2 - ind) * CODE[i][1] * part;
      ctx.fillRect(cx0 + ind, cy0 + i * lineH, Math.max(2, len), 2.6 * s);
      if (i === Math.floor(typed) && !still && Math.floor(tt * 3) % 2 === 0) ctx.fillRect(cx0 + ind + len + 2 * s, cy0 + i * lineH - 2 * s, 2 * s, 6.5 * s);
    }
    var ty = ly + lh - pad - 4 * s, runStart = maxLines * 0.42 + 0.3, n = 14;
    var done = Math.max(0, Math.min(n, Math.floor((c - runStart) / 0.16)));
    ctx.fillStyle = BLUE;
    for (var k = 0; k < done; k++) { ctx.beginPath(); ctx.arc(cx0 + 2 * s + k * 7.5 * s, ty, 2.2 * s, 0, Math.PI * 2); ctx.fill(); }
    if (done >= n) {
      var bx = cx0 + 2 * s + n * 7.5 * s + 4 * s;
      ctx.fillRect(bx, ty - 4.5 * s, Math.min(32 * s, lx + lw - pad - bx), 9 * s);
      ctx.fillStyle = PAPER; ctx.font = "700 " + (7 * s).toFixed(1) + "px sans-serif"; ctx.textBaseline = "middle";
      ctx.fillText("PASS", bx + 3.5 * s, ty + 0.5 * s);
    }
    // mug and steam
    var mw = 26 * s, mh = 30 * s, mxl = Math.min(W - mw - 22 * s, lx + lw + 34 * s), myl = deskY - mh;
    if (mxl > lx + lw + 18 * s) {
      ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.rect(mxl, myl, mw, mh); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(mxl + mw, myl + mh * 0.45, mh * 0.22, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      ctx.fillStyle = BLUE; ctx.fillRect(mxl + 3, myl + mh * 0.55, mw - 6, 3);
      ctx.lineWidth = 1.8; ctx.beginPath();
      for (var w = 0; w < 2; w++) {
        var sx0 = mxl + mw * (0.32 + w * 0.36), rise = still ? 0 : (tt * 9 + w * 11) % 18;
        for (var j = 0; j <= 10; j++) {
          var yy = myl - 4 - j * 2.6 * s - rise * 0.3, xx = sx0 + Math.sin(j * 0.8 + (still ? 0 : tt * 2.4) + w) * 3 * s;
          if (j === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
      }
      ctx.globalAlpha = 0.7; ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  if (deskCanvas && deskCanvas.getContext) {
    var deskLoop = new Loop(24, drawDesk, deskCanvas);
    if (watch) watch.observe(deskCanvas);
  }

  // Redraw still frames when the layout changes.
  if ("ResizeObserver" in window) {
    var ro = new ResizeObserver(function () { if (!moving()) loops.forEach(function (l) { l.draw(0, true); }); });
    doc.querySelectorAll(".lines, .desk").forEach(function (c) { ro.observe(c); });
  }
  doc.addEventListener("visibilitychange", function () { state.hidden = doc.hidden; refresh(); });
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function (e) { state.reduced = e.matches; refresh(); });

  // Start the opening once the fonts are in, or after one second at most.
  function play() {
    if (root.classList.contains("play")) return;
    root.classList.add("play");
    var k = root.classList.contains("intro-quick") ? 0.4 : 1;
    if (root.classList.contains("intro") && hooks.burst) hooks.burst(performance.now() / 1000 + 0.36 * k);
    setTimeout(function () { save("sessionStorage", "bk3-seen", "1"); }, 1500);
  }
  if (root.classList.contains("intro")) {
    var fontsReady = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
    Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1000); })]).then(play);
  } else {
    root.classList.add("play");
  }

  // Panels and headings ink in one by one as they come into view.
  var sections = doc.querySelectorAll(".sec");
  var revealItems = [];
  sections.forEach(function (sec) {
    sec.querySelectorAll(".pnl").forEach(function (p, i) { p.style.setProperty("--i", i % 2); revealItems.push(p); });
    sec.querySelectorAll(".head").forEach(function (h) { revealItems.push(h); });
  });
  if (moving() && "IntersectionObserver" in window) {
    root.classList.add("reveal");
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        seen.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
    revealItems.forEach(function (el) { seen.observe(el); });
  }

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
    menuBtn.textContent = open ? "Close" : "Menu";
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

  // Motion that follows the reader: a cursor dot, panels that tilt toward
  // the pointer, buttons that lean in, a scroll bar, a scroll smear, a tool
  // ticker tied to scroll speed and an ink burst where a finger taps.
  // Everything eases with one rAF loop and stops with Pause or reduced motion.
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  var M = {
    on: false, raf: 0, px: 0, py: 0, tx: 0, ty: 0, cx: -100, cy: -100, ccx: -100, ccy: -100,
    lastY: window.scrollY, vel: 0, smear: 0, tick: 0, tilt: null
  };
  var bar = doc.createElement("div"); bar.className = "progress"; bar.setAttribute("aria-hidden", "true");
  doc.body.appendChild(bar);
  var cur = null;
  if (fine) { cur = doc.createElement("div"); cur.className = "cur"; cur.setAttribute("aria-hidden", "true"); doc.body.appendChild(cur); }
  var cover = doc.querySelector(".cover");
  var ticker = doc.querySelector(".ticker__track");
  var lerp = function (a, b, k) { return a + (b - a) * k; };

  function frame(now) {
    M.raf = requestAnimationFrame(frame);
    // scroll progress and velocity
    var y = window.scrollY, max = Math.max(1, doc.documentElement.scrollHeight - window.innerHeight);
    var bS = (y / max).toFixed(4);
    if (bS !== M.bS) { M.bS = bS; bar.style.transform = "scaleX(" + bS + ")"; }
    var v = y - M.lastY; M.lastY = y;
    M.vel = lerp(M.vel, v, 0.18);
    var sm = Math.max(-1, Math.min(1, M.vel / 40));
    M.smear = lerp(M.smear, sm, 0.12);
    if (Math.abs(M.smear) < 0.002) M.smear = 0;
    // write only when the value changes: a root custom property restyles the page
    var smS = M.smear.toFixed(3);
    if (smS !== M.smS) { M.smS = smS; root.style.setProperty("--smear", smS); if (hooks.speed) hooks.speed(Math.abs(M.smear)); }
    // cover parallax toward the pointer
    if (!fine && cover) { M.tx = 0; M.ty = Math.min(1.4, y / Math.max(1, cover.offsetHeight) * 1.6); }
    M.px = lerp(M.px, M.tx, 0.08); M.py = lerp(M.py, M.ty, 0.08);
    var pS = M.px.toFixed(3) + "," + M.py.toFixed(3);
    if (cover && pS !== M.pS) { M.pS = pS; cover.style.setProperty("--px", M.px.toFixed(3)); cover.style.setProperty("--py", M.py.toFixed(3)); }
    // cursor dot
    if (cur) {
      M.ccx = lerp(M.ccx, M.cx, 0.22); M.ccy = lerp(M.ccy, M.cy, 0.22);
      if (Math.abs(M.ccx - M.cx) > 0.1 || Math.abs(M.ccy - M.cy) > 0.1) cur.style.transform = "translate3d(" + M.ccx.toFixed(1) + "px," + M.ccy.toFixed(1) + "px,0)";
    }
    // ticker: steady drift plus scroll speed
    if (ticker) {
      M.tick -= 0.6 + Math.abs(M.vel) * 0.35;
      var half = ticker.scrollWidth / 2;
      if (half > 0 && -M.tick > half) M.tick += half;
      ticker.style.transform = "translate3d(" + M.tick.toFixed(1) + "px,0,0)";
    }
    // tilted panel eases toward its target and back to rest
    var tl = M.tilt;
    if (tl) {
      tl.rx = lerp(tl.rx, tl.trx, 0.14); tl.ry = lerp(tl.ry, tl.try_, 0.14);
      tl.el.style.setProperty("--rx", tl.rx.toFixed(2) + "deg");
      tl.el.style.setProperty("--ry", tl.ry.toFixed(2) + "deg");
      if (!tl.active && Math.abs(tl.rx) < 0.02 && Math.abs(tl.ry) < 0.02) { tl.el.style.removeProperty("--rx"); tl.el.style.removeProperty("--ry"); M.tilt = null; }
    }
  }
  function motionOn() {
    if (M.on) return; M.on = true; root.classList.add("moving");
    M.lastY = window.scrollY; M.raf = requestAnimationFrame(frame);
  }
  function motionOff() {
    if (!M.on) return; M.on = false; root.classList.remove("moving");
    cancelAnimationFrame(M.raf); M.raf = 0;
    root.style.setProperty("--smear", "0"); M.smS = "0.000"; M.pS = "";
    if (cover) { cover.style.removeProperty("--px"); cover.style.removeProperty("--py"); }
    if (ticker) ticker.style.transform = "";
    doc.querySelectorAll(".tilt").forEach(function (el) { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); });
    doc.querySelectorAll(".mag").forEach(function (el) { el.style.removeProperty("--mx"); el.style.removeProperty("--my"); });
    M.tilt = null;
    // the progress bar still tracks scroll when motion is off
    paintBar();
  }
  function paintBar() {
    var max = Math.max(1, doc.documentElement.scrollHeight - window.innerHeight);
    bar.style.transform = "scaleX(" + (window.scrollY / max).toFixed(4) + ")";
  }
  window.addEventListener("scroll", function () { if (!M.on) paintBar(); }, { passive: true });
  hooks.motion = function (on) { if (on) motionOn(); else motionOff(); };

  window.addEventListener("pointermove", function (e) {
    if (!M.on) return;
    M.cx = e.clientX; M.cy = e.clientY;
    if (cur && e.pointerType === "mouse") cur.classList.add("is-on");
    if (cover) {
      var r = cover.getBoundingClientRect();
      if (e.clientY < r.bottom) {
        M.tx = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
        M.ty = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1));
      }
    }
  }, { passive: true });
  doc.addEventListener("pointerleave", function () { if (cur) cur.classList.remove("is-on"); M.tx = M.ty = 0; });

  // the cursor dot grows over anything you can press
  if (cur) {
    doc.addEventListener("pointerover", function (e) {
      var hit = e.target.closest && e.target.closest("a, button");
      cur.classList.toggle("is-link", !!hit);
      cur.classList.toggle("is-dark", !!(e.target.closest && e.target.closest(".pnl--ink, .pnl--blue, .btn--ink")));
    });
  }

  // panels tilt toward the pointer, a few degrees at most
  doc.querySelectorAll(".job, .win, .strip > li, .log, .kit, .end").forEach(function (el) {
    el.classList.add("tilt");
    el.addEventListener("pointermove", function (e) {
      if (!M.on || e.pointerType !== "mouse") return;
      var r = el.getBoundingClientRect();
      var nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      var amp = Math.max(2.2, Math.min(5, 1800 / Math.max(r.width, r.height)));
      if (!M.tilt || M.tilt.el !== el) {
        if (M.tilt) { M.tilt.el.style.removeProperty("--rx"); M.tilt.el.style.removeProperty("--ry"); }
        M.tilt = { el: el, rx: 0, ry: 0, trx: 0, try_: 0, active: true };
      }
      M.tilt.active = true; M.tilt.trx = -ny * amp; M.tilt.try_ = nx * amp;
    });
    el.addEventListener("pointerleave", function () {
      if (M.tilt && M.tilt.el === el) { M.tilt.active = false; M.tilt.trx = 0; M.tilt.try_ = 0; }
    });
  });

  // buttons and links lean toward the pointer
  doc.querySelectorAll(".btn, .lnk, .nav a, .more__list h4 a").forEach(function (el) {
    el.classList.add("mag");
    el.addEventListener("pointermove", function (e) {
      if (!M.on || e.pointerType !== "mouse") return;
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(1) + "px");
      el.style.setProperty("--my", (((e.clientY - r.top) / r.height - 0.5) * 6).toFixed(1) + "px");
    });
    el.addEventListener("pointerleave", function () { el.style.removeProperty("--mx"); el.style.removeProperty("--my"); });
  });

  // a small halftone burst where a finger or pen taps
  doc.addEventListener("pointerdown", function (e) {
    if (!M.on || e.pointerType === "mouse") return;
    var b = doc.createElement("span");
    b.className = "burst"; b.setAttribute("aria-hidden", "true");
    b.style.left = e.clientX + "px"; b.style.top = e.clientY + "px";
    doc.body.appendChild(b);
    b.addEventListener("animationend", function () { b.remove(); });
    setTimeout(function () { if (b.parentNode) b.remove(); }, 900);
  }, { passive: true });

  // One button stops every animation on the page, and the choice is kept.
  var motionBtn = doc.querySelector(".motion");
  if (motionBtn) {
    // With reduced motion everything is already still, so the button has nothing to do.
    motionBtn.hidden = state.reduced;
    if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function (e) { motionBtn.hidden = e.matches; });
    var motionText = motionBtn.querySelector(".motion__text");
    var label = function () { motionText.textContent = state.paused ? "Play motion" : "Pause motion"; motionBtn.classList.toggle("is-off", state.paused); };
    label();
    motionBtn.addEventListener("click", function () {
      state.paused = !state.paused;
      label();
      save("localStorage", "bk3-motion", state.paused ? "off" : "on");
      root.classList.toggle("still", state.paused);
      if (state.paused) { root.classList.remove("intro", "intro-quick", "reveal"); root.classList.add("play"); }
      refresh();
    });
  }

  refresh();
})();
