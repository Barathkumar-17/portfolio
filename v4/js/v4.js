// Portfolio v4. Plain JavaScript, no libraries.
// The tiles are printed like a two-ink risograph: a green plate and a pink plate of square dots whose size
// comes from slow noise. The pink plate is drawn with multiply, so where both inks land they turn dark teal.
// The pointer swells the tiles under it, a tap sends a square wave out, and scrolling slides the noise.
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var reduceMQ = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var fine = window.matchMedia && matchMedia("(hover: hover) and (pointer: fine)").matches;
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var state = { paused: load("bk4-motion") === "off", reduced: reduceMQ.matches, hidden: doc.hidden };
  function moving() { return !state.paused && !state.reduced && !state.hidden; }
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var INK = { green: "#00A95C", pink: "#FF48B0", paper: "#EEEFE9" };

  // ---------- noise ----------
  var perm = new Uint8Array(512);
  (function () {
    var p = [], s = 4242;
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

  function fit(canvas) {
    var r = canvas.getBoundingClientRect();
    var d = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    var ctx = canvas.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx: ctx, w: r.width, h: r.height };
  }

  // One tile field. Sizes snap to five steps so it reads as print, not as a gradient.
  // P: { cell, plates: [{ ink, seed, bias, blend, shift }], scale, speed, pointer {x,y,lift}, waves: [] }
  function printTiles(canvas, P, t, still) {
    var f = fit(canvas), ctx = f.ctx, W = f.w, H = f.h;
    ctx.clearRect(0, 0, W, H);
    var c = P.cell, cols = Math.ceil(W / c), rows = Math.ceil(H / c), inner = c - Math.max(3, c * 0.12);
    var tt = still ? 0 : t, now = performance.now() / 1000;
    var reveal = P.reveal == null ? 1 : P.reveal;
    var sig = P.reach || 3.2, s2 = 2 * sig * sig;
    var px = P.pointer.x / c - 0.5, py = P.pointer.y / c - 0.5, lift = P.pointer.lift;
    for (var k = 0; k < P.plates.length; k++) {
      var pl = P.plates[k];
      ctx.globalCompositeOperation = pl.blend || "source-over";
      ctx.fillStyle = pl.ink;
      ctx.beginPath();
      for (var j = 0; j < rows; j++) {
        for (var i = 0; i < cols; i++) {
          if (i > reveal * (cols + 2)) continue;
          var n = noise(i * P.scale + pl.seed + tt * P.speed, j * P.scale + pl.seed * 0.7 + P.drift * (k ? 1.4 : 1)) + pl.bias;
          var dx = i - px, dy = j - py;
          if (lift > 0.01) n += lift * pl.lift * Math.exp(-(dx * dx + dy * dy) / s2);
          for (var w = 0; w < P.waves.length; w++) {
            var W8 = P.waves[w], age = now - W8.at, d = Math.max(Math.abs(i - W8.i), Math.abs(j - W8.j));
            if (Math.abs(d - age * 14) < 1.2) n += pl.lift * 1.2 * Math.max(0, 1 - age / 1.6);
          }
          var s = Math.round(clamp(n * 2.2, 0, 1) * 4) / 4;
          if (s <= 0) continue;
          var side = inner * s, o = (c - side) / 2;
          ctx.rect(i * c + o + pl.shift, j * c + o + pl.shift, side, side);
        }
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  // A drawing loop capped at a frame rate; when motion stops it draws one still frame.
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

  // Wire a canvas: pointer swell, tap wave, and a loop that runs while it is on screen.
  function field(canvas, P, opts) {
    var ptr = { tx: -999, ty: -999, tl: 0 };
    P.pointer = { x: -999, y: -999, lift: 0 }; P.waves = []; P.drift = 0;
    var idleAt = 0, always = opts.always, t0 = performance.now() / 1000;
    function draw(t, still) {
      var p = P.pointer;
      p.x = p.x < -900 ? ptr.tx : lerp(p.x, ptr.tx, 0.22); p.y = p.y < -900 ? ptr.ty : lerp(p.y, ptr.ty, 0.22);
      p.lift = lerp(p.lift, ptr.tl, 0.14);
      var now = performance.now() / 1000;
      P.waves = P.waves.filter(function (w) { return now - w.at < 1.6; });
      P.drift = opts.scrollDrift ? window.scrollY * 0.0016 : 0;
      if (opts.intro) P.reveal = still ? 1 : Math.min(1, Math.floor((now - t0) / 0.06) / 16);
      printTiles(canvas, P, t, still);
      if (!still && !always && !hover && now > idleAt && !P.waves.length && Math.abs(p.lift - ptr.tl) < 0.01) loop.set(false);
    }
    var loop = new Loop(opts.fps || 30, draw), hover = false;
    loop.want = !!always;
    var host = opts.host || canvas;
    host.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = canvas.getBoundingClientRect();
      ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; ptr.tl = 1; hover = true; loop.set(true);
    });
    host.addEventListener("pointerleave", function () { ptr.tl = 0; hover = false; idleAt = performance.now() / 1000 + 0.8; });
    canvas.addEventListener("pointerdown", function (e) {
      var r = canvas.getBoundingClientRect();
      P.waves.push({ i: Math.floor((e.clientX - r.left) / P.cell), j: Math.floor((e.clientY - r.top) / P.cell), at: performance.now() / 1000 });
      if (P.waves.length > 3) P.waves.shift();
      if (e.pointerType !== "mouse") { ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; ptr.tl = 1; setTimeout(function () { ptr.tl = 0; }, 500); }
      idleAt = performance.now() / 1000 + 1.8; loop.set(true);
    });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
      var on = es[0].isIntersecting;
      if (always) loop.set(on);
      else if (!on) loop.set(false);
      else if (!fine) { idleAt = performance.now() / 1000 + 2.5; loop.set(true); }
    }).observe(canvas);
    draw(0, true);
    var rs = 0;
    window.addEventListener("resize", function () { clearTimeout(rs); rs = setTimeout(function () { if (!loop.raf) draw(0, true); }, 80); });
    return loop;
  }

  // hero field
  var hero = doc.querySelector(".hero"), heroCanvas = doc.querySelector(".field");
  if (heroCanvas) {
    var wide = function () { return heroCanvas.getBoundingClientRect().width; };
    field(heroCanvas, {
      cell: wide() < 520 ? 26 : 36, scale: 0.13, speed: 0.06, reach: 3.4,
      plates: [
        { ink: INK.green, seed: 3, bias: 0.12, lift: 0.55, shift: 0 },
        { ink: INK.pink, seed: 41, bias: -0.06, lift: 0.75, shift: 3, blend: "multiply" }
      ]
    }, { always: true, intro: true, scrollDrift: true, host: hero, fps: 30 });
  }
  // card strips and the contact block
  doc.querySelectorAll(".glyph").forEach(function (cv) {
    var seed = +cv.getAttribute("data-seed") || 1, end = cv.classList.contains("glyph--end");
    var pinkFirst = seed % 2 === 1;
    field(cv, end ? {
      cell: 40, scale: 0.11, speed: 0.05, reach: 3.6,
      plates: [
        { ink: INK.paper, seed: seed, bias: -0.02, lift: 0.5, shift: 0 },
        { ink: INK.pink, seed: seed + 17, bias: -0.1, lift: 0.8, shift: 4, blend: "multiply" }
      ]
    } : {
      cell: 22, scale: 0.16, speed: 0.08, reach: 2.6,
      plates: [
        { ink: INK.green, seed: seed, bias: pinkFirst ? -0.04 : 0.1, lift: 0.6, shift: 0 },
        { ink: INK.pink, seed: seed + 29, bias: pinkFirst ? 0.08 : -0.08, lift: 0.7, shift: 2, blend: "multiply" }
      ]
    }, { always: end, host: cv.closest(".card"), fps: end ? 24 : 30 });
  });

  // ---------- the name: letters widen under the pointer (variable font axes) ----------
  var letters = [];
  doc.querySelectorAll(".hero__name .word").forEach(function (wd) {
    var txt = wd.textContent; wd.textContent = "";
    for (var i = 0; i < txt.length; i++) {
      if (txt[i] === " ") { wd.appendChild(doc.createTextNode(" ")); continue; }
      var ch = doc.createElement("span");
      ch.className = "ch"; ch.textContent = txt[i];
      ch.setAttribute("aria-hidden", "true");
      wd.appendChild(ch);
      letters.push({ el: ch, cx: 0, cy: 0, w: 100, g: 820, k: letters.length });
    }
  });
  function measureLetters() {
    if (!hero) return;
    var hr = hero.getBoundingClientRect();
    letters.forEach(function (L) { var r = L.el.getBoundingClientRect(); L.cx = r.left + r.width / 2 - hr.left; L.cy = r.top + r.height / 2 - hr.top; });
  }
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(measureLetters);
  window.addEventListener("resize", measureLetters);
  setTimeout(measureLetters, 1200);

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
    new IntersectionObserver(function (es) { if (es[0].isIntersecting) navLinks.forEach(function (a) { a.removeAttribute("aria-current"); }); }, { rootMargin: "-45% 0px -50% 0px" }).observe(hero);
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
  doc.querySelectorAll(".wins, .grid").forEach(function (g) { Array.prototype.forEach.call(g.children, function (el, i) { el.style.setProperty("--i", i % 2); }); });
  function countUp(el) {
    var to = +el.getAttribute("data-to"), t0 = performance.now(), dur = 1200;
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
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    doc.querySelectorAll(".sec .rv, .sec__h").forEach(function (el) { seen.observe(el); });
  }

  // ---------- motion that follows the reader ----------
  var M = { on: false, raf: 0, hx: -9999, hy: -9999, near: 0, lastY: window.scrollY, vel: 0, tick: 0, tw: 120, born: 0, s: {} };
  var prog = doc.createElement("div"); prog.className = "progress"; prog.setAttribute("aria-hidden", "true"); doc.body.appendChild(prog);
  function paintBar() {
    var max = Math.max(1, root.scrollHeight - window.innerHeight), v = (window.scrollY / max).toFixed(4);
    if (M.s.bar !== v) { M.s.bar = v; prog.style.transform = "scaleX(" + v + ")"; }
  }
  function frame(now) {
    M.raf = requestAnimationFrame(frame);
    paintBar();
    var y = window.scrollY, v = y - M.lastY; M.lastY = y;
    M.vel = lerp(M.vel, v, 0.2);
    // name: opening widen, then pointer (desktop) or scroll speed (touch) widens letters
    var age = (now - M.born) / 1000;
    for (var i = 0; i < letters.length; i++) {
      var L = letters[i], open = clamp((age - 0.5 - i * 0.045) / 0.5, 0, 1);
      var tw = lerp(62, 100, 1 - Math.pow(1 - open, 3)), tg = 820;
      if (fine) {
        var dx = (M.hx - L.cx) / 140, dy = (M.hy - L.cy) / 220, f = Math.exp(-(dx * dx + dy * dy)) * M.near;
        tw += 34 * f; tg += 80 * f;
      } else {
        var sw = Math.min(1, Math.abs(M.vel) / 30) * (0.5 + 0.5 * Math.sin(age * 6 - i * 0.7));
        tw += 14 * sw;
      }
      L.w = lerp(L.w, tw, 0.2); L.g = lerp(L.g, tg, 0.2);
      var key = L.w.toFixed(1) + "," + L.g.toFixed(0);
      if (L.key !== key) { L.key = key; L.el.style.setProperty("--w", L.w.toFixed(1)); L.el.style.setProperty("--g", L.g.toFixed(0)); }
    }
    if (track) {
      M.tick -= 0.6 + Math.min(16, Math.abs(M.vel) * 0.35);
      var twT = Math.round(120 + Math.min(30, Math.abs(M.vel) * 1.2));
      M.tw = lerp(M.tw, twT, 0.12);
      var twR = Math.round(M.tw / 2) * 2;
      if (M.s.tw !== twR) { M.s.tw = twR; track.style.setProperty("--tw", twR); M.half = 0; }
      if (!M.half) M.half = track.scrollWidth / 2;
      if (M.half > 0 && -M.tick > M.half) M.tick += M.half;
      track.style.transform = "translate3d(" + M.tick.toFixed(1) + "px,0,0)";
    }
  }
  function motionOn() { if (M.on) return; M.on = true; root.classList.add("moving"); M.lastY = window.scrollY; M.born = M.born || performance.now(); M.raf = requestAnimationFrame(frame); }
  function motionOff() {
    if (!M.on) return; M.on = false; root.classList.remove("moving");
    cancelAnimationFrame(M.raf); M.raf = 0; M.s = {}; M.half = 0;
    if (track) { track.style.transform = ""; track.style.removeProperty("--tw"); }
    letters.forEach(function (L) { L.el.style.removeProperty("--w"); L.el.style.removeProperty("--g"); L.key = ""; L.w = 100; L.g = 820; });
    doc.querySelectorAll(".mag").forEach(function (el) { el.style.removeProperty("--mx"); el.style.removeProperty("--my"); });
    M.born = performance.now() - 99999; paintBar();
  }
  window.addEventListener("scroll", function () { if (!M.on) paintBar(); }, { passive: true });
  hooks.motion = function (on) { if (on) motionOn(); else motionOff(); };
  if (hero) {
    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return;
      var r = hero.getBoundingClientRect();
      M.hx = e.clientX - r.left; M.hy = e.clientY - r.top; M.near = 1;
    });
    hero.addEventListener("pointerleave", function () { M.near = 0; });
  }
  doc.querySelectorAll(".btn, .nav a").forEach(function (el) {
    el.classList.add("mag");
    el.addEventListener("pointermove", function (e) {
      if (!M.on || e.pointerType !== "mouse") return;
      var r = el.getBoundingClientRect();
      el.style.setProperty("--mx", (((e.clientX - r.left) / r.width - 0.5) * 8).toFixed(1) + "px");
      el.style.setProperty("--my", (((e.clientY - r.top) / r.height - 0.5) * 6).toFixed(1) + "px");
    });
    el.addEventListener("pointerleave", function () { el.style.removeProperty("--mx"); el.style.removeProperty("--my"); });
  });

  // ---------- pause button ----------
  var btn = doc.querySelector(".motion"), btnText = btn.querySelector(".motion__text");
  function label() {
    btn.classList.toggle("is-off", state.paused);
    btnText.textContent = state.paused ? "Play motion" : "Pause motion";
    btn.hidden = state.reduced;
  }
  btn.addEventListener("click", function () {
    state.paused = !state.paused; save("bk4-motion", state.paused ? "off" : "on");
    root.classList.toggle("still", state.paused); label(); refresh();
  });
  doc.addEventListener("visibilitychange", function () { state.hidden = doc.hidden; refresh(); });
  if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", function (e) { state.reduced = e.matches; label(); refresh(); });
  root.classList.toggle("still", state.paused);
  label();

  requestAnimationFrame(function () { setTimeout(function () { root.classList.add("play"); }, moving() ? 260 : 0); });
  if (!moving()) M.born = performance.now() - 99999;
  refresh();
})();
