/* The Barn (Vanderbijlpark) - demo by NFC Software Solutions. Plain JS, no build step. */
(function () {
'use strict';
var D = document, H = D.documentElement, W = window;
var $ = function (s, r) { return (r || D).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); };
var PHONE = 760; // same number as the CSS phone breakpoint
var isPhone = function () { return W.innerWidth <= PHONE; };
var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
var ease = function (t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
var easeOut = function (t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
var lowEnd = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
H.dataset.tier = lowEnd ? 'low' : 'high';
var night = H.dataset.theme === 'night' ? 1 : 0, nightShown = night; // nightShown eases toward night

/* =========================================================
   EVENTS (shared with the 3D signpost in post.js)
   ========================================================= */
var EVENTS = [
  ['Weddings', 'Small, intimate weddings of up to 60 guests, at long wooden tables under the fairy lights and crystal chandeliers.', 'Plan a wedding', 0],
  ['Engagements', 'Celebrate the yes with your people around one long table, under the barn’s fairy lights.', 'Plan an engagement', 1],
  ['Kitchen teas', 'Teacups, cake and the girls around the long table. The wooden tables and Tiffany chairs come with the venue fee.', 'Plan a kitchen tea', 2],
  ['Baby showers', 'An afternoon for the mom-to-be, with a baby changing station on site and secure parking for every guest.', 'Plan a baby shower', 3],
  ['Birthdays', 'From a first birthday to a seventieth, with country-fair garden games outside and a sound system inside.', 'Plan a birthday', 4],
  ['Anniversaries', 'Mark the years at a long table under the chandeliers and fairy lights, with the people who were there.', 'Plan an anniversary', 5],
  ['Christenings', 'A family lunch after the service, with disability access and a baby changing station for the youngest and oldest guests.', 'Plan a christening', 6],
  ['Year-end functions', 'Thank the team at one long table, with the sound system on and the garden games out.', 'Plan a year-end function', 7],
  ['Conferences', 'A room for up to 60 off Vaal Drive, with tables, chairs, a sound system and secure parking in the venue fee.', 'Plan a conference', 8],
  ['Workshops', 'Workshops and team building for up to 60, with tables, a sound system and the garden for the breaks.', 'Plan a workshop', 9]
];
W.BARN_EVENTS = EVENTS.map(function (e) { return e[0]; });
var evIndex = 0;
function selectEvent(i, from) {
  i = (i + EVENTS.length) % EVENTS.length;
  var changed = i !== evIndex; evIndex = i;
  var e = EVENTS[i], card = $('.post-card');
  $('#pc-title').textContent = e[0];
  $('#pc-text').textContent = e[1];
  $('#pc-go span').textContent = e[2];
  $('#pc-i').textContent = (i < 9 ? '0' : '') + (i + 1);
  $$('.ev-list button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.ev === i ? 'true' : 'false'); });
  if (changed) { card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap'); }
  if (from !== 'post') W.dispatchEvent(new CustomEvent('barn:event', { detail: { i: i } }));
}
W.barnSelect = selectEvent;
$$('.ev-list button').forEach(function (b) { b.addEventListener('click', function () { selectEvent(+b.dataset.ev, 'list'); }); });
$$('.pc-arrows [data-step]').forEach(function (b) { b.addEventListener('click', function () { selectEvent(evIndex + +b.dataset.step, 'arrow'); }); });
$('#pc-go').addEventListener('click', function () { $('#f-ev').selectedIndex = EVENTS[evIndex][3]; updateInvite(); });
selectEvent(0, 'init');

/* =========================================================
   THE BARN FRONT (hero) + LOADER share one painted set of doors, rail and casing.
   The loader shows the same barn front close up at dusk; at 100% the camera steps back
   onto the hero, the dusk lifts, and the doors roll open on their rail.
   ========================================================= */
var BP = W.BarnPaint;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
W.scrollTo(0, 0);
function DPR() { return Math.min(W.devicePixelRatio || 1, 2) * (lowEnd ? .75 : 1); }
var BF = (function () {
  var el = $('#bf'), frameCv = $('.bf-frame', el), openEl = $('.bf-open', el), spill = $('.bf-spill', el);
  var leafEl = [$('.bf-l', el), $('.bf-r', el)], wheelEl = [], G = null, painted = false;
  var s = 0, v = 0, base = 0, drag = null, lastShift = -1;
  for (var i = 0; i < 4; i++) { var c = D.createElement('canvas'); c.className = 'bf-wheel'; c.setAttribute('aria-hidden', 'true'); el.appendChild(c); wheelEl.push(c); }
  var STRAPS = [.16, .84];
  function geom() {
    var Wd = el.clientWidth, Hd = el.clientHeight; if (!Wd || !Hd) return null;
    var tight = Wd / Hd < 1.35, oy = Hd * (tight ? .13 : .17), oh = Hd * (tight ? .84 : .8), k = oh / 235.5;
    var ow = tight ? Wd * .84 : Math.min(Wd * .6, oh * 1.6), ox = (Wd - ow) / 2, m = 6 * k;
    var g = { W: Wd, H: Hd, tight: tight, oy: oy, oh: oh, ow: ow, ox: ox, k: k, m: m, lw: ow / 2 + m, ly: oy - m, lh: 240 * k };
    g.railY = g.ly - 10 * k; g.wr = 6 * k; g.wy = g.railY - 1.2 * k - g.wr; g.hang = 17.2;
    g.rx0 = tight ? 0 : Math.max(0, ox - ow / 2 - 16 * k); g.rx1 = tight ? Wd : Math.min(Wd, ox + ow * 1.5 + 16 * k); // doors may run off the beam ends
    g.beamTop = g.railY - 8 * k;
    // loader close-up: how much bigger the barn front is drawn at dusk
    var vw = W.innerWidth, vh = W.innerHeight;
    g.S = clamp(Math.min(vw * .96 / Wd, vh * .74 / Hd, (vh - 170) / Hd), 1, 1.08); // the hero is nearly loader size: only a small step back
    g.pr = Math.min(DPR() * g.S, 2048 / (g.lh + g.hang * k));
    return g;
  }
  function paint() {
    G = geom(); if (!G) return false;
    var k = G.k, pr = G.pr, kp = k * pr;
    // frame: wall shadows, casing, beam, rail, sill
    frameCv.width = Math.round(G.W * pr); frameCv.height = Math.round(G.H * pr);
    var x = frameCv.getContext('2d'); x.clearRect(0, 0, frameCv.width, frameCv.height);
    var cas = 12 * k, P = function (v) { return v * pr; };
    var bx0 = G.tight ? 0 : G.rx0 - 4 * k, bx1 = G.tight ? G.W : G.rx1 + 4 * k;
    x.save(); x.shadowColor = 'rgba(40,24,10,.45)'; x.shadowBlur = P(14 * k); x.shadowOffsetY = P(5 * k); x.fillStyle = '#3a2a1d';
    x.fillRect(P(G.ox - cas), P(G.oy - cas), P(G.ow + 2 * cas), P(G.oh + cas));
    x.fillRect(P(bx0), P(G.beamTop), P(bx1 - bx0), P(16 * k)); x.restore();
    x.clearRect(P(G.ox), P(G.oy), P(G.ow), P(G.oh));
    BP.board(x, P(G.ox - cas), P(G.oy - cas), P(cas), P(G.oh + cas), kp, false, BP.POST, 21);
    BP.board(x, P(G.ox + G.ow), P(G.oy - cas), P(cas), P(G.oh + cas), kp, false, BP.POST, 22);
    BP.board(x, P(G.ox - cas), P(G.oy - cas), P(G.ow + 2 * cas), P(cas), kp, true, BP.POST, 23);
    BP.board(x, P(bx0), P(G.beamTop), P(bx1 - bx0), P(16 * k), kp, true, BP.POST, 24);
    var sg = x.createLinearGradient(0, P(G.oy + G.oh), 0, P(G.oy + G.oh + 4 * k));
    sg.addColorStop(0, '#9b958c'); sg.addColorStop(.3, '#bdb6ab'); sg.addColorStop(1, '#6f6a63');
    x.fillStyle = sg; x.fillRect(P(G.ox - cas - 2 * k), P(G.oy + G.oh), P(G.ow + 2 * cas + 4 * k), P(4 * k));
    var br = []; for (var bx = G.rx0 + 14 * k; bx < G.rx1 - 10 * k; bx += 62 * k) br.push(P(bx));
    BP.rail(x, P(G.rx0), P(G.rx1), P(G.railY), kp, br);
    // the two leaves and their rollers
    for (var j = 0; j < 2; j++) {
      var cv = BP.leaf({ wcm: G.lw / k, hcm: 240, px: kp, side: j ? 'r' : 'l', hang: G.hang, seed: j ? 8 : 3, strapsAt: STRAPS });
      var le = leafEl[j], old = $('canvas', le); if (old) le.removeChild(old); le.insertBefore(cv, le.firstChild);
      le.style.width = G.lw + 'px'; le.style.height = (G.lh + G.hang * k) + 'px'; le.style.setProperty('--hang', (G.hang * k) + 'px');
    }
    var wc = BP.wheel(6, kp);
    wheelEl.forEach(function (w) { w.width = wc.width; w.height = wc.height; w.getContext('2d').drawImage(wc, 0, 0); w.style.width = (wc.width / pr) + 'px'; w.style.height = (wc.height / pr) + 'px'; });
    G.wheelCss = wc.width / pr;
    openEl.style.cssText = 'left:' + G.ox + 'px;top:' + G.oy + 'px;width:' + G.ow + 'px;height:' + G.oh + 'px';
    spill.style.cssText = 'left:' + (G.ox - G.ow * .15) + 'px;top:' + (G.oy + G.oh - G.oh * .06) + 'px;width:' + (G.ow * 1.3) + 'px;height:' + (G.oh * .22) + 'px';
    $('.bf-hint', el).style.top = (G.oy + G.oh * .7) + 'px';
    painted = true; lastShift = -1;
    return true;
  }
  function place(sv, sway) {
    if (!G) return;
    var shift = sv * (G.ow / 2 + 2 * G.k);
    var xl = G.ox - G.m - shift, xr = G.ox + G.ow / 2 + shift, top = G.wy;
    leafEl[0].style.transform = 'translate3d(' + xl.toFixed(2) + 'px,' + top.toFixed(2) + 'px,0) rotate(' + sway.toFixed(2) + 'deg)';
    leafEl[1].style.transform = 'translate3d(' + xr.toFixed(2) + 'px,' + top.toFixed(2) + 'px,0) rotate(' + (-sway).toFixed(2) + 'deg)';
    var rot = shift / G.wr, half = G.wheelCss / 2;
    for (var q = 0; q < 4; q++) {
      var lx = q < 2 ? xl : xr, wx = lx + G.lw * STRAPS[q % 2];
      wheelEl[q].style.transform = 'translate3d(' + (wx - half).toFixed(2) + 'px,' + (G.wy - half).toFixed(2) + 'px,0) rotate(' + (q < 2 ? -rot : rot).toFixed(3) + 'rad)';
    }
  }
  // drag a door: the pair moves together, heavy, with a little swing on the hangers
  function down(e) {
    if (!G || !H.classList.contains('ready')) return;
    var r = el.getBoundingClientRect(); // the whole doorway is the handle: left half drives the left door, right half the right
    drag = { id: e.pointerId, x0: e.clientX, s0: s, dir: e.clientX < r.left + r.width / 2 ? -1 : 1, lt: performance.now(), vel: 0 };
    el.classList.add('touched');
  }
  function move(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var now = performance.now(), dtm = Math.max(8, now - drag.lt);
    if (Math.abs(e.clientX - drag.x0) > 6 && !drag.cap) { drag.cap = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} }
    var ns = clamp(drag.s0 + drag.dir * (e.clientX - drag.x0) / (G.ow / 2), 0, 1);
    drag.vel = drag.vel * .5 + ((ns - s) / (dtm / 1000)) * .5; drag.lt = now;
    v = drag.vel; s = ns;
  }
  function up(e) {
    if (!drag || e.pointerId !== drag.id) return;
    base = clamp(s + clamp(drag.vel, -3, 3) * .16, 0, 1); v = clamp(drag.vel, -3, 3); drag = null;
  }
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  var swayNow = 0;
  return {
    paint: paint, geom: function () { return G; },
    leaves: function () { return [$('canvas', leafEl[0]), $('canvas', leafEl[1])]; }, frame: frameCv, wheel: wheelEl[0],
    open: function (b) { base = b; },
    nudge: function () { if (drag || base) return; base = .045; setTimeout(function () { if (!drag && base === .045) base = 0; }, 650); },
    update: function (dt, sy, vh) {
      if (!G) return 0;
      var scrollOpen = isPhone() ? 0 : ease(sy / (vh * .6)), target = clamp(base + (1 - base) * scrollOpen, 0, 1);
      if (!drag) {
        var K = 30, C = 2 * Math.sqrt(K) * .68;
        v += ((target - s) * K - v * C) * dt; s += v * dt;
        if (s > 1) { s = 1; if (v > 0) v = -v * .28; } // the end stop: a soft knock back
        if (s < 0) { s = 0; if (v < 0) v = -v * .28; }
      }
      if (s > .1 && !el.classList.contains('touched')) el.classList.add('touched');
      swayNow += (clamp(-v * 1.6, -1.3, 1.3) - swayNow) * (1 - Math.pow(.002, dt));
      if (Math.abs(s - lastShift) > .0002 || Math.abs(swayNow) > .01) { place(s, swayNow); lastShift = s; }
      return scrollOpen;
    }
  };
})();

/* ---------- loader: the barn front close up at dusk; the light inside is the progress ---------- */
var loader = $('#loader'), ldc = $('#ldc'), lctx = ldc.getContext('2d'), ldn = $('#ldn');
var L = { w: 0, h: 0, dpr: 1, wall: null, grain: null };
var shown = 0, real = 0, t0 = performance.now(), opening = -1, ldDone = false, exitE = 0;
function paintGrain() {
  var sz = 180, cv = D.createElement('canvas'); cv.width = cv.height = sz; var x = cv.getContext('2d'), im = x.createImageData(sz, sz);
  for (var i = 0; i < im.data.length; i += 4) { var vv = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = vv; im.data[i + 3] = 14; }
  x.putImageData(im, 0, 0); return cv;
}
function sizeLoader() {
  var dpr = Math.min(W.devicePixelRatio || 1, 2), w = W.innerWidth, h = W.innerHeight;
  L.dpr = dpr; L.w = Math.round(w * dpr); L.h = Math.round(h * dpr); ldc.width = L.w; ldc.height = L.h;
  L.grain = L.grain || paintGrain();
  BF.paint();
  var G = BF.geom(); if (!G) return;
  // dusk wall: wide weathered boards, painted at half resolution
  var r = .5, wv = D.createElement('canvas'); wv.width = Math.round(L.w * r); wv.height = Math.round(L.h * r);
  var wx = wv.getContext('2d'), kp = G.k * G.S * dpr * r, bw = 21 * kp, n = Math.ceil(wv.width / bw) + 2, off = (wv.width / 2) % bw - bw;
  for (var i = 0; i < n; i++) BP.board(wx, off + i * bw, 0, bw + 1, wv.height, kp, false, BP.DUSK, 40 + i);
  L.wall = wv;
}
function rectAt(e) { // loader close-up -> hero position
  var G = BF.geom(), vw = W.innerWidth, vh = W.innerHeight, S = G.S;
  var x0 = (vw - G.W * S) / 2, y0 = Math.max(Math.min(vh * .53 - G.H * S / 2, vh - 100 - G.H * S), 60 - (G.beamTop - 40 * G.k) * S);
  var hr = $('#bf').getBoundingClientRect();
  return { x: x0 + (hr.left - x0) * e, y: y0 + (hr.top - y0) * e, s: S + (1 - S) * e };
}
function drawLoader(now) {
  var G = BF.geom(); if (!G || !L.wall) return;
  var x = lctx, dpr = L.dpr, w = L.w, h = L.h, t = (now - t0) / 1000, a = 1 - exitE;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h);
  x.globalAlpha = a; x.drawImage(L.wall, 0, 0, w, h); x.globalAlpha = 1;
  var R = rectAt(exitE), sc = R.s * dpr, k = G.k;
  x.setTransform(sc, 0, 0, sc, R.x * dpr, R.y * dpr);
  var F = BF.frame; if (F.width) x.drawImage(F, 0, 0, G.W, G.H);
  // warm light inside, leaking through the seam and under the doors
  var glow = clamp(shown, 0, 1) * (.8 + .2 * Math.sin(t * 2.1) * Math.sin(t * 3.7)) + exitE * .6;
  var sx = G.ox + G.ow / 2, by = G.oy + G.oh;
  x.globalCompositeOperation = 'lighter';
  var fg = x.createRadialGradient(sx, by, 0, sx, by, G.ow * .7);
  fg.addColorStop(0, 'rgba(255,170,80,' + (.55 * glow * a) + ')'); fg.addColorStop(1, 'rgba(255,150,60,0)');
  x.fillStyle = fg; x.save(); x.translate(sx, by); x.scale(1, .16); x.translate(-sx, -by); x.fillRect(sx - G.ow, by - G.ow, G.ow * 2, G.ow * 2); x.restore();
  x.globalCompositeOperation = 'source-over';
  var lv = BF.leaves();
  if (lv[0] && lv[1]) {
    var lt = G.wy, lh2 = G.lh + G.hang * k;
    x.drawImage(lv[0], G.ox - G.m, lt, G.lw, lh2); x.drawImage(lv[1], G.ox + G.ow / 2, lt, G.lw, lh2);
    var wc = BF.wheel, ws = G.wheelCss;
    [G.ox - G.m, G.ox + G.ow / 2].forEach(function (lx) { [.16, .84].forEach(function (f) { x.drawImage(wc, lx + G.lw * f - ws / 2, G.wy - ws / 2, ws, ws); }); });
    if (night && exitE > 0) { x.fillStyle = 'rgba(20,11,5,' + (.42 * exitE) + ')'; x.fillRect(G.ox - G.m, G.ly, G.ow + 2 * G.m, G.lh); }
  }
  x.globalCompositeOperation = 'lighter';
  var sg = x.createLinearGradient(sx - 4 * k, 0, sx + 4 * k, 0);
  sg.addColorStop(0, 'rgba(255,160,70,0)'); sg.addColorStop(.5, 'rgba(255,200,120,' + (.95 * glow * a) + ')'); sg.addColorStop(1, 'rgba(255,160,70,0)');
  x.fillStyle = sg; x.fillRect(sx - 4 * k, G.ly + 2 * k, 8 * k, G.lh - 3 * k);
  x.fillStyle = 'rgba(255,215,150,' + (.9 * glow * a) + ')'; x.fillRect(sx - .25 * k, G.ly + 3 * k, .5 * k, G.lh - 5 * k);
  x.fillRect(G.ox - G.m, by - .9 * k, G.ow + 2 * G.m, .8 * k * glow);
  x.globalCompositeOperation = 'source-over';
  // the gooseneck barn lamp over the doors
  var lx2 = G.W / 2, yb = Math.min(G.beamTop - 4 * k, G.wy - G.wr - 5 * k);
  x.globalAlpha = a;
  var pipe = x.createLinearGradient(lx2 - 1.3 * k, 0, lx2 + 1.3 * k, 0); pipe.addColorStop(0, '#2a2f2a'); pipe.addColorStop(.4, '#56605a'); pipe.addColorStop(1, '#0c0f0d');
  x.fillStyle = pipe; x.fillRect(lx2 - 1.2 * k, yb - 34 * k, 2.4 * k, 26 * k);
  x.fillStyle = '#1a1f1b'; x.beginPath(); x.ellipse(lx2, yb - 34 * k, 4.5 * k, 2 * k, 0, 0, 7); x.fill();
  var shade = x.createLinearGradient(0, yb - 9 * k, 0, yb); shade.addColorStop(0, '#3f4d43'); shade.addColorStop(.5, '#223029'); shade.addColorStop(1, '#0d1410');
  x.fillStyle = shade; x.beginPath(); x.moveTo(lx2 - 18 * k, yb); x.quadraticCurveTo(lx2 - 12 * k, yb - 6.5 * k, lx2 - 3.5 * k, yb - 9 * k); x.lineTo(lx2 + 3.5 * k, yb - 9 * k); x.quadraticCurveTo(lx2 + 12 * k, yb - 6.5 * k, lx2 + 18 * k, yb); x.closePath(); x.fill();
  x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.moveTo(lx2 - 14 * k, yb - 2.4 * k); x.quadraticCurveTo(lx2 - 9 * k, yb - 6.6 * k, lx2 - 3 * k, yb - 8.4 * k); x.lineTo(lx2 - 2 * k, yb - 7.6 * k); x.quadraticCurveTo(lx2 - 8 * k, yb - 5.8 * k, lx2 - 12 * k, yb - 1.8 * k); x.fill();
  x.fillStyle = '#fff3dc'; x.beginPath(); x.ellipse(lx2, yb, 18 * k, 1.6 * k, 0, 0, 7); x.fill();
  x.globalAlpha = 1;
  // dusk: everything outside the lamp's pool sinks into the evening
  x.setTransform(1, 0, 0, 1, 0, 0);
  var lsx = (R.x + lx2 * R.s) * dpr, lsy = (R.y + yb * R.s) * dpr, pr0 = G.oh * R.s * dpr, ks = k * R.s * dpr;
  var dk = x.createRadialGradient(lsx, lsy + pr0 * .45, pr0 * .15, lsx, lsy + pr0 * .45, Math.max(w, h) * .75);
  dk.addColorStop(0, 'rgba(10,6,3,0)'); dk.addColorStop(.35, 'rgba(10,6,3,' + (.32 * a) + ')'); dk.addColorStop(1, 'rgba(6,4,2,' + (.8 * a) + ')');
  x.fillStyle = dk; x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'lighter';
  var pool = x.createRadialGradient(lsx, lsy, 0, lsx, lsy, pr0 * 1.1);
  pool.addColorStop(0, 'rgba(255,200,130,' + (.38 * a) + ')'); pool.addColorStop(.3, 'rgba(255,170,90,' + (.12 * a) + ')'); pool.addColorStop(1, 'rgba(255,150,60,0)');
  x.fillStyle = pool; x.fillRect(lsx - pr0 * 1.2, lsy - pr0 * 1.2, pr0 * 2.4, pr0 * 2.4);
  var bulb = x.createRadialGradient(lsx, lsy + 2 * ks, 0, lsx, lsy, 10 * ks);
  bulb.addColorStop(0, 'rgba(255,240,210,' + a + ')'); bulb.addColorStop(1, 'rgba(255,190,110,0)');
  x.fillStyle = bulb; x.fillRect(lsx - 12 * ks, lsy - 8 * ks, 24 * ks, 22 * ks);
  x.globalCompositeOperation = 'source-over';
  // film grain
  if (a > .02) { x.globalAlpha = .8 * a; x.fillStyle = x.createPattern(L.grain, 'repeat'); x.translate(-(Math.random() * 180) | 0, -(Math.random() * 180) | 0); x.fillRect(0, 0, w + 180, h + 180); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; }
}

// what has to be ready before the visitor gets in
var tasks = [], doneN = 0;
function track(p) { tasks.push(p); p.then(function () { doneN++; }, function () { doneN++; }); }
track(D.fonts ? D.fonts.ready : Promise.resolve());
$$('img[src]').forEach(function (img) {
  if (img.loading === 'lazy') img.loading = 'eager';
  track(new Promise(function (res) {
    var go = function () { (img.decode ? img.decode() : Promise.resolve()).then(res, res); };
    if (img.complete && img.naturalWidth) go(); else { img.addEventListener('load', go, { once: true }); img.addEventListener('error', res, { once: true }); }
    setTimeout(res, 20000);
  }));
});
var heroReady, postReady, doorsPainted;
track(new Promise(function (res) { heroReady = res; setTimeout(res, 15000); }));
track(new Promise(function (res) { postReady = res; W.addEventListener('barn:post-ready', res, { once: true }); setTimeout(res, 20000); }));
track(new Promise(function (res) { doorsPainted = res; }));

var ldLast = performance.now();
function loaderTick(now) {
  if (ldDone) return;
  var dt = Math.min(.05, (now - ldLast) / 1000); ldLast = now;
  real = tasks.length ? doneN / tasks.length : 0;
  var minT = clamp((now - t0) / 2200, 0, 1); // at least 2.2 s so the light is seen coming on
  var target = Math.min(real, minT);
  shown += (target - shown) * (1 - Math.pow(.004, dt));
  if (target >= 1 && shown > .985) shown = 1;
  ldn.textContent = Math.round(shown * 100);
  if (shown >= 1 && opening < 0) { opening = now; loader.classList.add('exit'); }
  if (opening >= 0) {
    var since = (now - opening) / 1000, e = clamp((since - .35) / 1.15, 0, 1);
    exitE = e < .5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2;
    if (since > .9 && H.classList.contains('intro')) { H.classList.remove('intro'); H.classList.add('ready'); }
    if (since > 1.5) { ldDone = true; loader.classList.add('gone'); loader.setAttribute('aria-hidden', 'true'); setTimeout(function () { BF.nudge(); }, 500); /* the doors stay shut; one small nudge shows they move */ return; }
  }
  drawLoader(now);
  requestAnimationFrame(loaderTick);
}
setTimeout(function () { sizeLoader(); doorsPainted(); requestAnimationFrame(loaderTick); }, 30);
setTimeout(function () { if (!ldDone) { shown = 1; tasks.length = 0; doneN = 0; real = 1; } }, 60000); // safety net for broken connections only
var rsT = 0, lastVW = W.innerWidth;
W.addEventListener('resize', function () {
  clearTimeout(rsT);
  rsT = setTimeout(function () {
    if (!ldDone) { sizeLoader(); return; }
    var g = BF.geom();
    if (W.innerWidth !== lastVW || !g || Math.abs($('#bf').clientHeight - g.H) > 2) { lastVW = W.innerWidth; BF.paint(); GAL.paint(); }
  }, 180);
});

/* =========================================================
   WEBGL helpers (sin-free hash, highp where available)
   ========================================================= */
function glCtx(cv, opts) {
  var gl = cv.getContext('webgl', opts) || cv.getContext('experimental-webgl', opts);
  return gl;
}
function precision(gl) {
  var f = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
  return (f && f.precision > 0 ? 'precision highp float;' : 'precision mediump float;') + 'precision highp int;';
}
function program(gl, fs) {
  var vs = 'precision highp float;attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var mk = function (type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; } return s; };
  var v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, precision(gl) + fs);
  if (!v || !f) return null;
  var p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p);
  var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  return p;
}
var HASH = 'float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
  'vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}' +
  'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}';

/* =========================================================
   BACKGROUND: barn light. Limewashed boards, window shafts with dust motes;
   at night dark oak with fairy-light bokeh. Half resolution, fixed, 100lvh.
   ========================================================= */
var BG = (function () {
  var cv = $('#bg'), gl = glCtx(cv, { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) { cv.style.display = 'none'; return null; }
  var fs = HASH +
  'uniform vec2 R;uniform float T,S,N,K,Z;' +
  'vec3 motes(vec2 px,float cell,float par,float dens,float night,float seed){' +
  ' vec2 q=(px+vec2(T*6.*(1.+seed),-S*par+T*(9.-seed*4.)))/cell;vec2 id=floor(q),f=fract(q);vec3 acc=vec3(0.);' +
  ' for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j));vec2 h=h22(id+o+seed*17.);if(h.x>dens)continue;' +
  '  vec2 c=o+.15+.7*h22(id+o+seed*5.+3.)+.12*vec2(sin(T*.5+h.y*31.),cos(T*.4+h.x*23.));float d=length(f-c)*cell;' +
  '  float r=mix(1.1+1.4*h.y,(5.+20.*h.y*h.y)*(1.+seed*.5),night);float a=mix(smoothstep(r,r*.2,d),smoothstep(r,r*.35,d)*(.6+.4*smoothstep(r*.5,r*.9,d))*(.35+.65*h.x/dens),night);' +
  '  float tw=.65+.35*sin(T*(.8+h.x*2.)+h.y*40.);acc+=a*tw*mix(vec3(1.,.97,.9),mix(vec3(1.,.72,.38),vec3(1.,.9,.7),h.y),night);}' +
  ' return acc;}' +
  'void main(){vec2 px=gl_FragCoord.xy/Z;px.y=R.y/Z-px.y;' +
  ' float bw=118.;float x=px.x+12.;float id=floor(x/bw);float fx=fract(x/bw);float hv=h12(vec2(id,4.));' +
  ' float y=px.y+S*.22;' +
  ' float grain=vn(vec2(fx*bw*.09+id*13.,y*.006))*.6+vn(vec2(fx*bw*.35+id*7.,y*.02))*.4;' +
  ' float gap=smoothstep(.0,.012,fx)*smoothstep(1.,.988,fx);' +
  ' vec3 dayA=mix(vec3(.949,.925,.882),vec3(.925,.894,.843),hv);vec3 dayB=mix(vec3(.93,.885,.81),vec3(.905,.85,.77),hv);' +
  ' vec3 day=mix(dayA,dayB,K)*(.975+.05*grain);day*=mix(.86,1.,gap);' +
  ' vec3 nite=mix(vec3(.125,.085,.058),vec3(.16,.11,.075),hv)*(.85+.3*grain);nite*=mix(.6,1.,gap);' +
  ' vec2 uv=px/(R/Z);' +
  ' float s=dot(uv*vec2(R.x/R.y,1.),normalize(vec2(.62,1.)));' +
  ' float shaft=smoothstep(.0,.08,fract(s*1.35+.1)-.0)*smoothstep(.34,.18,fract(s*1.35+.1));shaft*=.55+.45*vn(vec2(s*6.,T*.05));' +
  ' shaft*=smoothstep(1.05,.1,uv.y);' +
  ' day+=shaft*vec3(1.,.96,.86)*.055;' +
  ' vec3 m=motes(px,95.,.10,.32,N,0.)*.55+motes(px,150.,.2,.26,N,1.)*.42+motes(px,240.,.32,.2,N,2.)*.3;' +
  ' vec3 dayM=day+m*(.1+.45*shaft)*vec3(1.,.95,.85);' +
  ' float glow=smoothstep(1.2,.0,length((uv-vec2(.5,.15))*vec2(1.2,1.)));' +
  ' vec3 nightM=nite+vec3(.16,.08,.03)*glow*.6+m*.15;' +
  ' gl_FragColor=vec4(mix(dayM,nightM,N),1.);}';
  var p = program(gl, fs); if (!p) { cv.style.display = 'none'; return null; }
  var u = {}; ['R', 'T', 'S', 'N', 'K', 'Z'].forEach(function (k) { u[k] = gl.getUniformLocation(p, k); });
  var scale = .5, lastW = 0, lastH = 0, lost = false;
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; }, false);
  cv.addEventListener('webglcontextrestored', function () { location.reload(); }, false);
  function size() {
    var w = cv.clientWidth, h = cv.clientHeight; if (w === lastW && Math.abs(h - lastH) < 2) return; lastW = w; lastH = h;
    var dpr = Math.min(W.devicePixelRatio || 1, 2) * scale * (lowEnd ? .75 : 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u.R, cv.width, cv.height); gl.uniform1f(u.Z, dpr);
  }
  return {
    draw: function (t, scrollY, n, tone) {
      if (lost) return; size();
      gl.uniform1f(u.T, t); gl.uniform1f(u.S, scrollY); gl.uniform1f(u.N, n); gl.uniform1f(u.K, tone);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
})();

/* =========================================================
   HERO: cinemagraph of their own hall photo. Only the fairy lights and
   chandelier crystals move; "Lights on" relights the photo.
   ========================================================= */
var HERO = (function () {
  var sec = $('.hero'), img = $('.hero-img'), cv = $('.hero-gl');
  var gl = glCtx(cv, { alpha: false, antialias: false, premultipliedAlpha: false });
  if (!gl) { heroReady(); return null; }
  var fs = HASH +
  'uniform sampler2D I;uniform vec2 R,M,O;uniform float T,N,Z;' +
  'void main(){vec2 fc=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);' +
  ' float sc=max(R.x/M.x,R.y/M.y);vec2 off=(M*sc-R)*.5;vec2 uv=(fc+off)/(M*sc);uv=(uv-.5)/Z+.5+O*(.5-.5/Z);' +
  ' vec3 c=texture2D(I,uv).rgb;float l=dot(c,vec3(.299,.587,.114));' +
  ' float lb=dot(texture2D(I,uv,2.5).rgb,vec3(.299,.587,.114));' +
  ' float spark=smoothstep(.07,.24,l-lb)*smoothstep(.8,.96,l);' + // only true highlights (bulbs, crystals), shaped by the photo itself
  ' vec2 q=uv*M/40.;vec2 qi=floor(q),qf=fract(q);qf=qf*qf*(3.-2.*qf);float h=mix(mix(h12(qi),h12(qi+vec2(1.,0.)),qf.x),mix(h12(qi+vec2(0.,1.)),h12(qi+vec2(1.,1.)),qf.x),qf.y);' + // smooth phase field: no cell edges
  ' float tw=.5+.5*sin(T*(.9+1.4*h)+h*30.);' +
  ' vec3 day=c+spark*(tw-.5)*.2*vec3(1.,.86,.62);' +
  ' float g=max(dot(texture2D(I,uv,3.5).rgb,vec3(.299,.587,.114))-.5,0.)*.55+max(dot(texture2D(I,uv,5.5).rgb,vec3(.299,.587,.114))-.45,0.)*.7;' + // glow from the photo's own mip blur: smooth, no ghost taps
  ' vec3 cm=texture2D(I,uv,2.).rgb;float lm=dot(cm,vec3(.299,.587,.114));float warm=smoothstep(-.02,.16,c.r-c.b);' +
  ' vec3 c4=texture2D(I,uv,4.).rgb;float l4=dot(c4,vec3(.299,.587,.114));' +
  ' float ch=1.-smoothstep(.7,1.,min(length((uv-vec2(.545,.07))/vec2(.07,.1)),length((uv-vec2(.68,.11))/vec2(.06,.09))));' + // chandelier spots in hero.webp: white-hot pixels there are lamp, elsewhere (window glass) they are not
  ' float lit=clamp(max(smoothstep(.42,.8,lm)*smoothstep(-.02,.16,cm.r-cm.b),smoothstep(.5,.75,l4)*smoothstep(.0,.12,c4.r-c4.b))+smoothstep(.9,.99,l)*warm,0.,1.);' + // soft mask from the blurred photo: lamps and the glow they throw stay lit, no hard holes // the lamps in the photo (chandeliers, fairy lights, neon) stay on
  ' float wr=(1.-smoothstep(.56,.6,uv.x))*(1.-smoothstep(.14+.07*uv.x,.16+.07*uv.x,uv.y));lit*=1.-wr*(1.-ch);' + // window strip (top-left of hero.webp): the glass is never a lamp, so it simply darkens with the room
  ' vec3 room=c*vec3(.30,.25,.22)+vec3(.012,.014,.03);' +
  ' vec3 nite=mix(room,c*1.02,lit);nite=mix(nite,nite*vec3(.62,.72,1.05),wr*(1.-lit));' + // dusk outside: cool, darker window strip
  ' nite+=g*vec3(1.,.66,.32)*.55+spark*max(warm,smoothstep(.93,.99,l))*(.6+.4*tw)*vec3(1.,.85,.6)*.22;' +
  ' vec3 o=mix(day,nite,N);' +
  ' gl_FragColor=vec4(o,1.);}';
  var p = program(gl, fs); if (!p) { heroReady(); return null; }
  var u = {}; ['I', 'R', 'M', 'T', 'N', 'Z', 'O'].forEach(function (k) { u[k] = gl.getUniformLocation(p, k); });
  var tex = null, mw = 1, mh = 1, visible = true, lastW = 0, lastH = 0, ok = false, lost = false;
  function upload() {
    var gmax = gl.getParameter(gl.MAX_TEXTURE_SIZE), max = Math.min(gmax, lowEnd ? 1024 : 2048), src, tw0 = lowEnd ? max : Math.min(gmax, 4096); // power-of-two so WebGL1 can mipmap: the shader reads its blur from the mips
    // blit through a 2D canvas (browser-side smooth downscale, plain RGBA): the shader's neighbour taps then see clean pixels, not decoder blocks
    var c2 = D.createElement('canvas'); c2.width = tw0; c2.height = max; var cx2 = c2.getContext('2d'); cx2.imageSmoothingQuality = 'high'; cx2.drawImage(img, 0, 0, c2.width, c2.height); src = c2;
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    mw = img.naturalWidth; mh = img.naturalHeight; gl.uniform2f(u.M, mw, mh); gl.uniform1i(u.I, 0); // M = the photo's own shape; the texture is stretched to a square
    ok = true; lastW = 0;
  }
  function start() {
    (img.decode ? img.decode() : Promise.resolve()).then(function () { upload(); draw(0, nightShown, 1.06, 0, 0); sec.classList.add('gl'); heroReady(); }, heroReady);
  }
  if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start, { once: true });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; sec.classList.remove('gl'); }, false);
  cv.addEventListener('webglcontextrestored', function () { lost = false; p = program(gl, fs); ['I', 'R', 'M', 'T', 'N', 'Z', 'O'].forEach(function (k) { u[k] = gl.getUniformLocation(p, k); }); upload(); sec.classList.add('gl'); }, false);
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { rootMargin: '50px' }).observe(sec);
  function draw(t, n, z, ox, oy) {
    if (!ok || lost) return;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (w !== lastW || h !== lastH) {
      lastW = w; lastH = h; var dpr = Math.min(W.devicePixelRatio || 1, 2) * (lowEnd ? .7 : 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u.R, cv.width, cv.height);
    }
    gl.uniform1f(u.T, t); gl.uniform1f(u.N, n); gl.uniform1f(u.Z, z || 1.06); gl.uniform2f(u.O, ox || 0, oy || 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw: function (t, n, z, ox, oy) { if (visible) draw(t, n, z, ox, oy); } };
})();

/* =========================================================
   THEME: Daylight | Lights on
   ========================================================= */
var switches = $$('.lamp-toggle');
function setTheme(t, user) {
  H.dataset.theme = t; night = t === 'night' ? 1 : 0;
  switches.forEach(function (b) { b.setAttribute('aria-checked', night ? 'true' : 'false'); });
  var mc = $('meta[name=theme-color]'); if (mc) mc.content = night ? '#1a120c' : '#f3eee5';
  if (user) { try { localStorage.setItem('barn-theme', t); } catch (e) {} H.classList.add('relight'); setTimeout(function () { H.classList.remove('relight'); }, 1300); }
  W.dispatchEvent(new CustomEvent('barn:theme', { detail: { night: night } }));
}
switches.forEach(function (b) { b.addEventListener('click', function () { setTheme(night ? 'day' : 'night', true); }); });
setTheme(H.dataset.theme, false);
W.barnNight = function () { return nightShown; };

/* =========================================================
   PHONE MENU: the sliding barn door (spring both ways, lays over the page)
   ========================================================= */
var bd = $('#barndoor'), bdDoor = $('.bd-door'), bdTrack = $('.bd-track'), menuBtn = $('.menu-btn'), bdShade = $('.bd-shade');
var bdX = 1.05, bdV = 0, bdTo = 1.05, bdRun = false, bdOpen = false;
function bdFrame() {
  var k = 150, c = 2 * Math.sqrt(k) * .6, dt = 1 / 60;
  for (var i = 0; i < 2; i++) { bdV += ((bdTo - bdX) * k - bdV * c) * dt / 2; bdX += bdV * dt / 2; }
  var tf = 'translate3d(' + (bdX * 100).toFixed(2) + '%,0,0)';
  bdDoor.style.transform = tf; bdTrack.style.transform = 'translate3d(' + (Math.max(0, bdX) * 100).toFixed(2) + '%,0,0)';
  if (Math.abs(bdTo - bdX) < .001 && Math.abs(bdV) < .002) { bdX = bdTo; bdRun = false; bdDoor.style.transform = 'translate3d(' + bdX * 100 + '%,0,0)'; if (!bdOpen) bd.classList.remove('moving'); return; }
  requestAnimationFrame(bdFrame);
}
function menu(open) {
  bdOpen = open; bdTo = open ? 0 : 1.05; H.classList.toggle('barndoor-open', open);
  bd.classList.add('moving'); menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  bd.setAttribute('aria-hidden', open ? 'false' : 'true');
  if (open) bd.removeAttribute('inert'); else bd.setAttribute('inert', '');
  $$('.bd-links a').forEach(function (a, i) { a.style.transitionDelay = open ? (.18 + i * .05) + 's' : '0s'; a.style.opacity = open ? '1' : '0'; a.style.transform = open ? 'none' : 'translateX(24px)'; });
  if (open) setTimeout(function () { var f = $('.bd-links a'); if (f) f.focus({ preventScroll: true }); }, 350); else menuBtn.focus({ preventScroll: true });
  if (!bdRun) { bdRun = true; requestAnimationFrame(bdFrame); }
}
menuBtn.addEventListener('click', function () { menu(!bdOpen); });
bdShade.addEventListener('click', function () { menu(false); });
D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bdOpen) menu(false); });
W.addEventListener('resize', function () { if (bdOpen && !isPhone()) menu(false); });

/* =========================================================
   GLIDE to in-page links, scroll-spy
   ========================================================= */
var glide = null;
function stopGlide() { glide = null; }
['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (ev) { W.addEventListener(ev, stopGlide, { passive: true }); });
function glideTo(el) {
  var hh = parseFloat(getComputedStyle(H).getPropertyValue('--hh')) || 68;
  var to = el.id === 'top' ? 0 : el.getBoundingClientRect().top + W.scrollY - hh - 12;
  var from = W.scrollY, dist = to - from, dur = clamp(Math.abs(dist) / 2600, .7, 1.1) * 1000, st = performance.now(), me = {};
  glide = me;
  (function step(now) {
    if (glide !== me) return;
    var t = clamp((now - st) / dur, 0, 1), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    W.scrollTo({ top: from + dist * e, behavior: 'instant' });
    if (t < 1) requestAnimationFrame(step); else { glide = null; el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
  })(st);
}
D.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
  var id = a.getAttribute('href').slice(1), el = id ? D.getElementById(id) : null; if (!el) return;
  e.preventDefault();
  if (bdOpen) { menu(false); setTimeout(function () { glideTo(el); }, 260); } else glideTo(el);
});
var spyLinks = $$('.nav a[data-spy]'), spyIds = ['inside', 'events', 'doors', 'words'];

/* =========================================================
   GALLERY: through the sliding barn doors. Real hardware (rail, rollers, hanger straps,
   jamb posts). Each stop: doors open, then HOLD still for a long stretch of scroll so the
   room can be taken in, then close. The doors glide toward the scroll (damped), never snap.
   ========================================================= */
var STOPS = [
  ['The hall', 'The sweetheart table under the fairy-light wall, with towers of white flowers either side.'],
  ['The long table', 'Long wooden tables down the room, dressed with greenery under the white ceiling drapes.'],
  ['A tea party', 'Pink roses on the teacups, lace on the table: a kitchen tea set out at The Barn.'],
  ['The cake table', 'A cake on a stand of wood slices and succulents, against the face-brick wall.'],
  ['The coffee bar', 'The brick corner with its little tin roof, a wine barrel and hessian sacks.'],
  ['The playhouses', 'Blue wooden playhouses with white picket fences and carriage lamps in the garden.'],
  ['The donkeys', '“We loved the donkeys!” The Barn’s donkeys live in the paddock next door.']
];
var doorsSec = $('#doors'), dwImgs = $$('.dw-photos img'), dcI = $('#dc-i'), dcT = $('#dc-title'), dcL = $('#dc-line'), dcBox = $('.dc-texts');
var dX = 0, dV = 0, dShown = -1, shutN = 0, shutHold = 0;
function showStop(i) { // the photo behind the doors: only ever swapped while they are shut
  if (i === dShown) return; dShown = i;
  dwImgs.forEach(function (im, k) { im.classList.toggle('on', k === i); });
}
// the caption (under the doorway and beside it) names the room the doors will open onto:
// it changes the moment the doors start to close for a room change, and crossfades
var dwCap = $('.dw-caption'), capAt = 0, capTok = 0;
function setCaption(i) {
  if (i === capAt) return; capAt = i; var tok = ++capTok;
  dwCap.classList.add('out'); dcBox.classList.add('out');
  setTimeout(function () {
    if (tok !== capTok) return;
    dwCap.textContent = STOPS[i][0]; dcI.textContent = '0' + (i + 1); dcT.textContent = STOPS[i][0]; dcL.textContent = STOPS[i][1];
    dwCap.classList.remove('out'); dcBox.classList.remove('out');
  }, 280);
}
showStop(0);
var GAL = (function () {
  var way = $('.doorway'), frame = $('.dw-frame'), rail = $('.dw-rail'), doorsBox = $('.dw-doors'), posts = [$('.dw-pl'), $('.dw-pr')];
  var leaves = [$('.dw-l'), $('.dw-r')], wheels = [], G = null, STR = [.14, .86];
  for (var i = 0; i < 4; i++) { var c = D.createElement('canvas'); c.className = 'dw-wheel'; doorsBox.appendChild(c); wheels.push(c); }
  function paint() {
    var fw = frame.clientWidth; if (!fw) return;
    var fh0 = frame.clientHeight, k = fh0 / 236, hang = 17.2, top = (hang + 10 + 8) * k;
    way.style.paddingTop = top + 'px';
    var fx = frame.offsetLeft, fy = frame.offsetTop, fh = frame.clientHeight;
    k = fh / 236;
    var pr = Math.min(DPR(), 2048 / (fh + hang * k)), kp = k * pr, m = 3 * k, lw = fw / 2 + m;
    G = { fx: fx, fy: fy, fw: fw, fh: fh, k: k, lw: lw, m: m, wy: fy - 4 * k - hang * k, hang: hang, pr: pr, wr: 6 * k };
    G.railY = G.wy + G.wr + 1.2 * k; // the rail top sits under the rollers
    for (var j = 0; j < 2; j++) {
      var cv = BP.leaf({ wcm: lw / k, hcm: 240, px: kp, side: j ? 'r' : 'l', hang: hang, seed: j ? 12 : 5, strapsAt: STR });
      var le = leaves[j], old = $('canvas', le); if (old) le.removeChild(old); le.insertBefore(cv, le.firstChild);
      le.style.width = lw + 'px'; le.style.height = (240 * k + hang * k) + 'px'; le.style.setProperty('--hang', (hang * k) + 'px');
    }
    var wc = BP.wheel(6, kp); G.wcss = wc.width / pr;
    wheels.forEach(function (w) { w.width = wc.width; w.height = wc.height; w.getContext('2d').drawImage(wc, 0, 0); w.style.width = w.style.height = G.wcss + 'px'; });
    // the jamb posts the doors slide behind
    var pw = Math.max(14 * k, 16), ph = fh + top + 4;
    posts.forEach(function (p, q) {
      p.width = Math.round(pw * pr); p.height = Math.round(ph * pr);
      var x = p.getContext('2d'); BP.board(x, 0, 0, p.width, p.height, kp, false, BP.POST, 31 + q);
      var g = x.createLinearGradient(0, 0, p.width, 0); g.addColorStop(0, 'rgba(0,0,0,' + (q ? .25 : 0) + ')'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (q ? 0 : .25) + ')');
      x.fillStyle = g; x.fillRect(0, 0, p.width, p.height);
      BP.bolt(x, p.width / 2, (top * .55) * pr, 1.1 * kp); BP.bolt(x, p.width / 2, p.height * .5, 1.1 * kp); BP.bolt(x, p.width / 2, p.height - 10 * kp, 1.1 * kp);
      p.style.cssText = 'left:' + (q ? fx + fw - pw * .5 : fx - pw * .5) + 'px;top:0;width:' + pw + 'px;height:' + ph + 'px;box-shadow:' + (q ? '-' : '') + '10px 0 18px -8px rgba(20,10,4,.55)';
    });
    // head casing from the beam right down onto the photo (no wall showing between them), then the beam and the rail
    var rw = fw + pw, rh = top + 3;
    rail.width = Math.round(rw * pr); rail.height = Math.round(rh * pr);
    var rx = rail.getContext('2d');
    BP.board(rx, 0, (G.railY + 6 * k) * pr, rail.width, rail.height - (G.railY + 6 * k) * pr, kp, true, BP.POST, 36);
    var sh = rx.createLinearGradient(0, rail.height - 10 * kp, 0, rail.height); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
    rx.fillStyle = sh; rx.fillRect(0, rail.height - 10 * kp, rail.width, 10 * kp);
    BP.board(rx, 0, (G.railY - 9 * k) * pr, rail.width, 16 * kp, kp, true, BP.POST, 35);
    var br = []; for (var bx = 30 * k; bx < rw - 20 * k; bx += 60 * k) br.push(bx * pr);
    BP.rail(rx, 0, rail.width, G.railY * pr, kp, br);
    rail.style.cssText = 'left:' + (fx - pw / 2) + 'px;top:0;width:' + rw + 'px;height:' + rh + 'px';
    doorsBox.style.clipPath = 'inset(0 ' + (way.clientWidth - fx - fw) + 'px 0 ' + fx + 'px)';
    $('.dw-cue').style.top = (fy + fh * .78) + 'px';
    place(dX);
  }
  function place(x) {
    if (!G) return;
    var shift = x * (G.fw / 2 + G.m + 2 * G.k) - 1.5; // 1.5px overlap when shut: no hairline gap
    var xl = G.fx - G.m - shift, xr = G.fx + G.fw / 2 + shift;
    leaves[0].style.transform = 'translate3d(' + xl.toFixed(1) + 'px,' + G.wy.toFixed(1) + 'px,0)';
    leaves[1].style.transform = 'translate3d(' + xr.toFixed(1) + 'px,' + G.wy.toFixed(1) + 'px,0)';
    var rot = shift / G.wr, h2 = G.wcss / 2;
    for (var q = 0; q < 4; q++) {
      var wx = (q < 2 ? xl : xr) + G.lw * STR[q % 2];
      wheels[q].style.transform = 'translate3d(' + (wx - h2).toFixed(1) + 'px,' + (G.wy - h2).toFixed(1) + 'px,0) rotate(' + (q < 2 ? -rot : rot).toFixed(3) + 'rad)';
    }
  }
  return { paint: paint, place: place, stale: function () { return !!G && (Math.abs(frame.clientWidth - G.fw) > 1 || Math.abs(frame.clientHeight - G.fh) > 1); }, width: function () { return G ? G.fw : 300; } };
})();

/* ---------- room by room, sideways: every gesture moves exactly ONE room ----------
   swipe/drag sideways on the room or the captions, a trackpad sideways swipe, one wheel flick, arrow keys,
   the arrows by the caption or the room list. Changing room: doors close, the photo swaps while shut, doors open.
   At the first and last room the page scrolls on as normal. */
var slideDir = 1, OPEN = .8, cur = 0, want = 0, seen = false, dDrag = null;
var tabs = $$('.dw-tabs button'), tabRail = $('.dw-tabs');
function goTo(i) {
  i = clamp(i, 0, STOPS.length - 1); if (i === cur) return false;
  var dir = i > cur ? 1 : -1; cur = i; want = OPEN; slideDir = dir;
  setCaption(i); // the name changes as the doors start to close
  doorsSec.style.setProperty('--slide', dir);
  doorsSec.classList.remove('slide'); void doorsSec.offsetWidth; doorsSec.classList.add('slide');
  tabs.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  $('.dw-prev').disabled = i === 0; $('.dw-next').disabled = i === STOPS.length - 1;
  doorsSec.style.setProperty('--p', (i / (STOPS.length - 1)).toFixed(4)); // the room track fills
  return true;
}
W.barnGoTo = goTo; W.barnRoom = function () { return { cur: cur, shown: dShown, open: dX, cap: capAt }; };
tabs.forEach(function (b, k) { b.addEventListener('click', function () { goTo(k); }); });
$('.dw-prev').addEventListener('click', function () { goTo(cur - 1); });
$('.dw-next').addEventListener('click', function () { goTo(cur + 1); });
$('.dw-prev').disabled = true;
// first visit: the doors open, then make one small move of their own and a cue says they can be slid by hand
new IntersectionObserver(function (es) {
  if (!es[0].isIntersecting || seen) return; seen = true;
  setTimeout(function () { if (!dDrag && want === 0) want = OPEN; }, 350);
  setTimeout(function () { if (!doorsSec.classList.contains('cue-done')) doorsSec.classList.add('cue-on'); }, 1300);
  setTimeout(function () { if (!dDrag && want === OPEN && dShown === cur) want = .55; }, 1700);
  setTimeout(function () { if (!dDrag && want === .55) want = OPEN; }, 2500);
}, { threshold: .45 }).observe(doorsSec);
// the room track: tap anywhere along it to glide to that room
$('.dw-track').addEventListener('click', function (e) { var r = this.getBoundingClientRect(); goTo(Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * (STOPS.length - 1))); });
// oak for the arrow pucks, painted once by the same painter as the doors
(function () { var c = D.createElement('canvas'); c.width = c.height = 128; BP.board(c.getContext('2d'), 0, 0, 128, 128, 7, true, BP.POST, 52); try { H.style.setProperty('--puck', 'url(' + c.toDataURL('image/jpeg', .85) + ')'); } catch (er) {} })();
// doors by hand: drag a door to slide the pair open or shut
$$('.dw-door').forEach(function (le, j) {
  le.addEventListener('pointerdown', function (e) {
    if (dShown !== cur) return; // mid room change: the swipe belongs to the rooms
    e.stopPropagation();
    dDrag = { id: e.pointerId, x0: e.clientX, s0: dX, dir: j ? 1 : -1, lt: performance.now(), vel: 0 };
  });
  le.addEventListener('pointermove', function (e) {
    if (!dDrag || e.pointerId !== dDrag.id) return;
    if (!dDrag.cap && Math.abs(e.clientX - dDrag.x0) > 6) { dDrag.cap = true; doorsSec.classList.add('cue-done'); try { le.setPointerCapture(e.pointerId); } catch (er) {} }
    var now = performance.now(), ns = clamp(dDrag.s0 + dDrag.dir * (e.clientX - dDrag.x0) / (GAL.width() / 2), 0, 1);
    dDrag.vel = dDrag.vel * .5 + (ns - dX) / Math.max(.008, (now - dDrag.lt) / 1000) * .5; dDrag.lt = now;
    dX = ns; dV = dDrag.vel;
  });
  var end = function (e) { if (!dDrag || e.pointerId !== dDrag.id) return; want = clamp(dX + clamp(dDrag.vel, -3, 3) * .15, 0, 1); dDrag = null; };
  le.addEventListener('pointerup', end); le.addEventListener('pointercancel', end);
});
// a sideways swipe anywhere else on the stage = one room
var swp = null, swallowClick = false;
var stage = $('.doors-stage');
stage.addEventListener('pointerdown', function (e) { if (e.button > 0 || e.target.closest('button:not(.dw-photos),a,.dw-track')) return; swp = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
stage.addEventListener('pointerup', function (e) {
  if (!swp || e.pointerId !== swp.id) return;
  var dx = e.clientX - swp.x, dy = e.clientY - swp.y; swp = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { swallowClick = true; goTo(cur + (dx < 0 ? 1 : -1)); setTimeout(function () { swallowClick = false; }, 60); }
});
stage.addEventListener('pointercancel', function (e) {
  // the browser took over (vertical scroll); a clear sideways move before that still counts once
  if (!swp || e.pointerId !== swp.id) return; swp = null;
});
$('.dw-photos').addEventListener('click', function () { if (!swallowClick) openLB(dShown); });
// wheel and trackpad: one gesture (a burst of wheel events) = one room; the rest of the burst is absorbed
var wLast = 0, wStep = 0, wUsed = false, wAcc = 0;
doorsSec.addEventListener('wheel', function (e) {
  var now = e.timeStamp || performance.now(), horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY), d = horiz ? e.deltaX : e.deltaY; // event time, so a busy frame never splits one flick in two
  if (e.deltaMode === 1) d *= 30;
  var gap = now - wLast; wLast = now;
  if (gap > 260 && now - wStep > 650) { wUsed = false; wAcc = 0; } // a gesture ends only when the wheel/trackpad (incl. its inertia) has been quiet
  var r = doorsSec.getBoundingClientRect(), vh = W.innerHeight, aligned = Math.abs(r.top) < vh * .22;
  if (!horiz && !aligned && !wUsed) return; // not on the rooms yet: the page scrolls
  var dir = d > 0 ? 1 : -1;
  if (!wUsed && !horiz && ((dir > 0 && cur === STOPS.length - 1) || (dir < 0 && cur === 0))) return; // first/last room: the page scrolls on
  e.preventDefault();
  if (wUsed) return;
  wAcc += d; if (Math.abs(wAcc) < 12) return;
  wUsed = true; wStep = now;
  if (!horiz && Math.abs(r.top) > 8) { W.scrollTo({ top: W.scrollY + r.top, behavior: 'smooth' }); return; } // first flick only settles the stage in view
  goTo(cur + dir);
}, { passive: false });
D.addEventListener('keydown', function (e) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  if (e.target.closest && e.target.closest('input,select,textarea,dialog')) return;
  var r = doorsSec.getBoundingClientRect(); if (r.top > W.innerHeight * .5 || r.bottom < W.innerHeight * .5) return;
  if (goTo(cur + (e.key === 'ArrowRight' ? 1 : -1))) e.preventDefault();
});
function galUpdate(dt) {
  var target = (dShown !== cur || shutHold > 0) ? -.06 : want; // aim a little past shut so the spring really arrives at 0 // never show the wrong room: close, change the photo, then open
  if (!dDrag) {
    var w = 7; dV += ((target - dX) * w * w - dV * 2 * w) * dt; dX += dV * dt;
    if (dX < 0) { dX = 0; dV = 0; } if (dX > 1) { dX = 1; dV = 0; }
  }
  // swap only once the doors have been fully shut (dX clamped to 0) for a few frames; they stay shut ~150 ms more so the new photo is on screen before they open
  if (dShown !== cur) { if (dX <= 0) { shutN++; if (shutN >= 4) { showStop(cur); shutHold = .15; shutN = 0; } } else shutN = 0; }
  else if (shutHold > 0) shutHold -= dt;
  if (GAL.stale()) GAL.paint(); // the doors are painted for one frame width: repaint if it ever changes (fonts, address bar, rotation)
  GAL.place(dX);
  var on = dwImgs[dShown]; if (on) on.style.transform = 'translateX(' + ((1 - ease(dX)) * slideDir * 5).toFixed(2) + '%) scale(' + (1.07 - .07 * ease(dX)).toFixed(4) + ')'; // the room drifts in sideways as the doors open
}

/* =========================================================
   ONE FRAME LOOP: read once, then write
   ========================================================= */
var eaves = $('.eaves'), lastT = performance.now(), toneNow = 0, frameN = 0;
var insideEl = $('#inside'), wordsEl = $('#words');
// the room inside shifts a touch against the wall as the pointer moves: depth through the doorway
var px = 0, py = 0, pxT = 0, pyT = 0;
W.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; pxT = clamp((e.clientX / W.innerWidth - .5) * -.5, -.25, .25); pyT = clamp((e.clientY / W.innerHeight - .5) * -.3, -.15, .15); }, { passive: true });
// gallery doors are painted while the loader runs (after its first frames), and the loader waits for them
track(new Promise(function (res) { setTimeout(function () { GAL.paint(); res(); }, 450); }));
function frame(now) {
  var dt = Math.min(.05, (now - lastT) / 1000); lastT = now; frameN++;
  var sy = W.scrollY, vh = H.clientHeight, dh = H.scrollHeight;
  // read
  var p = clamp(sy / Math.max(1, dh - vh), 0, 1);
  var dTop = doorsSec.offsetTop, dEnd = dTop + doorsSec.offsetHeight;
  // tone: warmer limewash behind the doors, ramps centred in the gaps
  var mid = sy + vh * .5, tone = ease((mid - (dTop - vh * .3)) / (vh * .6)) * (1 - ease((mid - (dEnd - vh * .3)) / (vh * .6)));
  // write
  eaves.style.setProperty('--p', p.toFixed(4));
  nightShown += (night - nightShown) * (1 - Math.pow(.02, dt));
  if (Math.abs(night - nightShown) < .002) nightShown = night;
  var t = now / 1000;
  if (BG && (!lowEnd || frameN % 2 === 0)) BG.draw(t, sy, nightShown, tone);
  var so = BF.update(dt, sy, vh) || 0;
  px += (pxT - px) * (1 - Math.pow(.05, dt)); py += (pyT - py) * (1 - Math.pow(.05, dt));
  if (HERO) HERO.draw(t, nightShown, 1.06, px, py);
  galUpdate(dt);
  // scroll spy
  var cur = null;
  for (var i = 0; i < spyIds.length; i++) { var el = D.getElementById(spyIds[i]); if (el.offsetTop - vh * .45 <= sy) cur = spyIds[i]; }
  if (sy + vh > wordsEl.offsetTop + wordsEl.offsetHeight + vh * .3) cur = null;
  spyLinks.forEach(function (a) { if (a.dataset.spy === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* =========================================================
   Arrivals: headings rise, icons draw
   ========================================================= */
var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -12% 0px' });
$$('.rise, .included').forEach(function (el) { io.observe(el); });

/* =========================================================
   THE INVITATION: fill-in-the-blanks enquiry + the fan-light guest meter
   ========================================================= */
var fanBox = $('.fan-panes'), panes = [], fN = $('#f-n'), fEv = $('#f-ev'), fDate = $('#f-date'), fName = $('#f-name'), say = $('#chair-say');
// the barn's own fan-light: 15 panes, each lights for 4 guests (60 = full)
(function () {
  var rows = [[7, 104, 132], [5, 70, 100], [3, 38, 66]], s = '';
  rows.forEach(function (r) { var n = r[0], y0 = r[1], y1 = r[2], half = (y0 - 10) / 130 * 154 - 8, x0 = 160 - half, w = half * 2 / n;
    for (var k = 0; k < n; k++) s += '<rect x="' + (x0 + k * w + 2).toFixed(1) + '" y="' + y0 + '" width="' + (w - 4).toFixed(1) + '" height="' + (y1 - y0) + '" rx="2"/>'; });
  fanBox.innerHTML = s; panes = $$('rect', fanBox);
})();
function guests() { var n = parseInt(fN.value, 10); return isNaN(n) ? 0 : clamp(n, 1, 200); }
function updateInvite() {
  var n = guests();
  panes.forEach(function (p, i) { p.style.setProperty('--a', clamp((n - i * 4) / 4, 0, 1).toFixed(2)); });
  var part = n >= 60 ? '' : n >= 45 ? 'three quarters of the barn' : n >= 30 ? 'half the barn' : n >= 15 ? 'a quarter of the barn' : 'an intimate table';
  if (n > 60) { say.textContent = 'The barn holds 60 at most. Ask Amelia what is possible for ' + n + '.'; say.classList.add('full'); }
  else if (n === 60) { say.textContent = '60 guests: every pane lit, the barn is full.'; say.classList.add('full'); }
  else { say.textContent = n + ' guest' + (n === 1 ? '' : 's') + ': ' + part + '.'; say.classList.remove('full'); }
  var msg = message();
  $('#f-mail').href = 'mailto:amelia@barnvaal.co.za?subject=' + encodeURIComponent('Enquiry: ' + fEv.value + ' at The Barn') + '&body=' + encodeURIComponent(msg);
}
function prettyDate(v) {
  if (!v) return null; var d = new Date(v + 'T12:00:00'); if (isNaN(d)) return null;
  return d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function message() {
  var d = prettyDate(fDate.value), nm = fName.value.trim().slice(0, 60);
  return 'Hi Amelia, we would like to hold ' + fEv.value + ' at The Barn ' + (d ? 'on ' + d : '(date still to choose)') + ' for ' + guests() + ' guests.' + (nm ? ' My name is ' + nm + '.' : '') + ' Could you send me the price list and let me know if the date is open?';
}
$$('.step').forEach(function (b) { b.addEventListener('click', function () { fN.value = clamp(guests() + +b.dataset.n, 1, 200); updateInvite(); }); });
[fN, fEv, fDate, fName].forEach(function (f) { f.addEventListener('input', updateInvite); f.addEventListener('change', updateInvite); });
fN.addEventListener('blur', function () { fN.value = guests() || 1; updateInvite(); });
$('#invite').addEventListener('submit', function (e) { e.preventDefault(); W.open('https://wa.me/27824535814?text=' + encodeURIComponent(message()), '_blank', 'noopener'); });
var today = new Date(); today.setDate(today.getDate() + 1); fDate.min = today.toISOString().slice(0, 10);
updateInvite();

/* =========================================================
   PHOTO VIEWER
   ========================================================= */
var LB = dwImgs.map(function (im) { return [im.getAttribute('src'), im.alt]; }).concat([
  ['img/centrepiece.webp', 'A 70th birthday centrepiece: peach roses in a jar on a wood slice, with a cut-out name sign'],
  ['img/garden-counter.webp', 'The outdoor counter under a wooden roof beside the red shed, with bunting'],
  ['img/playhouse-door.webp', 'Close-up of a blue playhouse door with a lamp, a picket fence and a wooden step'],
  ['img/signpost.webp', 'The garden signpost pointing to Texas, the Secret Garden, the Outhouses and the Barn'],
  ['img/hero.webp', 'The hall set for a wedding with long tables, Tiffany chairs, flowers and fairy lights']
]);
var lb = $('#lb'), lbImg = $('#lb-img'), lbCap = $('#lb-cap'), lbI = $('#lb-i'), lbAt = 0, lbFrom = null;
function showLB(i) { lbAt = (i + LB.length) % LB.length; lbImg.src = LB[lbAt][0]; lbImg.alt = LB[lbAt][1]; lbCap.textContent = LB[lbAt][1]; lbI.textContent = (lbAt + 1) + ' / ' + LB.length; }
function openLB(i) { lbFrom = D.activeElement; showLB(i); if (lb.showModal) lb.showModal(); else lb.setAttribute('open', ''); }
function closeLB() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
lb.addEventListener('close', function () { if (lbFrom && lbFrom.focus) lbFrom.focus({ preventScroll: true }); });
$$('[data-lb]').forEach(function (b) { b.addEventListener('click', function () { openLB(+b.dataset.lb); }); });
$$('[data-lbs]').forEach(function (b) { b.addEventListener('click', function () { showLB(lbAt + +b.dataset.lbs); }); });
$('[data-lbx]').addEventListener('click', closeLB);
lb.addEventListener('click', function (e) { if (e.target === lb) closeLB(); });
lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') showLB(lbAt + 1); if (e.key === 'ArrowLeft') showLB(lbAt - 1); });
var sx0 = null;
lbImg.addEventListener('pointerdown', function (e) { sx0 = e.clientX; });
lbImg.addEventListener('pointerup', function (e) { if (sx0 === null) return; var dx = e.clientX - sx0; sx0 = null; if (Math.abs(dx) > 50) showLB(lbAt + (dx < 0 ? 1 : -1)); });

/* =========================================================
   VISIT: today's hours, map on tap
   ========================================================= */
var dayName = new Intl.DateTimeFormat('en-ZA', { weekday: 'long', timeZone: 'Africa/Johannesburg' }).format(new Date());
$$('.hours tr').forEach(function (tr) { if (tr.querySelector('th').textContent === dayName) tr.classList.add('today'); });
$('.map-load').addEventListener('click', function () {
  var f = D.createElement('iframe');
  f.title = 'Map: The Barn, 7 Vaal Drive, Mantervrede AH, Vanderbijlpark';
  f.src = 'https://maps.google.com/maps?q=-26.7231622,27.8166115&z=15&output=embed';
  f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
  this.replaceWith(f);
});
})();
