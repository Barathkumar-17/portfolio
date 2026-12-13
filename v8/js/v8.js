/* v8: simple waves, reveals, voyage log rail, toolkit lookup */
(function () {
  "use strict";
  var doc = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var still = doc.classList.contains("still") || reduce;
  var introOn = doc.classList.contains("intro");
  try { sessionStorage.setItem("bk8-intro", "1"); } catch (e) {}

  /* ---------------- the sea: a few layers of simple waves ---------------- */
  var cv = document.querySelector(".sea"), cx = cv && cv.getContext("2d");
  var W = 0, H = 0, dpr = 1, t = 0, last = 0, vel = 0, sy = scrollY, swells = [], born = performance.now(), running = false;
  var LAYERS = [
    { y: .73, a: .020, len: 1.15, sp: .22, ph: 0.0, fill: "#15304D", edge: "rgba(140,185,230,.06)" },
    { y: .79, a: .024, len: .95, sp: -.30, ph: 1.7, fill: "#122A44", edge: "rgba(140,185,230,.07)" },
    { y: .85, a: .028, len: .80, sp: .38, ph: 3.1, fill: "#0F243B", edge: "rgba(150,195,235,.08)" },
    { y: .91, a: .032, len: .66, sp: -.46, ph: 4.6, fill: "#0C1E32", edge: "rgba(160,200,240,.09)" }
  ];
  function size() {
    if (!cv) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!running) draw();
  }
  function waveY(L, i, x, rise) {
    var k = Math.PI * 2 / (Math.max(W, 360) * L.len);
    var amp = H * L.a * (W < 700 ? 1.15 : 1);
    var y = H * L.y + rise
      + amp * (Math.sin(x * k + t * L.sp + L.ph) * .62 + Math.sin(x * k * 2.1 - t * L.sp * 1.6 + L.ph * 2) * .26 + Math.sin(x * k * 0.47 + t * L.sp * .5) * .12);
    for (var s = 0; s < swells.length; s++) {
      var sw = swells[s], age = (t - sw.t0);
      if (age < 0 || age > 6) continue;
      var reach = age * W * .22, w = W * .12, fade = Math.exp(-age * .7) * (0.45 + i * .2);
      var d1 = (x - sw.x - reach) / w, d2 = (x - sw.x + reach) / w;
      y -= H * .045 * fade * (Math.exp(-d1 * d1) + Math.exp(-d2 * d2));
    }
    return y;
  }
  function draw() {
    if (!cx) return;
    var g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0B1826"); g.addColorStop(.6, "#0D1C2D"); g.addColorStop(1, "#102336");
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    var p = Math.min(1, (performance.now() - born) / 1800), ease = 1 - Math.pow(1 - p, 3);
    var rise = introOn && !still ? (1 - ease) * H * .35 : 0;
    var lift = -Math.min(1, scrollY / Math.max(1, doc.scrollHeight - H)) * H * .03;
    var step = Math.max(6, W / 120);
    for (var i = 0; i < LAYERS.length; i++) {
      var L = LAYERS[i];
      cx.beginPath();
      cx.moveTo(0, H + 2);
      for (var x = 0; x <= W + step; x += step) cx.lineTo(x, waveY(L, i, x, rise + lift * (i + 1) * .5));
      cx.lineTo(W + step, H + 2); cx.closePath();
      cx.fillStyle = L.fill; cx.fill();
      cx.beginPath();
      for (var x2 = 0; x2 <= W + step; x2 += step) { var yy = waveY(L, i, x2, rise + lift * (i + 1) * .5); if (x2 === 0) cx.moveTo(x2, yy); else cx.lineTo(x2, yy); }
      cx.strokeStyle = L.edge; cx.lineWidth = 1.5; cx.stroke();
    }
  }
  function frame(now) {
    var dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now;
    vel *= Math.pow(.05, dt);
    t += dt * (1 + Math.min(2.5, Math.abs(vel) * .03));
    swells = swells.filter(function (s) { return t - s.t0 < 6; });
    draw();
    if (running) requestAnimationFrame(frame);
  }
  function start() { if (running || still || !cx) return; running = true; last = 0; requestAnimationFrame(frame); }
  function stop() { running = false; draw(); }
  if (cx) {
    size();
    addEventListener("resize", size);
    addEventListener("scroll", function () { var y = scrollY; vel = vel * .6 + (y - sy) * .4; sy = y; if (!running) draw(); }, { passive: true });
    addEventListener("click", function (e) {
      if (still) return;
      if (e.target.closest && e.target.closest("a, button")) return;
      swells.push({ x: e.clientX, t0: t });
      if (swells.length > 4) swells.shift();
    });
    document.addEventListener("visibilitychange", function () { if (document.hidden) running = false; else start(); });
    if (still) draw(); else start();
  }

  /* ---------------- pause motion ---------------- */
  var pause = document.querySelector(".pause");
  function setPause(off) {
    still = off || reduce;
    doc.classList.toggle("still", off);
    if (pause) { pause.setAttribute("aria-pressed", off ? "true" : "false"); pause.querySelector(".pause__text").textContent = off ? "Play motion" : "Pause motion"; pause.setAttribute("aria-label", off ? "Play motion" : "Pause motion"); }
    try { localStorage.setItem("bk8-motion", off ? "off" : "on"); } catch (e) {}
    if (still) stop(); else start();
  }
  if (pause && reduce) { pause.hidden = true; }
  else if (pause) {
    setPause(doc.classList.contains("still"));
    pause.addEventListener("click", function () { setPause(pause.getAttribute("aria-pressed") !== "true"); });
  }

  /* ---------------- menu ---------------- */
  var menu = document.querySelector(".menu"), nav = document.getElementById("nav");
  if (menu && nav) {
    menu.addEventListener("click", function () { var open = menu.getAttribute("aria-expanded") !== "true"; menu.setAttribute("aria-expanded", open); nav.classList.toggle("is-open", open); menu.querySelector(".menu__text").textContent = open ? "Close" : "Menu"; });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") { menu.click(); menu.focus(); } });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) { menu.setAttribute("aria-expanded", "false"); nav.classList.remove("is-open"); menu.querySelector(".menu__text").textContent = "Menu"; } });
  }

  /* ---------------- count up ---------------- */
  function countUp(el) {
    var n = +el.getAttribute("data-n"); if (!n || still) return;
    var t0 = performance.now(), dur = 1400;
    (function tick(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(n * e).toLocaleString("en-US");
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------------- reveals ---------------- */
  var rv = document.querySelectorAll(".rv");
  document.querySelectorAll(".hero .rv").forEach(function (el, i) { el.style.transitionDelay = (introOn ? 300 : 0) + i * 110 + "ms"; });
  function show(el) { el.classList.add("in"); el.querySelectorAll("[data-n]").forEach(countUp); if (el.hasAttribute("data-n")) countUp(el); }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: .08 });
    rv.forEach(function (el) { io.observe(el); });
  } else rv.forEach(show);
  setTimeout(function () { rv.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) show(el); }); }, 60);

  /* ---------------- progress bar and voyage log rail ---------------- */
  var prog = document.querySelector(".bar__progress i");
  var railLinks = [].slice.call(document.querySelectorAll(".rail a")), mark = document.querySelector(".rail__mark");
  var navLinks = [].slice.call(document.querySelectorAll(".nav a"));
  var secs = railLinks.map(function (a) { return document.getElementById(a.getAttribute("data-for")); });
  var cur = -1;
  function onScroll() {
    var m = doc.scrollHeight - innerHeight;
    if (prog) prog.style.transform = "scaleX(" + (m > 0 ? scrollY / m : 0) + ")";
    var mid = innerHeight * .4, idx = 0;
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= mid) idx = i; });
    if (idx !== cur) {
      cur = idx;
      railLinks.forEach(function (a, i) { a.classList.toggle("is-on", i === idx); if (i === idx) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      var id = secs[idx] && secs[idx].id;
      navLinks.forEach(function (a) { if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      if (mark && railLinks[idx]) { var li = railLinks[idx].parentNode; mark.style.transform = "translateY(" + (li.offsetTop + (li.offsetHeight - 32) / 2) + "px)"; }
    }
  }
  addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", function () { cur = -1; onScroll(); }); onScroll();

  /* ---------------- also built accordion ---------------- */
  document.querySelectorAll(".acc__btn").forEach(function (b) {
    b.addEventListener("click", function () { b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") !== "true"); });
  });

  /* ---------------- toolkit: which projects use a tool ---------------- */
  var kit = document.querySelector(".kit"), used = document.querySelector(".kit__used");
  if (kit && used) {
    var projects = [];
    function txt(el) { return [].map.call(el.querySelectorAll("h2, h3, p, .acc__ev, .acc__proj"), function (e) { return e.textContent; }).join(" | "); }
    document.querySelectorAll(".win__text").forEach(function (w) { projects.push({ name: w.querySelector(".ch__h").textContent, text: txt(w) }); });
    document.querySelectorAll(".job").forEach(function (j) { projects.push({ name: j.querySelector(".job__name").textContent, text: txt(j) }); });
    document.querySelectorAll(".acc li").forEach(function (li) { projects.push({ name: li.querySelector(".acc__ev").textContent, text: txt(li) }); });
    var defaultMsg = used.textContent;
    var ALSO = { "Dart": ["Budget Tracker"], "Java": ["ResumeMatch"], "Java servlets and JSP": ["ResumeMatch"], "SQL": ["Recall", "PayGate", "Budget Tracker", "ResumeMatch"], "Git": ["all the code linked on this page"] };
    function esc(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
    function pick(btn) {
      var tool = btn.textContent.trim();
      var re = new RegExp("(^|[^A-Za-z0-9+])" + esc(tool) + "(?=$|[^A-Za-z0-9+])", tool.length > 2 ? "i" : "");
      var names = projects.filter(function (p) { return re.test(p.text); }).map(function (p) { return p.name; });
      (ALSO[tool] || []).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); });
      if (tool === "Git") names = ALSO.Git;
      kit.classList.add("is-pick");
      kit.querySelectorAll(".tools button").forEach(function (c) { c.classList.toggle("is-pick", c === btn); });
      used.innerHTML = "";
      var b = document.createElement("b"); b.textContent = tool; used.appendChild(b);
      used.appendChild(document.createTextNode(names.length ? ": " + names.join(", ") : ": used outside the projects on this page"));
    }
    kit.querySelectorAll(".tools button").forEach(function (btn) {
      btn.addEventListener("mouseenter", function () { pick(btn); });
      btn.addEventListener("focus", function () { pick(btn); });
      btn.addEventListener("click", function () { pick(btn); });
    });
    kit.addEventListener("mouseleave", function () { kit.classList.remove("is-pick"); kit.querySelectorAll(".tools button.is-pick").forEach(function (c) { c.classList.remove("is-pick"); }); used.textContent = defaultMsg; });
  }
})();
