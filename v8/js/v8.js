/* v8: a calm night sea. Five layers of waves, far ones small, light and slow, near ones large and dark.
   Each layer is two trochoid waves added together, so crests are a little sharper than troughs, like real water.
   All layers travel the same way at speeds that grow with wavelength. A tap sends a swell outward; scrolling
   speeds the sea up a little. Pause and reduced motion stop it. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var still = doc.classList.contains("still") || reduce;
  var introOn = doc.classList.contains("intro");
  try { sessionStorage.setItem("bk8-intro", "1"); } catch (e) {}

  var cv = document.querySelector(".sea"), cx = cv && cv.getContext("2d");
  var raf = 0, W = 0, H = 0, dpr = 1, t = 0, last = 0, vel = 0, pace = 1, sy = scrollY, swells = [], born = performance.now(), running = false;
  var layers = [];
  var TOP = ["#1B3A58", "#173350", "#152F4A", "#132B44", "#12283F"];
  var LIT = ["#24476A", "#1F4062", "#1C3B5C", "#1A3754", "#18334E"];
  var LOW = ["#14304B", "#112A43", "#0F253D", "#0D2035", "#0A192A"];

  function build() {
    layers = [];
    var horizon = H * (W < 700 ? .74 : .70);
    for (var k = 0; k < 5; k++) {
      var d = k / 4;
      var len = Math.max(180 + d * 300, W * (.20 + d * .62));
      layers.push({
        base: horizon + (H - horizon) * (.06 + d * .70),
        a: .03 * len,
        k: Math.PI * 2 / len,
        w: Math.PI * 2 / (6 + 4 * d),
        ph: k * 1.9,
        k2: Math.PI * 2 / (len * .47),
        w2: Math.PI * 2 / (6 + 4 * d) / .69,
        ph2: k * 3.3 + 1,
        q: .55,
        sheen: .045 + d * .035,
        top: TOP[k], low: LOW[k], lit: LIT[k], depth: d
      });
    }
  }
  function size() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
    if (!running) draw();
  }
  function swellAt(x, L) {
    var lift = 0;
    for (var s = 0; s < swells.length; s++) {
      var sw = swells[s], age = t - sw.t0;
      if (age < 0 || age > 7) continue;
      var reach = age * W * .16, wd = W * .10 + age * W * .015;
      var fade = Math.exp(-age * .55) * Math.min(1, age * 3) * (.6 + .4 * (1 - Math.abs(L.depth - .5) * 2));
      var d1 = (x - sw.x - reach) / wd, d2 = (x - sw.x + reach) / wd;
      lift += H * .03 * fade * (Math.exp(-d1 * d1) + Math.exp(-d2 * d2));
    }
    return lift;
  }
  function points(L, rise) {
    var pts = [], step = Math.max(7, W / 160), m = step * 3 + L.q * L.a * 1.4;
    for (var x0 = -m; x0 <= W + m; x0 += step) {
      var th1 = L.k * x0 - L.w * t + L.ph, th2 = L.k2 * x0 - L.w2 * t + L.ph2;
      var a2 = L.a * .38;
      var x = x0 - L.q * (L.a * Math.sin(th1) + a2 * Math.sin(th2));
      var y = L.base + rise - (L.a * Math.cos(th1) + a2 * Math.cos(th2)) - swellAt(x0, L);
      pts.push(x, y);
    }
    return pts;
  }
  function trace(pts) {
    cx.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length - 2; i += 2) {
      var mx = (pts[i] + pts[i + 2]) / 2, my = (pts[i + 1] + pts[i + 3]) / 2;
      cx.quadraticCurveTo(pts[i], pts[i + 1], mx, my);
    }
    cx.lineTo(pts[pts.length - 2], pts[pts.length - 1]);
  }
  function draw() {
    if (!cx) return;
    var sky = cx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#0A1622"); sky.addColorStop(.55, "#0C1A2A"); sky.addColorStop(.75, "#10223A"); sky.addColorStop(1, "#0B1A2B");
    cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
    var p = Math.min(1, (performance.now() - born) / 2200), e = 1 - Math.pow(1 - p, 4);
    var rise = introOn && !still ? (1 - e) * H * .3 : 0;
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i], r = rise * (1 + L.depth * .4), pts = points(L, r);
      var g = cx.createLinearGradient(0, L.base - L.a * 1.4 + r, 0, H);
      g.addColorStop(0, L.lit); g.addColorStop(.1, L.top); g.addColorStop(1, L.low);
      cx.beginPath(); trace(pts); cx.lineTo(W + 80, H + 2); cx.lineTo(-80, H + 2); cx.closePath();
      cx.fillStyle = g; cx.fill();
      cx.beginPath(); trace(pts);
      cx.strokeStyle = "rgba(175,208,240," + L.sheen + ")"; cx.lineWidth = 1.2; cx.stroke();
    }
  }
  function frame(now) {
    var dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    vel *= Math.pow(.04, dt);
    var target = 1 + Math.min(1.4, Math.abs(vel) * .012);
    pace += (target - pace) * Math.min(1, dt * 2.5);
    t += dt * pace;
    swells = swells.filter(function (s) { return t - s.t0 < 7; });
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }
  function start() { if (running || still || !cx) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); draw(); }
  if (cx) {
    size();
    addEventListener("resize", size);
    addEventListener("scroll", function () { var y = scrollY; if (!still) vel = vel * .7 + (y - sy) * .3; sy = y; }, { passive: true });
    addEventListener("click", function (e) {
      if (still) return;
      if (e.target.closest && e.target.closest("a, button")) return;
      swells.push({ x: e.clientX, t0: t });
      if (swells.length > 4) swells.shift();
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else start(); });
    if (still) draw(); else start();
  }

  /* pause the waves */
  var pause = document.querySelector(".pause");
  function setPause(off) {
    still = off || reduce;
    doc.classList.toggle("still", off);
    if (pause) pause.textContent = off ? "Play waves" : "Pause waves";
    try { localStorage.setItem("bk8-motion", off ? "off" : "on"); } catch (e) {}
    if (still) { vel = 0; pace = 1; stop(); } else start();
  }
  if (pause && reduce) { pause.hidden = true; }
  else if (pause) {
    setPause(doc.classList.contains("still"));
    pause.addEventListener("click", function () { setPause(!doc.classList.contains("still")); });
  }

  /* menu on small screens */
  var menu = document.querySelector(".menu"), nav = document.getElementById("nav");
  function setMenu(open) { menu.setAttribute("aria-expanded", open ? "true" : "false"); nav.classList.toggle("is-open", open); menu.textContent = open ? "Close" : "Menu"; }
  if (menu && nav) {
    menu.addEventListener("click", function () { setMenu(menu.getAttribute("aria-expanded") !== "true"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") { setMenu(false); menu.focus(); } });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    addEventListener("resize", function () { if (innerWidth >= 760) setMenu(false); });
  }

  /* which section you are in */
  var navLinks = [].slice.call(document.querySelectorAll(".nav a"));
  var secs = navLinks.map(function (a) { return document.querySelector(a.getAttribute("href")); });
  var cur = -2;
  function onScroll() {
    var idx = -1, mid = innerHeight * .4;
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= mid) idx = i; });
    if (innerHeight + scrollY >= doc.scrollHeight - 4) idx = secs.length - 1;
    if (idx === cur) return; cur = idx;
    navLinks.forEach(function (a, i) { if (i === idx) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
})();
