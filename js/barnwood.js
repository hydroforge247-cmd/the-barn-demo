/* The Barn - real sliding barn-door hardware, painted in code (one painter for loader, hero and gallery).
   Units are centimetres of a real door, so every size reads the same: boards 14 cm, braces 14 cm, straps 5 cm. */
(function (W) {
'use strict';
var P = new Uint8Array(512);
(function () { var p = [], s = 1337; for (var i = 0; i < 256; i++) p[i] = i;
  for (i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; var j = s % (i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
  for (i = 0; i < 512; i++) P[i] = p[i & 255]; })();
function vn(x, y) {
  var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; xi &= 255; yi &= 255;
  var a = P[P[xi] + yi], b = P[P[xi + 1] + yi], c = P[P[xi] + yi + 1], d = P[P[xi + 1] + yi + 1];
  var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), ab = a + (b - a) * u;
  return (ab + (c + (d - c) * u - ab) * v) / 255;
}
function fbm(x, y) { return vn(x, y) * .57 + vn(x * 2.03 + 17, y * 2.03 + 5) * .29 + vn(x * 4.1 + 3, y * 4.1 + 41) * .14; }
function hash(n) { n = Math.sin(n * 127.1 + 31.7) * 43758.5453; return n - Math.floor(n); }
function sst(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }

// palettes: [latewood dark, earlywood light, weathered grey]
var OAK = { d: [60, 40, 26], l: [172, 131, 90], g: [158, 148, 136], wx: .24 };
var POST = { d: [52, 34, 21], l: [140, 100, 64], g: [120, 108, 96], wx: .1 };
var DUSK = { d: [20, 13, 8], l: [66, 45, 29], g: [50, 44, 38], wx: .05 };

/* one wood sample. u = across the grain, v = along it (cm). seed = board. knots = [[u,v,r],..] */
function wood(u, v, seed, tone, knots, pal, out) {
  var w = fbm(u * .045 + seed * 7.3, v * .0042 + seed), w2 = vn(u * .02 + seed * 3.1, v * .018 + seed * 2.3), fq = .85 + hash(seed) * .75;
  var ring = (u + (w - .5) * 16 + (w2 - .5) * 9) * fq + fbm(u * .22, v * .016 + seed * 3) * 3.2, dk = 0;
  for (var k = 0; k < knots.length; k++) {
    var K = knots[k], dx = u - K[0], dy = (v - K[1]) * .32, d2 = dx * dx + dy * dy, rr = K[2] * K[2];
    var f = Math.exp(-d2 / (rr * 5));
    ring = ring * (1 - f) + Math.sqrt(d2) * 1.9 * f + 2.2 * rr / (d2 + rr);
    dk += Math.exp(-d2 / rr) * .55;
  }
  var r = ring - Math.floor(ring);
  var late = sst(.62, .9, r) * (1 - sst(.93, 1, r));
  var pore = fbm(u * 2.4 + seed * 9, v * .07);
  var t = tone * (1 - .3 * late) - (pore - .5) * .2 + (w - .5) * .16 - dk;
  t = t < 0 ? 0 : t > 1.15 ? 1.15 : t;
  var g = pal.wx * (1 - late) * sst(.35, .75, fbm(u * .08 + 9, v * .01 + seed * 5));
  for (var c = 0; c < 3; c++) { var x = pal.d[c] + (pal.l[c] - pal.d[c]) * t; out[c] = x + (pal.g[c] - x) * g; }
}

/* ---------- a door leaf: boards, frame, mid rail, two X braces, bolts, hanger straps, pull handle ---------- */
// geometry of the raised frame/braces in cm; returns piece id (0 none) and writes along-grain coords
function leafPieces(L) {
  var f = 13, bw = 13;
  var pieces = [
    { t: 'r', x0: 0, y0: 0, x1: L.w, y1: f, dir: 'h' },
    { t: 'r', x0: 0, y0: L.h - f, x1: L.w, y1: L.h, dir: 'h' },
    { t: 'r', x0: 0, y0: L.h / 2 - f / 2, x1: L.w, y1: L.h / 2 + f / 2, dir: 'h' },
    { t: 'r', x0: 0, y0: f, x1: f, y1: L.h - f, dir: 'v' },
    { t: 'r', x0: L.w - f, y0: f, x1: L.w, y1: L.h - f, dir: 'v' }
  ];
  // X braces in the top and bottom panels: one diagonal runs through, the other is cut at the crossing
  [[f, L.h / 2 - f / 2], [L.h / 2 + f / 2, L.h - f]].forEach(function (ys) {
    var x0 = f, x1 = L.w - f, y0 = ys[0], y1 = ys[1];
    pieces.push({ t: 'd', ax: x0, ay: y1, bx: x1, by: y0, bw: bw, box: [x0, y0, x1, y1] });
    pieces.push({ t: 'd', ax: x0, ay: y0, bx: x1, by: y1, bw: bw, box: [x0, y0, x1, y1], cut: true });
  });
  pieces.forEach(function (p) { if (p.t === 'd') { var dx = p.bx - p.ax, dy = p.by - p.ay, l = Math.sqrt(dx * dx + dy * dy); p.ux = dx / l; p.uy = dy / l; p.len = l; } });
  return { list: pieces, f: f, bw: bw };
}
// which raised piece covers (x,y)? fills q = [u, v, edgeLight] ; returns index+1 or 0
function hit(G, x, y, q) {
  var L = G.list;
  for (var i = 0; i < L.length; i++) {
    var p = L[i];
    if (p.t === 'r') {
      if (x >= p.x0 && x < p.x1 && y >= p.y0 && y < p.y1) {
        var dl = x - p.x0, dr = p.x1 - x, dt = y - p.y0, db = p.y1 - y;
        q[0] = p.dir === 'h' ? y - p.y0 : x - p.x0; q[1] = p.dir === 'h' ? x : y;
        q[2] = Math.min(dl, dt) < .9 ? 1 - Math.min(dl, dt) / .9 : Math.min(dr, db) < 1.1 ? -(1 - Math.min(dr, db) / 1.1) : 0;
        return i + 1;
      }
    } else {
      var b = p.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      var rx = x - p.ax, ry = y - p.ay, along = rx * p.ux + ry * p.uy, perp = -rx * p.uy + ry * p.ux;
      if (Math.abs(perp) > p.bw / 2) continue;
      if (p.cut) { var mid = p.len / 2; if (Math.abs(along - mid) < p.bw * .62) continue; }
      var e = p.bw / 2 - Math.abs(perp), nx = -p.uy * (perp > 0 ? 1 : -1), ny = p.ux * (perp > 0 ? 1 : -1);
      var facing = -(nx * -.6 + ny * -.8); // light comes from the top left
      q[0] = perp + p.bw / 2; q[1] = along + i * 40;
      q[2] = e < 1 ? (1 - e) * (facing > 0 ? -1 : 1) * .9 : 0;
      if (p.cut && Math.abs(Math.abs(along - p.len / 2) - p.bw * .62) < .5) q[2] = -.8;
      return i + 1;
    }
  }
  return 0;
}

/* paint a leaf. o = { wcm, hcm, px (px per cm), side 'l'|'r', hang (cm of strap above the door), strapsAt [fractions], seed } */
function paintLeaf(o) {
  var k = o.px, hang = o.hang || 0;
  var Wp = Math.max(2, Math.round(o.wcm * k)), Hp = Math.max(2, Math.round((o.hcm + hang) * k)), top = Math.round(hang * k);
  var cv = document.createElement('canvas'); cv.width = Wp; cv.height = Hp;
  var x = cv.getContext('2d'), im = x.createImageData(Wp, Hp - top), D = im.data;
  var L = { w: o.wcm, h: o.hcm }, G = leafPieces(L), q = [0, 0, 0], col = [0, 0, 0], seed = o.seed || 1;
  var nb = Math.max(3, Math.round(L.w / 15)), bwid = L.w / nb, boards = [];
  for (var b = 0; b < nb; b++) {
    var kn = [];
    if (hash(seed * 11 + b) > .45) kn.push([bwid * (.25 + .5 * hash(b * 3 + seed)), L.h * (.1 + .8 * hash(b * 7 + seed * 2)), 1.1 + hash(b + seed * 5) * 1.6]);
    boards.push({ tone: .74 + hash(b * 13 + seed) * .3, kn: kn });
  }
  var pieceTone = [], pieceKn = [];
  for (var i = 0; i < G.list.length; i++) { pieceTone.push(.8 + hash(i * 17 + seed * 3) * .22); pieceKn.push(hash(i * 5 + seed) > .7 ? [[6, 20 + hash(i) * 60, 1.2]] : []); }
  var inv = 1 / k, p = 0, sh = [[.7, 1.1], [1.4, 2.1], [2.2, 3.2]];
  for (var py = 0; py < Hp - top; py++) {
    var y = (py + .5) * inv, grime = sst(L.h * .82, L.h, y) * .14, bleach = (1 - sst(0, L.h * .35, y)) * .04;
    for (var px = 0; px < Wp; px++, p += 4) {
      var xx = (px + .5) * inv, id = hit(G, xx, y, q), lum;
      if (id) {
        wood(q[0], q[1], seed * 5 + id, pieceTone[id - 1], pieceKn[id - 1], OAK, col);
        lum = 1.05 + q[2] * .32;
      } else {
        var bi = Math.min(nb - 1, Math.floor(xx / bwid)), bu = xx - bi * bwid, B = boards[bi];
        wood(bu, y, seed + bi * 1.7, B.tone, B.kn, OAK, col);
        // V-groove between boards: dark gap, lit left lip, shaded right lip
        var eL = bu, eR = bwid - bu;
        lum = .93;
        if (eL < .22 || eR < .22) lum = .32; else if (eL < .8) lum *= .86 + .2 * (eL / .8); else if (eR < .9) lum *= .78 + .22 * (eR / .9);
        // soft shadow from the raised frame and braces (light top left)
        var s = 0; for (var j = 0; j < 3; j++) if (hit(G, xx - sh[j][0], y - sh[j][1], q)) s += j === 0 ? .42 : j === 1 ? .32 : .2;
        lum *= 1 - s * .62;
      }
      lum *= 1 - grime + bleach;
      D[p] = col[0] * lum; D[p + 1] = col[1] * lum; D[p + 2] = col[2] * lum; D[p + 3] = 255;
    }
  }
  x.putImageData(im, 0, top);
  x.save(); x.translate(0, top); x.scale(k, k);
  // light falls off from the top left, ambient occlusion along the bottom and the outer edges
  var lg = x.createLinearGradient(0, 0, L.w * .6, L.h);
  lg.addColorStop(0, 'rgba(255,236,200,.10)'); lg.addColorStop(.55, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(20,10,0,.22)');
  x.fillStyle = lg; x.fillRect(0, 0, L.w, L.h);
  x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, L.w, .35); x.fillRect(0, L.h - .5, L.w, .5);
  x.fillRect(0, 0, .3, L.h); x.fillRect(L.w - .3, 0, .3, L.h);
  // carriage bolts where the braces cross the boards and at the rail ends
  var f = G.f, bolts = [];
  [f / 2, L.h / 2, L.h - f / 2].forEach(function (yy) { for (var b2 = 0; b2 < nb; b2++) bolts.push([bwid * (b2 + .5), yy]); });
  [[L.w / 2, L.h / 4 + f / 4], [L.w / 2, L.h * .75 - f / 4]].forEach(function (c) { bolts.push([c[0] - 2.6, c[1]]); bolts.push([c[0] + 2.6, c[1]]); });
  bolts.forEach(function (b3) { bolt(x, b3[0], b3[1], .9); });
  // hanger straps: forged flat bar from the wheel axle down onto the door face
  (o.strapsAt || [.16, .84]).forEach(function (fx) { strap(x, L.w * fx, -hang, 26 + hang, 5.2); });
  // pull handle on the meeting stile
  var hx = o.side === 'l' ? L.w - f / 2 : f / 2;
  handle(x, hx, L.h * .5, 38);
  x.restore();
  cv.dataset.top = top;
  return cv;
}
function bolt(x, cx, cy, r) {
  var sg = x.createRadialGradient(cx + r * .35, cy + r * .5, r * .2, cx + r * .35, cy + r * .5, r * 1.9);
  sg.addColorStop(0, 'rgba(0,0,0,.45)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = sg; x.beginPath(); x.arc(cx + r * .35, cy + r * .5, r * 1.9, 0, 7); x.fill();
  var g = x.createRadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r);
  g.addColorStop(0, '#9a948c'); g.addColorStop(.35, '#4a4541'); g.addColorStop(1, '#151312');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = .18; x.stroke();
}
function strap(x, cx, y0, len, w) {
  x.save();
  x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 2.2 * (x.getTransform ? x.getTransform().a : 1); x.shadowOffsetX = .9 * (x.getTransform ? x.getTransform().a : 1); x.shadowOffsetY = 1.4 * (x.getTransform ? x.getTransform().a : 1);
  var g = x.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, '#2b2826'); g.addColorStop(.25, '#4b4643'); g.addColorStop(.5, '#2a2725'); g.addColorStop(1, '#141211');
  x.fillStyle = g; x.beginPath();
  x.moveTo(cx - w / 2, y0); x.lineTo(cx + w / 2, y0); x.lineTo(cx + w / 2, y0 + len - w / 2);
  x.arc(cx, y0 + len - w / 2, w / 2, 0, Math.PI); x.closePath(); x.fill();
  x.restore();
  // hammered texture
  for (var i = 0; i < 26; i++) { var yy = y0 + hash(i + cx) * (len - 2), xx = cx - w / 2 + hash(i * 3 + cx) * w;
    x.fillStyle = 'rgba(255,255,255,' + (.03 + hash(i * 7) * .05) + ')'; x.beginPath(); x.ellipse(xx, yy, .9, .5, 0, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(cx - w / 2 + .3, y0, .35, len - w / 2);
  var n = 3; for (var j = 0; j < n; j++) bolt(x, cx, Math.max(y0, 0) + 4 + j * ((len + Math.min(y0, 0) - 9) / (n - 1)) * 1, .95);
}
function handle(x, cx, cy, len) {
  x.save(); var s = x.getTransform ? x.getTransform().a : 1;
  [cy - len / 2, cy + len / 2].forEach(function (yy) { // mounting plates
    x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 1.6 * s; x.shadowOffsetX = .7 * s; x.shadowOffsetY = 1 * s;
    x.fillStyle = '#26221f'; x.beginPath(); x.ellipse(cx, yy, 2.2, 3, 0, 0, 7); x.fill();
  });
  x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 3 * s; x.shadowOffsetX = 2.2 * s; x.shadowOffsetY = 2.6 * s;
  var g = x.createLinearGradient(cx - 1.4, 0, cx + 1.4, 0);
  g.addColorStop(0, '#5b5652'); g.addColorStop(.4, '#2c2826'); g.addColorStop(1, '#0f0d0c');
  x.fillStyle = g; x.beginPath(); x.moveTo(cx - 1.3, cy - len / 2); x.quadraticCurveTo(cx - 1.3 - 3, cy, cx - 1.3, cy + len / 2); x.lineTo(cx + 1.3, cy + len / 2); x.quadraticCurveTo(cx + 1.3 - 3, cy, cx + 1.3, cy - len / 2); x.closePath(); x.fill();
  x.restore();
  bolt(x, cx, cy - len / 2, .8); bolt(x, cx, cy + len / 2, .8);
}

/* ---------- a roller: steel wheel with a groove, four lightening holes and a hex axle nut ---------- */
function paintWheel(rcm, k) {
  var R = rcm * k, S = Math.ceil(R * 2 + 4), cv = document.createElement('canvas'); cv.width = cv.height = S;
  var x = cv.getContext('2d'), c = S / 2;
  var g = x.createRadialGradient(c - R * .3, c - R * .35, R * .1, c, c, R);
  g.addColorStop(0, '#77716c'); g.addColorStop(.55, '#3c3835'); g.addColorStop(.86, '#24211f'); g.addColorStop(.9, '#0d0c0b'); g.addColorStop(.95, '#4d4844'); g.addColorStop(1, '#1a1817');
  x.fillStyle = g; x.beginPath(); x.arc(c, c, R, 0, 7); x.fill();
  for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + .4, hx = c + Math.cos(a) * R * .5, hy = c + Math.sin(a) * R * .5;
    var hg = x.createRadialGradient(hx, hy, 0, hx, hy, R * .17); hg.addColorStop(0, '#060505'); hg.addColorStop(.8, '#0d0b0a'); hg.addColorStop(1, '#3a3532');
    x.fillStyle = hg; x.beginPath(); x.arc(hx, hy, R * .17, 0, 7); x.fill(); }
  x.fillStyle = '#1d1a18'; x.beginPath(); for (var j = 0; j < 6; j++) { var b = j * Math.PI / 3; x[j ? 'lineTo' : 'moveTo'](c + Math.cos(b) * R * .2, c + Math.sin(b) * R * .2); } x.closePath(); x.fill();
  var ng = x.createRadialGradient(c - R * .06, c - R * .06, 0, c, c, R * .12); ng.addColorStop(0, '#a8a29b'); ng.addColorStop(1, '#3d3936');
  x.fillStyle = ng; x.beginPath(); x.arc(c, c, R * .11, 0, 7); x.fill();
  return cv;
}

/* ---------- a wood board (beam, jamb post, casing) painted into ctx at (X,Y,w,h) px ---------- */
function paintBoard(ctx, X, Y, w, h, k, horiz, pal, seed) {
  w = Math.round(w); h = Math.round(h); if (w < 1 || h < 1) return;
  var im = ctx.createImageData(w, h), D = im.data, col = [0, 0, 0], inv = 1 / k, p = 0, kn = hash(seed) > .4 ? [[(horiz ? h : w) * inv * .45, 40 + hash(seed * 3) * 80, 1.6]] : [];
  var tone = .8 + hash(seed * 7) * .2, thick = (horiz ? h : w) * inv;
  for (var py = 0; py < h; py++) for (var px = 0; px < w; px++, p += 4) {
    var u = (horiz ? py : px) * inv, v = (horiz ? px : py) * inv;
    wood(u, v, seed, tone, kn, pal, col);
    var e1 = u, e2 = thick - u, lum = 1;
    if (e1 < 1) lum *= .8 + .35 * e1; if (e2 < 1.2) lum *= .55 + .45 * (e2 / 1.2);
    D[p] = col[0] * lum; D[p + 1] = col[1] * lum; D[p + 2] = col[2] * lum; D[p + 3] = 255;
  }
  ctx.putImageData(im, Math.round(X), Math.round(Y));
}

/* ---------- the steel rail with stand-off brackets and end stops, into ctx (px) ---------- */
function paintRail(ctx, x0, x1, y, k, brackets) {
  var t = 2.4 * k, h = 4.2 * k; // a 24 mm flat bar seen from the front (round top), on 42 mm stand-offs
  ctx.save();
  (brackets || []).forEach(function (bx) {
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 2 * k; ctx.shadowOffsetY = 1.5 * k;
    var g = ctx.createLinearGradient(bx - 2 * k, 0, bx + 2 * k, 0); g.addColorStop(0, '#2c2927'); g.addColorStop(.4, '#4a4542'); g.addColorStop(1, '#161413');
    ctx.fillStyle = g; ctx.fillRect(bx - 2.2 * k, y - h * .4, 4.4 * k, h * 1.45);
    ctx.shadowColor = 'transparent'; bolt(ctx, bx, y + h * .62, .8 * k);
  });
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 3 * k; ctx.shadowOffsetY = 2.2 * k;
  var rg = ctx.createLinearGradient(0, y - t / 2, 0, y + t / 2);
  rg.addColorStop(0, '#8d8781'); rg.addColorStop(.18, '#5a5550'); rg.addColorStop(.55, '#2e2b29'); rg.addColorStop(1, '#121110');
  ctx.fillStyle = rg; ctx.fillRect(x0, y - t / 2, x1 - x0, t);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255,248,236,.28)'; ctx.fillRect(x0, y - t / 2, x1 - x0, Math.max(1, .25 * k));
  [x0, x1].forEach(function (ex, i) { // end stops with a rubber bumper
    var sx = i ? ex - 3 * k : ex; ctx.fillStyle = '#1b1918'; ctx.fillRect(sx, y - t * 1.1, 3 * k, t * 2.2);
    ctx.fillStyle = '#2f2b29'; ctx.fillRect(i ? sx - .8 * k : sx + 3 * k, y - t * .9, .8 * k, t * 1.8);
  });
  ctx.restore();
}

W.BarnPaint = { leaf: paintLeaf, wheel: paintWheel, board: paintBoard, rail: paintRail, bolt: bolt, OAK: OAK, POST: POST, DUSK: DUSK, hash: hash };
})(window);
