/* Card panels: a different 3D model on each project card, tied to the project, turning slowly on its own.
   A ridge (CrownZero), a phone with a quiz (Recall), a coin (PayGate), a 4D tesseract (Tesseract),
   a sealed envelope with a padlock (PQWM), a browser window with a target (Sentri) and a resume page with its score (ResumeMatch).
   The models turn on their own and ignore the mouse; the mouse steers the ridge's flight and banks it.
   Under reduced motion each shows a still frame (the ridge still follows the mouse, without gliding). */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var WARM = "236,232,223", HOT = "255,106,61", PANEL = "#191A17";
  var MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, "Liberation Mono", monospace';
  var RAMP = ".,-~:;=!*#$@";
  function moving() { return root.classList.contains("moving"); }
  function ease(cur, target, dt, rate) { return cur + (target - cur) * (1 - Math.exp(-dt * rate)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function noise2(x, y) {                                   // smooth value noise
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    function h(a, b) { var n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); }
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  // ---------- ASCII shapes: points on the surface with their normals, built once ----------
  function sphere() {
    var pts = [], R = 1.08;
    for (var la = -1.5708; la <= 1.5708; la += 0.028) for (var lo = 0; lo < 6.283; lo += 0.028 / Math.max(0.2, Math.cos(la))) {
      var x = Math.cos(la) * Math.cos(lo), y = Math.sin(la), z = Math.cos(la) * Math.sin(lo);
      var grid = Math.abs(((la + 1.5708) / 0.7854) % 1 - 0.5) > 0.42 || Math.abs((lo / 0.7854) % 1 - 0.5) > 0.42 ? 1 : 0;
      pts.push(x * R, y * R, z * R, x, y, z, grid);
    }
    return { pts: pts, rad: R };
  }
  var SHAPES = { sphere: sphere() };
  var LIGHT = (function () { var x = -0.45, y = 0.7, z = -0.55, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; })();

  function drawShape(c, w, h, S) {
    var M = SHAPES[S.v], P = M.pts;
    var fs = clamp(Math.round(h / 23), 7, 10), cw = fs * 0.6, lh = fs * 1.12;
    var cols = Math.floor(w / cw), rows = Math.floor(h / lh), n = cols * rows;
    if (!S.zb || S.zb.length !== n) { S.zb = new Float32Array(n); S.lum = new Float32Array(n); S.tag = new Uint8Array(n); }
    var zb = S.zb, lum = S.lum, tag = S.tag; zb.fill(0);
    var D = 4.2, f = 0.47 * Math.min(w, h) * (D - M.rad) / M.rad;
    var cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cpi = Math.cos(S.pitch), spi = Math.sin(S.pitch);
    var ox = cols / 2, oy = rows / 2, fx = f / cw, fy = f / lh;
    for (var i = 0; i < P.length; i += 7) {
      var x = P[i], y = P[i + 1], z = P[i + 2];
      var x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      var y2 = y * cpi - z1 * spi, z2 = y * spi + z1 * cpi;
      var iz = 1 / (z2 + D);
      var px = (ox + x1 * fx * iz) | 0, py = (oy - y2 * fy * iz) | 0;
      if (px < 0 || px >= cols || py < 0 || py >= rows) continue;
      var k = py * cols + px;
      if (iz <= zb[k]) continue;
      var nx = P[i + 3], ny = P[i + 4], nz = P[i + 5];
      var nx1 = nx * cy + nz * sy, nz1 = -nx * sy + nz * cy;
      var ny2 = ny * cpi - nz1 * spi, nz2 = ny * spi + nz1 * cpi;
      zb[k] = iz; lum[k] = nx1 * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2]; tag[k] = P[i + 6];
    }
    c.font = fs + "px " + MONO; c.textBaseline = "top";
    var glow = S.hoverK || 0;
    for (var j = 0; j < rows; j++) for (var q = 0; q < cols; q++) {
      var kk = j * cols + q; if (!zb[kk]) continue;
      var L = lum[kk], li = clamp(Math.floor((L * 0.5 + 0.5) * 12), 0, 11);
      var a = 0.16 + li * 0.065 + glow * 0.08;
      var ch = RAMP[li];
      if (tag[kk]) c.fillStyle = "rgba(" + HOT + "," + clamp(0.5 + li * 0.04 + glow * 0.1, 0, 1) + ")";
      else c.fillStyle = "rgba(" + WARM + "," + clamp(a, 0, 1) + ")";
      c.fillText(ch, q * cw, j * lh);
    }
  }


  // ---------- wireframe objects, one per project: vertices and edges ----------
  function box(V, E, cx, cy, cz, sx, sy, sz, ry) {           // a thin box, turned by ry around the vertical axis
    var b = V.length, cr = Math.cos(ry), sr = Math.sin(ry);
    for (var i = 0; i < 8; i++) {
      var x = (i & 1 ? 1 : -1) * sx, y = (i & 2 ? 1 : -1) * sy, z = (i & 4 ? 1 : -1) * sz;
      V.push([cx + x * cr + z * sr, cy + y, cz - x * sr + z * cr]);
    }
    [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(function (e) { E.push([b + e[0], b + e[1]]); });
    return b;
  }
  function phone() {                                         // Recall: a phone showing a quiz question, the right answer lit
    var V = [], E = [], hw = 0.52, hh = 1.0, r = 0.14, t = 0.05, fz = t + 0.002, out = [];
    [[hw - r, hh - r, 0], [-hw + r, hh - r, 1], [-hw + r, -hh + r, 2], [hw - r, -hh + r, 3]].forEach(function (q) {   // rounded body
      for (var k = 0; k <= 4; k++) { var a = (q[2] + k / 4) * Math.PI / 2; out.push([q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r]); }
    });
    var n = out.length;
    [-t, t].forEach(function (z) { out.forEach(function (p) { V.push([p[0], p[1], z]); }); });
    for (var i = 0; i < n; i++) { E.push([i, (i + 1) % n], [n + i, n + (i + 1) % n]); if (i % 5 === 2) E.push([i, n + i]); }
    function seg(x0, y0, x1, y1, hot) { var k = V.length; V.push([x0, y0, fz], [x1, y1, fz]); E.push(hot ? [k, k + 1, 1] : [k, k + 1]); }
    function rect(x0, y0, x1, y1, hot) { seg(x0, y0, x1, y0, hot); seg(x1, y0, x1, y1, hot); seg(x1, y1, x0, y1, hot); seg(x0, y1, x0, y0, hot); }
    rect(-0.44, -0.82, 0.44, 0.84);                                             // screen
    seg(-0.1, 0.92, 0.1, 0.92); seg(-0.12, -0.91, 0.12, -0.91);                 // speaker and home bar
    seg(-0.34, 0.72, 0.02, 0.72, 1); seg(0.02, 0.72, 0.34, 0.72);              // progress through the quiz
    seg(-0.34, 0.54, 0.3, 0.54); seg(-0.34, 0.44, 0.08, 0.44);                 // the question
    [0.22, -0.04, -0.3, -0.56].forEach(function (y, k) {                       // four answer choices, the second one right
      var hot = k === 1; rect(-0.34, y - 0.09, 0.34, y + 0.09, hot);
      seg(-0.26, y, -0.26 + [0.36, 0.3, 0.4, 0.26][k], y, hot);
      if (hot) { seg(0.16, y, 0.2, y - 0.04, 1); seg(0.2, y - 0.04, 0.27, y + 0.04, 1); }
    });
    return { V: V, E: E, rad: 1.15, dots: 0 };
  }
  function coin() {                                          // PayGate: a coin with a ridged rim and an inner ring
    var V = [], E = [], N = 36, R = 1, r = 0.72, d = 0.13;
    for (var i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      V.push([c * R, sn * R, -d], [c * R, sn * R, d], [c * r, sn * r, -d], [c * r, sn * r, d]);
    }
    for (i = 0; i < N; i++) {
      var o = i * 4, n = ((i + 1) % N) * 4;
      E.push([o, n], [o + 1, n + 1], [o + 2, n + 2, 1], [o + 3, n + 3, 1]);
      if (i % 2 === 0) E.push([o, o + 1]);                    // ridges on the rim
    }
    return { V: V, E: E, rad: 1.05, dots: 0 };
  }
  function hypercube() {                                     // Tesseract: a 4D cube turning through the fourth dimension
    var V4 = [], E = [];
    for (var i = 0; i < 16; i++) V4.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
    for (i = 0; i < 16; i++) for (var b = 0; b < 4; b++) { var j = i ^ (1 << b); if (j > i) E.push([i, j, b === 3 ? 1 : 0]); }
    var V = V4.map(function () { return [0, 0, 0]; });
    return {
      V: V, E: E, rad: 0.62, dots: 16,
      update: function (S) {
        var a = S.w4 || 0, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(a * 0.6), sb = Math.sin(a * 0.6);
        for (var k = 0; k < 16; k++) {
          var x = V4[k][0], y = V4[k][1], z = V4[k][2], w = V4[k][3];
          var x1 = x * ca - w * sa, w1 = x * sa + w * ca;         // turn in the x-w plane
          var y1 = y * cb - w1 * sb, w2 = y * sb + w1 * cb;       // and a little in the y-w plane
          var q = 0.62 / (2.6 - w2);
          V[k][0] = x1 * q; V[k][1] = y1 * q; V[k][2] = z * q;
        }
        return V;
      }
    };
  }
  function lattice() {                                       // PQWM: a lattice, the maths behind its post-quantum keys
    var V = [], E = [], n = 3, s = 0.62, sh = 0.18;
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) for (var k = 0; k < n; k++)
      V.push([(i - 1) * s + (j - 1) * sh, (j - 1) * s, (k - 1) * s + (i - 1) * sh * 0.6]);   // slightly skewed, like a real lattice basis
    function id(i, j, k) { return i * 9 + j * 3 + k; }
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) for (k = 0; k < n; k++) {
      if (i < n - 1) E.push([id(i, j, k), id(i + 1, j, k)]);
      if (j < n - 1) E.push([id(i, j, k), id(i, j + 1, k)]);
      if (k < n - 1) E.push([id(i, j, k), id(i, j, k + 1)]);
    }
    return { V: V, E: E, rad: 1.15, dots: 27 };
  }
  function resume() {                                        // ResumeMatch: a resume page with its score ring, 78 of 100 in orange
    var V = [], E = [], hw = 0.7, hh = 0.95, t = 0.03, fold = 0.26, fz = t + 0.002;
    var out = [[-hw, -hh], [hw, -hh], [hw, hh - fold], [hw - fold, hh], [-hw, hh]];   // page outline with a folded corner
    [-t, t].forEach(function (z) { out.forEach(function (p) { V.push([p[0], p[1], z]); }); });
    for (var i = 0; i < 5; i++) { E.push([i, (i + 1) % 5], [5 + i, 5 + (i + 1) % 5]); E.push([i, 5 + i]); }
    var b = V.length; V.push([hw - fold, hh - fold, fz]); E.push([b, 7], [b, 8]);            // the fold's crease
    function seg(x0, y0, x1, y1, hot) { var k = V.length; V.push([x0, y0, fz], [x1, y1, fz]); E.push(hot ? [k, k + 1, 1] : [k, k + 1]); }
    seg(-0.55, 0.52, -0.22, 0.52); seg(-0.22, 0.52, -0.22, 0.8); seg(-0.22, 0.8, -0.55, 0.8); seg(-0.55, 0.8, -0.55, 0.52);   // photo
    seg(-0.1, 0.74, 0.3, 0.74); seg(-0.1, 0.6, 0.12, 0.6);                                   // name and title
    [0.62, 0.95, 0.8, 0.5].forEach(function (L, k) { seg(-0.55, 0.3 - k * 0.15, -0.55 + L * 1.1, 0.3 - k * 0.15); });   // body text
    [0.32, 0.4, 0.26].forEach(function (L, k) {                                             // skills, each ticked
      var y = -0.42 - k * 0.15; seg(-0.56, y, -0.5, y - 0.04, 1); seg(-0.5, y - 0.04, -0.42, y + 0.05, 1); seg(-0.34, y, -0.34 + L, y);
    });
    var cx = 0.36, cy = -0.55, R = 0.22, N = 40, rz = t + 0.06;                              // score ring, 78% lit
    for (i = 0; i < N; i++) {
      var a0 = Math.PI / 2 - i / N * Math.PI * 2, a1 = Math.PI / 2 - (i + 1) / N * Math.PI * 2, k = V.length;
      V.push([cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, rz], [cx + Math.cos(a1) * R, cy + Math.sin(a1) * R, rz]);
      E.push(i < N * 0.78 ? [k, k + 1, 1] : [k, k + 1]);
    }
    return { V: V, E: E, rad: 1.2, dots: 0 };
  }
  function ring(V, E, cx, cy, z, R, n, hot, a0, a1) {        // a circle or an arc, flat on the face
    a0 = a0 || 0; a1 = a1 === undefined ? Math.PI * 2 : a1;
    for (var i = 0; i < n; i++) {
      var p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n, k = V.length;
      V.push([cx + Math.cos(p) * R, cy + Math.sin(p) * R, z], [cx + Math.cos(q) * R, cy + Math.sin(q) * R, z]);
      E.push(hot ? [k, k + 1, 1] : [k, k + 1]);
    }
  }
  function slab(V, E, hw, hh, t) {                           // a thin flat panel: front and back outline joined at the corners
    box(V, E, 0, 0, 0, hw, t, hh, 0);
    var b = V.length - 8; V.forEach(function (v, i) { if (i >= b) { var y = v[1]; v[1] = v[2]; v[2] = y; } });   // stand it upright
  }
  function envelope() {                                      // PQWM: a sealed envelope with a padlock, one locked copy per recipient
    var V = [], E = [], hw = 0.82, hh = 0.52, t = 0.03, fz = t + 0.002;
    slab(V, E, hw, hh, t);
    function seg(x0, y0, x1, y1, z, hot) { var k = V.length; V.push([x0, y0, z], [x1, y1, z]); E.push(hot ? [k, k + 1, 1] : [k, k + 1]); }
    seg(-hw, hh, 0, -0.02, fz); seg(hw, hh, 0, -0.02, fz);                        // the flap
    seg(-hw, -hh, -0.28, 0.08, fz); seg(hw, -hh, 0.28, 0.08, fz);                 // the folds below it
    var lz = fz + 0.07, bx = 0.17, by0 = -0.3, by1 = -0.06;                       // padlock on the flap's point
    box(V, E, 0, (by0 + by1) / 2, lz, bx, (by1 - by0) / 2, 0.04, 0);
    ring(V, E, 0, by1, lz, 0.11, 14, 1, 0, Math.PI);                              // shackle
    ring(V, E, 0, -0.16, lz + 0.042, 0.03, 8, 1); seg(0, -0.19, 0, -0.25, lz + 0.042, 1);   // keyhole
    return { V: V, E: E, rad: 1.0, dots: 0 };
  }
  function browser() {                                       // Sentri: a browser window with a target locked on the page
    var V = [], E = [], hw = 0.92, hh = 0.62, t = 0.03, fz = t + 0.002;
    slab(V, E, hw, hh, t);
    function seg(x0, y0, x1, y1, z, hot) { var k = V.length; V.push([x0, y0, z], [x1, y1, z]); E.push(hot ? [k, k + 1, 1] : [k, k + 1]); }
    function rect(x0, y0, x1, y1, z, hot) { seg(x0, y0, x1, y0, z, hot); seg(x1, y0, x1, y1, z, hot); seg(x1, y1, x0, y1, z, hot); seg(x0, y1, x0, y0, z, hot); }
    seg(-hw, 0.44, hw, 0.44, fz);                                                 // title bar
    [-0.82, -0.73, -0.64].forEach(function (x) { ring(V, E, x, 0.53, fz, 0.028, 8); });   // window buttons
    rect(-0.5, 0.49, 0.78, 0.57, fz);                                             // address bar
    seg(-0.78, 0.3, -0.2, 0.3, fz); seg(-0.78, 0.2, -0.38, 0.2, fz);              // page heading
    rect(-0.78, -0.04, -0.08, 0.08, fz); rect(-0.78, -0.24, -0.08, -0.12, fz);    // a login form
    rect(-0.78, -0.46, -0.48, -0.34, fz);                                         // its button
    var cx = 0.42, cy = -0.08, z = fz + 0.12;                                     // the target, aimed at the page
    ring(V, E, cx, cy, z, 0.24, 28, 1); ring(V, E, cx, cy, z, 0.09, 14, 1);
    seg(cx - 0.34, cy, cx - 0.14, cy, z, 1); seg(cx + 0.14, cy, cx + 0.34, cy, z, 1);
    seg(cx, cy - 0.34, cx, cy - 0.14, z, 1); seg(cx, cy + 0.14, cx, cy + 0.34, z, 1);
    return { V: V, E: E, rad: 1.12, dots: 0 };
  }
  var WIRES = { phone: phone(), coin: coin(), hyper: hypercube(), lattice: lattice(), resume: resume(), envelope: envelope(), browser: browser() };
  function drawWire(c, w, h, S) {
    var M = WIRES[S.v], V = M.update ? M.update(S) : M.V, D = 4.2, f = 0.4 * Math.min(w, h) * D / M.rad;
    var cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch);
    var P = S.proj || (S.proj = []);
    for (var i = 0; i < V.length; i++) {
      var x = V[i][0], y = V[i][1], z = V[i][2];
      var x1 = x * cy + z * sy, z1 = -x * sy + z * cy, y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp, iz = 1 / (z2 + D);
      P[i] = [w / 2 + x1 * f * iz, h / 2 - y2 * f * iz, z2];
    }
    var glow = S.hoverK || 0, R = M.rad;
    c.lineWidth = 1.2; c.lineCap = "round";
    for (var e = 0; e < M.E.length; e++) {                   // near edges bright, far edges faint, so it always reads as one solid
      var E = M.E[e], A = P[E[0]], B = P[E[1]];
      var near = clamp(0.5 - (A[2] + B[2]) / (4 * R), 0, 1), al = 0.08 + near * near * (0.62 + glow * 0.2);
      c.strokeStyle = "rgba(" + (E[2] ? HOT : WARM) + "," + (E[2] ? al * 1.1 : al) + ")";
      c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke();
    }
    for (i = 0; i < M.dots; i++) {
      var q = P[i], k = clamp(0.5 - q[2] / (2 * R), 0.1, 1);
      c.fillStyle = "rgba(" + HOT + "," + (0.25 + k * 0.7) + ")"; c.beginPath(); c.arc(q[0], q[1], 1 + k * 1.8, 0, Math.PI * 2); c.fill();
    }
  }

  function stepShape(S, dt, auto) {                          // turns steadily on its own, with a gentle nod; still under reduced motion
    var spin = { sphere: 0.5, phone: 0.5, coin: 0.7, hyper: 0.3, lattice: 0.35, resume: 0.5, envelope: 0.5, browser: 0.45 }[S.v] || 0.5;
    if (auto) { S.yaw += spin * dt; S.w4 = (S.w4 || 0) + dt * 0.5; }
    S.pitch = S.base + Math.sin(S.now * 0.4) * 0.15;
  }

  // ---------- wireframe terrains ----------
  var HEIGHT = {
    ridge: function (x, z) {                                   // sharp mountain ridges
      var r = 1 - Math.abs(noise2(x * 0.22, z * 0.22) * 2 - 1), r2 = 1 - Math.abs(noise2(x * 0.5 + 9, z * 0.5) * 2 - 1);
      return r * r * 1.5 + r2 * r2 * 0.35;
    },
    hills: function (x, z) {                                   // soft rolling hills
      return noise2(x * 0.3 + 50, z * 0.3) * 1.05 + noise2(x * 0.75, z * 0.75) * 0.3;
    },
    waves: function (x, z, t) {                                // a moving sea surface
      return (Math.sin(x * 0.55 + t * 1.3) * 0.32 + Math.sin(z * 0.7 - t * 1.7 + x * 0.2) * 0.42 + Math.sin((x - z) * 0.33 + t * 0.9) * 0.28) + 0.9;
    }
  };
  function stepTerrain(S, dt, auto) {
    // left alone it flies straight ahead, so the view stays centred on the ridge;
    // the mouse over the card pans the view over the ground, and banks it, quickly; it never changes size
    var nx = S.hover ? S.nx : 0, ny = S.hover ? S.ny : 0;
    var r = auto ? 7 : 1e4;                                    // under reduced motion it follows at once, nothing glides
    S.look = 0;
    S.steer = ease(S.steer || 0, nx, dt, auto ? 7 : 1e4);    // the original effect: the mouse steers the flight left or right and banks it
    S.roll = ease(S.roll, -S.steer * 0.16, dt, r);
    if (auto) S.camX += (S.steer * 5 + Math.sin(S.time * 0.2) * 0.3) * dt;   // with no mouse it drifts gently from side to side
    S.lift = 0;                                              // up and down does nothing: the ridge never grows or shrinks with the mouse
    S.speed = ease(S.speed, S.hover ? 1.7 : 1.5, dt, auto ? 3 : 1e4);
    S.hoverK = ease(S.hoverK || 0, S.hover ? 1 : 0, dt, auto ? 6 : 1e4);
    if (auto) { S.camZ += S.speed * (S.v === "waves" ? 0.45 : 1) * dt; S.time += dt; }
  }
  function drawTerrain(c, w, h, S) {
    // fewer, wider-spaced rows, drawn far to near with each strip filled, so lines behind a peak are hidden: no tangle
    // one scale from the panel's height for both directions, so the ridge keeps its shape at every size; a wider panel only gets more columns
    var k = h / 330 * (w < 600 ? 1.5 : 1), cell = 20 * k,      // a phone gets a closer, zoomed-in ridge
    cols = Math.max(22, 2 * Math.ceil(w * 0.6 / (cell * 1.38))), rowsN = 15, hf = HEIGHT[S.v];
    var horizon = h * (0.3 - S.lift * 0.09), amp = (S.v === "ridge" ? 26 : 30) * k * (1 + S.lift * 0.25);
    var vx = w / 2, cxs = S.camX + (S.look || 0) * 3.5, fz = S.camZ % 1, fx = cxs - Math.floor(cxs), bz = Math.floor(S.camZ), bx = Math.floor(cxs);
    var pts = S.pts || (S.pts = []);
    // the nearest line stops just above the bottom border: find the depth whose ground sits there (after the 1.1 zoom below)
    var yEdge = h * 0.55 + (h * 0.45 - Math.max(10, h * 0.04)) / 1.1;
    var sEdge = Math.min(1 / 0.45, (yEdge - horizon) / ((h - horizon) * 0.5)), zEdge = (1 / sEdge - 0.45) / 0.3;
    function put(p, z, xw, hh) {
      var s = 1 / Math.max(0.45, z * 0.3 + 0.45);
      p.x = vx + xw * cell * s * 0.62; p.y = horizon + (h - horizon) * s * 0.5 - hh * s * amp;
      var a = Math.max(0, 1 - z / (rowsN - 1)); p.a = a * a;
    }
    for (var gz = 0; gz < rowsN; gz++) {
      var row = pts[gz] || (pts[gz] = []);
      for (var gx = 0; gx <= cols + 1; gx++) {
        var x = gx - fx - (cols + 1) / 2;
        var hh = hf((bx + gx) * 0.8, (bz + gz) * 0.8, S.time);
        if (S.v === "hills") hh *= 0.25 + Math.min(1, Math.abs(x) / 11) * 1.1;
        var p = row[gx] || (row[gx] = {});
        p.z = gz - fz; p.xw = x; p.hh = hh;
        put(p, p.z, x, hh);
      }
    }
    var cr = Math.cos(S.roll), sr = Math.sin(S.roll), gapPx = Math.max(10, h * 0.04);
    function fold(zE) {                                        // rows nearer than zE are folded onto one front line at depth zE
      var first = 0; while (first < rowsN - 1 && pts[first][0].z < zE) first++;
      if (!first) return;
      var A = pts[first - 1], B = pts[first], t = (zE - A[0].z) / (B[0].z - A[0].z);
      for (var gx2 = 0; gx2 <= cols + 1; gx2++) {
        var hhE = A[gx2].hh + (B[gx2].hh - A[gx2].hh) * t, xE = A[gx2].xw + (B[gx2].xw - A[gx2].xw) * t;
        for (var r0 = 0; r0 < first; r0++) put(pts[r0][gx2], zE, xE, hhE);
      }
    }
    function lowest() {                                        // the lowest on-screen point of the front line, after the bank and zoom
      var m = -1e9;
      for (var gx2 = 0; gx2 <= cols + 1; gx2++) {
        var q = pts[0][gx2], dx = q.x - vx, dy = q.y - h * 0.55;
        var X = vx + 1.1 * (dx * cr - dy * sr), Y = h * 0.55 + 1.1 * (dx * sr + dy * cr);
        if (Math.abs(X - w / 2) < Math.min(w / 2, h * 0.75) && Y > m) m = Y;   // the faded sides of a wide panel do not count
      }
      return m;
    }
    for (var tries = 0; tries < 12; tries++) {                 // move the front line back until even its lowest point clears the border
      fold(zEdge);
      if (lowest() <= h - gapPx) break;
      zEdge += 0.12;
      for (gz = 0; gz < rowsN; gz++) for (gx = 0; gx <= cols + 1; gx++) { var q0 = pts[gz][gx]; put(q0, q0.z, q0.xw, q0.hh); }
    }
    c.save();
    c.translate(vx, h * 0.55); c.rotate(S.roll); c.scale(1.1, 1.1); c.translate(-vx, -h * 0.55);
    var g = c.createLinearGradient(0, horizon - 34, 0, horizon + 44);     // soft glow on the horizon
    g.addColorStop(0, "rgba(" + HOT + ",0)"); g.addColorStop(0.5, "rgba(" + HOT + "," + (0.08 + S.hoverK * 0.05) + ")"); g.addColorStop(1, "rgba(" + HOT + ",0)");
    c.fillStyle = g; c.fillRect(-w * 0.2, horizon - 34, w * 1.4, 78);
    c.lineWidth = 1; c.lineJoin = "round";
    for (gz = rowsN - 2; gz >= 0; gz--) {
      var far = pts[gz + 1], near = pts[gz];
      c.beginPath();                                          // fill the strip so it hides what is behind it
      for (gx = 0; gx <= cols + 1; gx++) { if (gx) c.lineTo(far[gx].x, far[gx].y); else c.moveTo(far[gx].x, far[gx].y); }
      for (gx = cols + 1; gx >= 0; gx--) c.lineTo(near[gx].x, near[gx].y);
      c.closePath(); c.fillStyle = PANEL; c.fill();
      var aF = far[0].a, aN = near[0].a, col = gz < 2 ? HOT : WARM, k = 0.38 + S.hoverK * 0.12;
      c.strokeStyle = "rgba(" + WARM + "," + (0.04 + aF * k) + ")";
      c.beginPath();
      for (gx = 0; gx <= cols + 1; gx++) { if (gx) c.lineTo(far[gx].x, far[gx].y); else c.moveTo(far[gx].x, far[gx].y); }
      c.stroke();
      c.strokeStyle = "rgba(" + col + "," + (0.04 + (aF + aN) / 2 * k) + ")";
      c.beginPath();
      for (gx = 0; gx <= cols + 1; gx++) { c.moveTo(far[gx].x, far[gx].y); c.lineTo(near[gx].x, near[gx].y); }
      c.stroke();
      if (gz === 0) {
        c.strokeStyle = "rgba(" + HOT + "," + (0.04 + aN * k) + ")";
        c.beginPath();
        for (gx = 0; gx <= cols + 1; gx++) { if (gx) c.lineTo(near[gx].x, near[gx].y); else c.moveTo(near[gx].x, near[gx].y); }
        c.stroke();
      }
    }
    c.restore();
    var core = h * 0.75, edge = w / 2 - core, sh = 0;                 // a wide panel: fade its sides so the ridge stays the centre of it, as on a square panel
    if (edge > 20) {
      [[sh, sh + edge], [w + sh, w + sh - edge]].forEach(function (e) {
        var gr = c.createLinearGradient(e[0], 0, e[1], 0);
        gr.addColorStop(0, "rgba(25,26,23,.95)"); gr.addColorStop(1, "rgba(25,26,23,0)");
        c.fillStyle = gr; c.fillRect(Math.min(e[0], e[1]), 0, edge, h);
        c.fillStyle = "rgba(25,26,23,.95)"; if (e[0] < e[1]) c.fillRect(e[0] - w, 0, w, h); else c.fillRect(e[0], 0, w, h);
      });
    }
  }

  // which card gets which panel: every card is different
  var KIND = {
    crownzero: ["terrain", "ridge"],    // a mountain ridge to fly over (you liked it)
    recall: ["wire", "phone"],          // a phone showing a quiz
    paygate: ["wire", "coin"],          // a coin: it guards payments
    tesseract: ["wire", "hyper"],       // a real tesseract, the 4D cube it is named after
    pqwm: ["wire", "envelope"],         // a sealed envelope with a padlock: a locked copy per recipient
    sentri: ["wire", "browser"],        // a browser window with a target on it: it attacks web apps
    resumematch: ["wire", "resume"]     // a resume page with its score ring
  };

  var on = true;                                             // false = show the current contour map
  var panels = [];
  doc.querySelectorAll(".job .glyph").forEach(function (g) {
    var card = g.closest(".card"), kind = KIND[card.id]; if (!kind) return;
    var cv = doc.createElement("canvas"); cv.className = "fill fill--" + (kind[0] === "terrain" ? "terrain" : "shape"); cv.setAttribute("aria-hidden", "true");
    card.appendChild(cv);
    var base0 = { phone: 0.12, coin: 0.25, hyper: 0.35, lattice: 0.4, resume: 0.15, envelope: 0.18, browser: 0.15 }[kind[1]] || 0.45;
    var S = { base: base0, type: kind[0], v: kind[1], yaw: 0.6, pitch: base0, now: 0, hoverK: 0,
      look: 0, roll: 0, lift: 0, speed: 1.5, camX: 0, camZ: 0, time: 4.2, hover: false, nx: 0, ny: 0 };
    var p = { g: g, card: card, cv: cv, S: S, raf: 0, vis: false, last: 0, ctx: cv.getContext("2d"), w: 0, h: 0 };
    if (kind[0] === "terrain") {                               // only the ridge reacts to the mouse: anywhere on its card
      var aim = function (e) {
        var r = card.getBoundingClientRect(); if (!r.width || !r.height) return;
        S.nx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); S.ny = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
      };
      card.addEventListener("pointermove", function (e) {
        if (e.pointerType !== "mouse") return;                      // touch never steers it, so a finger only scrolls
        aim(e); S.hover = true; if (!moving()) frame(p, 1 / 30);
      });
      card.addEventListener("pointerleave", function () { S.hover = false; if (!moving()) frame(p, 1 / 30); });
      card.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") { S.hover = false; if (!moving()) frame(p, 1 / 30); } });
      card.addEventListener("pointercancel", function () { S.hover = false; });
    }
    panels.push(p);
  });

  function place(p) {
    var g = p.g, cv = p.cv;
    cv.style.left = g.offsetLeft + "px"; cv.style.top = g.offsetTop + "px";
    cv.style.width = g.clientWidth + "px"; cv.style.height = g.clientHeight + "px";
    var d = Math.min(window.devicePixelRatio || 1, 2), w = g.clientWidth, h = g.clientHeight;
    if (p.w !== w || p.h !== h) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); p.w = w; p.h = h; p.ctx.setTransform(d, 0, 0, d, 0, 0); }
  }
  function frame(p, dt) {
    if (!on) return;
    place(p);
    if (!p.w || !p.h) return;
    var S = p.S, auto = moving(); S.now += dt;
    if (S.type !== "terrain") stepShape(S, dt, auto); else stepTerrain(S, dt, auto);
    var c = p.ctx;
    c.fillStyle = PANEL; c.fillRect(0, 0, p.w, p.h);
    if (S.type === "shape") drawShape(c, p.w, p.h, S); else if (S.type === "wire") drawWire(c, p.w, p.h, S); else drawTerrain(c, p.w, p.h, S);
  }
  function loop(p) {
    function tick(now) {
      p.raf = requestAnimationFrame(tick);
      var dt = p.last ? Math.min(0.1, (now - p.last) / 1000) : 1 / 30; p.last = now;
      frame(p, dt);
    }
    p.raf = requestAnimationFrame(tick);
  }
  function stop(p) { if (p.raf) cancelAnimationFrame(p.raf); p.raf = 0; p.last = 0; }
  function refresh() {
    panels.forEach(function (p) {
      stop(p);
      p.cv.style.display = on ? "block" : "none";
      if (!on) return;
      if (p.vis && moving()) loop(p); else frame(p, 0);
    });
  }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { panels.forEach(function (p) { if (p.cv === e.target) p.vis = e.isIntersecting; }); });
      refresh();
    });
    panels.forEach(function (p) { io.observe(p.cv); });
  } else panels.forEach(function (p) { p.vis = true; });
  new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ["class"] });
  window.addEventListener("resize", function () { panels.forEach(function (p) { p.w = 0; }); refresh(); });

  if (root.hasAttribute("data-preview")) {                // the preview page only: a bar to compare with the old contour panels
    // ---------- the switcher bar: the new panels against what v7 has now ----------
    var bar = doc.createElement("div"); bar.className = "pick"; bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "Card panels to preview");
    bar.innerHTML = '<span class="pick__lbl">Card panels</span><div class="pick__row">' +
      '<button class="pick__btn" type="button" data-on="1" aria-pressed="true">One per card (new)</button>' +
      '<button class="pick__btn" type="button" data-on="0" aria-pressed="false">Contour map (now)</button>' +
      '</div><a class="pick__go" href="#work">Go to cards</a>';
    doc.body.appendChild(bar);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest(".pick__btn"); if (!b) return;
      on = b.getAttribute("data-on") === "1";
      bar.querySelectorAll(".pick__btn").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      refresh();
      var wk = doc.getElementById("work"), r = wk && wk.getBoundingClientRect();
      if (r && (r.bottom < 0 || r.top > innerHeight)) wk.scrollIntoView({ behavior: moving() ? "smooth" : "auto" });
    });
  }
  window.__panels = { panels: panels, frame: frame, SHAPES: SHAPES, HEIGHT: HEIGHT, WIRES: WIRES };
  refresh();
})();
