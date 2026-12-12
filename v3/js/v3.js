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
    var toneLoop = new Loop(20, function (t) { drawTone(t); }, null);
    var toneQueued = false;
    var redrawTone = function () {
      if (toneLoop.raf || toneQueued) return;
      toneQueued = true;
      requestAnimationFrame(function () { toneQueued = false; drawTone(0); });
    };
    window.addEventListener("scroll", redrawTone, { passive: true });
    window.addEventListener("resize", redrawTone);
    window.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      mouse.x = e.clientX; mouse.y = e.clientY;
    }, { passive: true });
    doc.addEventListener("pointerleave", function () { mouse.x = mouse.y = -9999; });
  }

  // Speed lines behind the name. They burst in with the name, then hold
  // still and only lean toward the mouse.
  var linesCanvas = doc.querySelector(".lines");
  var panelA = doc.querySelector(".pnl--a");
  var L = { list: [], focus: null, target: null, burstAt: -1 };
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
    L.focus.x += (L.target.x - L.focus.x) * 0.25;
    L.focus.y += (L.target.y - L.focus.y) * 0.25;
    var fx = L.focus.x * W, fy = L.focus.y * H;
    var R = Math.sqrt(Math.pow(Math.max(fx, W - fx), 2) + Math.pow(Math.max(fy, H - fy), 2)) + 8;
    var span = Math.min(W, H * 1.4);
    // p goes from 0 to 1 during the burst; settled lines sit at p = 1.
    var p = 1, alpha = 0.12, shake = false;
    if (!still && L.burstAt >= 0) {
      var e = t - L.burstAt;
      if (e < 0) p = 0;
      else if (e < 0.42) p = Math.ceil(e / 0.084) / 5;
      if (e >= 0 && e < 1.2) alpha = 0.12 + 0.3 * Math.max(0, 1 - Math.max(0, e - 0.3) / 0.9);
      if (e < 0) alpha = 0;
      shake = e >= 0 && e < 0.6;
    }
    ctx.clearRect(0, 0, W, H);
    if (alpha <= 0) return;
    ctx.fillStyle = "rgba(17, 17, 20, " + alpha.toFixed(3) + ")";
    ctx.beginPath();
    for (var i = 0; i < L.list.length; i++) {
      var l = L.list[i];
      if (shake) l.a += (Math.random() - 0.5) * 0.006;
      var r0 = l.r * span * (1 + (1 - p) * 2.4);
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
    linesLoop = new Loop(10, drawLines, linesCanvas);
    if (watch) watch.observe(linesCanvas);
    panelA.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !L.target) return;
      var r = panelA.getBoundingClientRect(), home = linesHome();
      var rx = (e.clientX - r.left) / r.width, ry = (e.clientY - r.top) / r.height;
      L.target = { x: home.x + (rx - home.x) * 0.35, y: home.y + (ry - home.y) * 0.35 };
    });
    panelA.addEventListener("pointerleave", function () { L.target = linesHome(); });
    hooks.burst = function (at) { L.burstAt = at; };
  }

  // The sea panel: a halftone sea in the one blue, a small boat that
  // sails across and two gulls.
  var seaCanvas = doc.querySelector(".sea");
  var seaStart = -1;
  function boat(ctx, x, y, s, tilt) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(s, s);
    ctx.lineJoin = "round";
    ctx.lineWidth = 2 / s;
    ctx.strokeStyle = "#111114";
    ctx.fillStyle = "#111114";
    ctx.beginPath(); ctx.moveTo(-27, 0); ctx.lineTo(27, 0); ctx.lineTo(19, 10); ctx.lineTo(-19, 10); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -44); ctx.stroke();
    ctx.fillStyle = "#F5F5F0";
    ctx.beginPath(); ctx.moveTo(3, -41); ctx.quadraticCurveTo(20, -22, 25, -5); ctx.lineTo(3, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -36); ctx.lineTo(-3, -5); ctx.lineTo(-19, -6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#3255A4";
    ctx.beginPath(); ctx.moveTo(0, -44); ctx.lineTo(10, -41); ctx.lineTo(0, -38); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function gull(ctx, x, y, flap) {
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 2 - flap);
    ctx.quadraticCurveTo(x - 3, y - 6 - flap, x, y);
    ctx.quadraticCurveTo(x + 3, y - 6 - flap, x + 8, y - 2 - flap);
    ctx.stroke();
  }
  function drawSea(t, still) {
    var f = fit(seaCanvas), ctx = f.ctx, W = f.w, H = f.h;
    if (seaStart < 0) seaStart = t;
    var tt = still ? 0 : t - seaStart;
    ctx.clearRect(0, 0, W, H);
    var horizon = Math.round(H * 0.5);
    // sky tone, denser toward the horizon
    ctx.fillStyle = "#CFCFC8";
    ctx.beginPath();
    for (var y = 6, row = 0; y < horizon - 4; y += 7, row++) {
      var n = y / horizon, r = 1.35 * n * n;
      if (r < 0.3) continue;
      for (var x = (row & 1) ? 3.5 : 0; x < W; x += 7) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2); }
    }
    ctx.fill();
    // sun
    var narrow = W < 560;
    var sunR = Math.min(W, H) * (narrow ? 0.085 : 0.1), sx = W * (narrow ? 0.86 : 0.8), sy = H * 0.24;
    ctx.fillStyle = "#F5F5F0"; ctx.strokeStyle = "#111114"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = "#CFCFC8"; ctx.beginPath();
    for (var hy = sy - sunR; hy < sy + sunR; hy += 5) {
      var hr = 0.4 + 1.4 * Math.max(0, (hy - (sy - sunR)) / (2 * sunR));
      for (var hx = sx - sunR + ((hy / 5) & 1 ? 2.5 : 0); hx < sx + sunR; hx += 5) { ctx.moveTo(hx + hr, hy); ctx.arc(hx, hy, hr, 0, Math.PI * 2); }
    }
    ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(sx, sy, sunR, 0, Math.PI * 2); ctx.stroke();
    // sea: rows get wider apart and dots get bigger toward the viewer
    ctx.fillStyle = "#3255A4";
    ctx.beginPath();
    var depthRows = H - horizon;
    for (var i = 0; ; i++) {
      var yy = horizon + 3 + Math.pow(i, 1.35) * 2.6;
      if (yy > H + 4) break;
      var depth = (yy - horizon) / depthRows, gap = 5 + depth * 7;
      for (var xx = (i & 1) ? gap / 2 : 0; xx < W + gap; xx += gap) {
        var wave = 0.5 + 0.5 * Math.sin(xx * (0.05 - depth * 0.025) - tt * 1.3 + i * 0.55);
        var rr = (0.45 + depth * 2.1) * (0.5 + 0.5 * wave);
        if (rr < 0.3) continue;
        ctx.moveTo(xx + rr, yy); ctx.arc(xx, yy, rr, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    ctx.fillStyle = "#111114";
    ctx.fillRect(0, horizon - 1, W, 2);
    // boat
    var s = Math.max(0.7, Math.min(1.35, Math.min(W, H * 1.6) / 300));
    var travel = W + 140 * s, bx = still ? W * 0.36 : ((W * 0.3 + tt * 11) % travel) - 70 * s;
    var by = horizon + depthRows * 0.32 + (still ? 0 : Math.sin(tt * 2.1) * 2.2);
    var tilt = still ? 0 : Math.sin(tt * 1.7) * 0.06;
    ctx.strokeStyle = "#111114"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 30 * s, by + 7 * s); ctx.lineTo(bx - 48 * s, by + 9 * s);
    ctx.moveTo(bx - 26 * s, by + 11 * s); ctx.lineTo(bx - 40 * s, by + 14 * s);
    ctx.stroke();
    boat(ctx, bx, by, s, tilt);
    // gulls
    ctx.lineWidth = 1.6; ctx.lineCap = "round";
    var g1 = still ? W * (narrow ? 0.74 : 0.5) : (W * 0.48 + tt * 16) % (W + 40) - 20;
    var g2 = still ? W * (narrow ? 0.84 : 0.6) : (W * 0.6 + tt * 13) % (W + 40) - 20;
    gull(ctx, g1, H * 0.34 + Math.sin(tt * 0.9) * 3, still ? 0 : Math.sin(tt * 7) * 2);
    gull(ctx, g2, H * 0.4 + Math.sin(tt * 0.7 + 1) * 3, still ? 1 : Math.sin(tt * 6 + 2) * 2);
  }
  if (seaCanvas && seaCanvas.getContext) {
    var seaLoop = new Loop(24, drawSea, seaCanvas);
    if (watch) watch.observe(seaCanvas);
  }

  // Redraw still frames when the layout changes.
  if ("ResizeObserver" in window) {
    var ro = new ResizeObserver(function () { if (!moving()) loops.forEach(function (l) { l.draw(0, true); }); });
    doc.querySelectorAll(".lines, .sea").forEach(function (c) { ro.observe(c); });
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

  // Sections ink in as they come into view.
  var sections = doc.querySelectorAll(".sec");
  sections.forEach(function (sec) {
    sec.querySelectorAll(".pnl").forEach(function (p, i) { p.style.setProperty("--i", i); });
  });
  if (moving() && "IntersectionObserver" in window) {
    root.classList.add("reveal");
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("is-in");
        seen.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.08 });
    sections.forEach(function (s) { seen.observe(s); });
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
