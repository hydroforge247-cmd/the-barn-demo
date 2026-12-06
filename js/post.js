/* The signpost: The Barn's garden fingerpost rebuilt in three.js, one arm per kind of event.
   Drag to turn, tap an arm to choose; renders only while something moves and only on screen. */
import * as THREE from 'three';

const stage = document.querySelector('.post-stage');
const cv = document.querySelector('.post-gl');
const ready = () => window.dispatchEvent(new Event('barn:post-ready'));
const PHONE = 760;

function init() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { console.warn('signpost: no WebGL', e); ready(); return; }
  const phone = () => innerWidth <= PHONE;
  const low = document.documentElement.dataset.tier === 'low';
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !low;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const maxTex = renderer.capabilities.maxTextureSize;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 60);

  // ---------- light ----------
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x6b5340, 1.15);
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4);
  sun.position.set(-4, 7, 5); sun.castShadow = !low;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -3; sun.shadow.camera.right = 3; sun.shadow.camera.top = 5; sun.shadow.camera.bottom = -1;
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 4;
  const lamp = new THREE.PointLight(0xffb060, 0, 7, 1.6); lamp.position.set(1.2, 4.6, 1.6);
  const rim = new THREE.DirectionalLight(0xffd9a8, .6); rim.position.set(4, 3, -4);
  scene.add(hemi, sun, lamp, rim);

  // ---------- textures drawn in code ----------
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  function woodCanvas(w, h, base, along) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < (along ? h * .9 : w * .9); i++) {
      const p = rnd() * (along ? h : w), a = .03 + rnd() * .09;
      x.strokeStyle = rnd() > .45 ? `rgba(20,10,4,${a})` : `rgba(255,235,210,${a * .7})`;
      x.lineWidth = .6 + rnd() * 1.8; x.beginPath();
      if (along) { x.moveTo(0, p); for (let u = 0; u <= w; u += 24) x.lineTo(u, p + Math.sin(u * .01 + i) * 1.6); }
      else { x.moveTo(p, 0); for (let u = 0; u <= h; u += 24) x.lineTo(p + Math.sin(u * .012 + i) * 1.4, u); }
      x.stroke();
    }
    for (let k = 0; k < 5; k++) { // weathering: pale bleached patches and dark checks
      const px = rnd() * w, py = rnd() * h, r = 10 + rnd() * 40, g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, rnd() > .5 ? 'rgba(210,200,185,.18)' : 'rgba(25,15,8,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
    return c;
  }
  function tex(c, rep) {
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return t;
  }
  // weathered garden timber, painted per pixel by the same painter as the barn doors (js/barnwood.js)
  const BP = window.BarnPaint;
  const WEATHER = { d: [52, 40, 31], l: [150, 126, 100], g: [168, 160, 150], wx: .42 };
  function painted(w, h, k, horiz, seed, tint) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    if (BP) BP.board(x, 0, 0, w, h, k, horiz, WEATHER, seed); else { x.fillStyle = '#6d5644'; x.fillRect(0, 0, w, h); }
    if (tint) { x.globalCompositeOperation = 'multiply'; x.globalAlpha = .38; x.fillStyle = tint; x.fillRect(0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    for (let i = 0; i < 40; i++) { // checks (drying cracks) along the grain
      const cx = rnd() * w, cy = rnd() * h, len = (horiz ? w : h) * (.03 + rnd() * .08);
      x.strokeStyle = 'rgba(15,8,3,' + (.25 + rnd() * .35) + ')'; x.lineWidth = .6 + rnd() * .9; x.beginPath();
      if (horiz) { x.moveTo(cx, cy); x.quadraticCurveTo(cx + len / 2, cy + (rnd() - .5) * 2, cx + len, cy + (rnd() - .5) * 2); }
      else { x.moveTo(cx, cy); x.quadraticCurveTo(cx + (rnd() - .5) * 2, cy + len / 2, cx + (rnd() - .5) * 2, cy + len); }
      x.stroke();
    }
    return c;
  }
  const poleCanvas = painted(256, Math.min(2048, maxTex), 6, false, 61);
  const poleTex = tex(poleCanvas, true); poleTex.repeat.set(.24, 1);
  const poleBump = tex(poleCanvas, true); poleBump.colorSpace = THREE.NoColorSpace; poleBump.repeat.set(.24, 1);
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2624, metalness: .75, roughness: .48 });
  const zinc = new THREE.MeshStandardMaterial({ color: 0x8d8a84, metalness: .8, roughness: .42 });
  const BOARD_COLS = ['#6a4c35', '#5c4230', '#73563d', '#543d2d', '#6d4f39', '#604533', '#765940', '#583f2f', '#694b34', '#614636'];

  // ---------- the post ----------
  const post = new THREE.Group(); scene.add(post);
  const poleMat = new THREE.MeshStandardMaterial({ map: poleTex, bumpMap: poleBump, bumpScale: 1.6, roughness: .9, metalness: 0 });
  const pole = new THREE.Mesh(new THREE.BoxGeometry(.17, 4.5, .17), poleMat); // a sawn square post
  pole.position.y = 2.25; pole.castShadow = pole.receiveShadow = true; post.add(pole);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.15, .13, 4), zinc); cap.rotation.y = Math.PI / 4; cap.position.y = 4.565; cap.castShadow = true; post.add(cap);
  const capBase = new THREE.Mesh(new THREE.BoxGeometry(.2, .025, .2), zinc); capBase.position.y = 4.505; post.add(capBase);
  const boltGeo = new THREE.CylinderGeometry(.013, .013, .012, 10);

  const names = window.BARN_EVENTS || ['Weddings'];
  const L = 1.45, Hb = .27, depth = .045;
  const shape = new THREE.Shape();
  shape.moveTo(-.12, -Hb / 2); shape.lineTo(L - .2, -Hb / 2); shape.lineTo(L, 0); shape.lineTo(L - .2, Hb / 2); shape.lineTo(-.12, Hb / 2); shape.closePath();
  const boardGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 2, curveSegments: 2 });
  boardGeo.translate(0, 0, -depth / 2);
  const YAW = [0.15, 2.5, 4.4, 1.25, 3.55, 5.45, .7, 2.95, 4.95, 1.85];
  const arms = [], hit = [];
  const textGeo = new THREE.PlaneGeometry(L * .82, Hb * .86);

  function label(txt) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d');
    let fs = 118; x.font = `700 ${fs}px Cinzel, Georgia, serif`;
    while (x.measureText(txt.toUpperCase()).width > 960 && fs > 40) { fs -= 4; x.font = `700 ${fs}px Cinzel, Georgia, serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fbf3e4'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 6;
    x.fillText(txt.toUpperCase(), 512, 106);
    x.globalCompositeOperation = 'destination-out'; // chipped, sun-worn paint
    x.shadowBlur = 0; for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(0,0,0,${.2 + rnd() * .6})`; x.beginPath(); x.arc(rnd() * 1024, rnd() * 200, .6 + rnd() * 2.6, 0, 7); x.fill(); }
    const t = tex(c); return t;
  }
  names.forEach((name, i) => {
    const arm = new THREE.Group();
    const wc = painted(512, 96, 3.5, true, 70 + i * 3, BOARD_COLS[i % BOARD_COLS.length]);
    const wt = tex(wc), wb = tex(wc); wb.colorSpace = THREE.NoColorSpace; wb.repeat.set(1 / (L + .12), 1 / Hb); wb.offset.set(.12 / (L + .12), .5);
    wt.repeat.set(1 / (L + .12), 1 / Hb); wt.offset.set(.12 / (L + .12), .5);
    const mat = new THREE.MeshStandardMaterial({ map: wt, bumpMap: wb, bumpScale: 1.2, roughness: .9 });
    const board = new THREE.Mesh(boardGeo, mat); board.castShadow = board.receiveShadow = true; board.userData.i = i;
    const lt = label(name), lm = new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const f = new THREE.Mesh(textGeo, lm); f.position.set(L * .43, 0, depth / 2 + .011);
    const b = new THREE.Mesh(textGeo, lm); b.position.set(L * .43, 0, -depth / 2 - .011); b.rotation.y = Math.PI;
    // iron: a band round the post, a strap over the arm's root, two carriage bolts each side
    const band = new THREE.Mesh(new THREE.BoxGeometry(.19, .05, .19), iron); band.castShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(.2, Hb * .62, depth + .014), iron); strap.position.set(.16, 0, 0); strap.castShadow = true;
    arm.add(board, f, b, strap); band.position.y = 4.15 - i * .36; post.add(band); // the band follows the square post, not the arm
    [-1, 1].forEach(side => [.11, .21].forEach(bx => { const bt = new THREE.Mesh(boltGeo, iron); bt.rotation.x = Math.PI / 2; bt.position.set(bx, 0, side * (depth / 2 + .012)); arm.add(bt); }));
    arm.position.y = 4.15 - i * .36; arm.rotation.y = YAW[i];
    arm.userData = { i, yaw: YAW[i], tilt: 0, tv: 0 };
    post.add(arm); arms.push(arm); hit.push(board);
  });

  // ground: soft contact shadow + shadow catcher
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d');
  const gg = gx.createRadialGradient(128, 128, 0, 128, 128, 128); gg.addColorStop(0, 'rgba(40,25,12,.55)'); gg.addColorStop(.25, 'rgba(40,25,12,.22)'); gg.addColorStop(1, 'rgba(40,25,12,0)');
  gx.fillStyle = gg; gx.fillRect(0, 0, 256, 256);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: tex(gc), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = .002; scene.add(contact);
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.ShadowMaterial({ opacity: .2 }));
  catcher.rotation.x = -Math.PI / 2; catcher.receiveShadow = true; scene.add(catcher);

  // ---------- size & camera framing ----------
  let W = 1, H = 1;
  function size() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (w === W && h === H) return; W = w; H = h;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone() ? 2 : 1.5) * (low ? .75 : 1));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const needH = 5.1, needW = 3.6, vfov = THREE.MathUtils.degToRad(camera.fov);
    const dH = needH / 2 / Math.tan(vfov / 2), dW = needW / 2 / Math.tan(vfov / 2) / camera.aspect;
    const d = Math.max(dH, dW) * 1.04;
    camera.position.set(0, 2.55 + d * .12, d); camera.lookAt(0, 2.3, 0);
    camera.updateProjectionMatrix(); dirty = true;
  }

  // ---------- motion state ----------
  let lastRotV = 0, rot = -.35 - YAW[0], rotV = 0, target = rot, dragging = false, dirty = true, visible = false, selected = 0, settleSel = false;
  const POINT = -.35; // the chosen arm points right, angled toward the viewer
  function aim(i) { let t = POINT - YAW[i]; const d = ((t - rot) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI; target = rot + d; }
  function choose(i, from) {
    selected = i; aim(i); arms[i].userData.tv += 2.6; dirty = true; wake();
    if (from === 'post' && window.barnSelect) window.barnSelect(i, 'post');
  }
  window.addEventListener('barn:event', e => { if (e.detail.i !== selected || Math.abs(target - rot) > .01) choose(e.detail.i, 'page'); });
  window.addEventListener('barn:theme', () => { dirty = true; wake(); });

  // drag to turn (horizontal only; vertical swipes still scroll the page)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let px0 = 0, py0 = 0, lastX = 0, lastT = 0, moved = 0, active = null;
  cv.addEventListener('pointerdown', e => { active = e.pointerId; px0 = lastX = e.clientX; py0 = e.clientY; lastT = performance.now(); moved = 0; dragging = false; });
  cv.addEventListener('pointermove', e => {
    if (active !== e.pointerId) return;
    const dx = e.clientX - lastX, now = performance.now();
    if (!dragging && Math.abs(e.clientX - px0) > 8 && Math.abs(e.clientX - px0) > Math.abs(e.clientY - py0)) { dragging = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} stage.classList.add('turned'); }
    if (dragging) { const a = dx / Math.max(260, W) * Math.PI * 1.6; rot += a; target = rot; rotV = rotV * .5 + .5 * Math.max(-9, Math.min(9, a / Math.max(.016, (now - lastT) / 1000))); moved += Math.abs(dx); wake(); }
    lastX = e.clientX; lastT = now;
  });
  const up = e => {
    if (active !== e.pointerId) return; active = null;
    if (!dragging && Math.hypot(e.clientX - px0, e.clientY - py0) < 8) { // a tap: which arm?
      const r = cv.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(hit, false)[0];
      if (h) choose(h.object.userData.i, 'post');
    } else if (dragging) settleSel = true;
    dragging = false;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  // ---------- loop: only while visible and only while something moves ----------
  let running = false, last = performance.now(), nightNow = -1;
  function wake() { if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    size();
    let moving = false;
    if (!dragging) {
      if (settleSel) { // coast, then settle on the arm nearest the pointing direction
        rot += rotV * dt; rotV *= Math.pow(.1, dt); // a heavy post glides on
        if (Math.abs(rotV) < .6) {
          settleSel = false; let best = 0, bd = 9;
          arms.forEach((a, i) => { const d = Math.abs(((POINT - YAW[i] - rot) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI); if (d < bd) { bd = d; best = i; } });
          choose(best, 'post');
        }
        moving = true;
      } else {
        const k = 13, c = 2 * Math.sqrt(k) * .86; // weight: slower to start, settles without a bounce
        rotV += ((target - rot) * k - rotV * c) * dt; rot += rotV * dt;
        if (Math.abs(target - rot) > .0005 || Math.abs(rotV) > .0005) moving = true;
      }
    } else moving = true;
    post.rotation.y = rot;
    const acc = dt > 0 ? (rotV - lastRotV) / dt : 0; lastRotV = rotV;
    arms.forEach((a, i) => { // arms swing on their bolts: the touched one, and all of them a little as the post speeds up or slows
      const u = a.userData; u.tv += (-u.tilt * 60 - u.tv * 3.2 - Math.max(-30, Math.min(30, acc)) * (.05 + i * .004)) * dt; u.tilt += u.tv * dt;
      a.rotation.z = u.tilt * .12; a.rotation.x = u.tilt * .03; if (Math.abs(u.tilt) > .0005 || Math.abs(u.tv) > .0005) moving = true;
    });
    const n = window.barnNight ? window.barnNight() : 0;
    if (Math.abs(n - nightNow) > .001) {
      nightNow = n; moving = true;
      hemi.intensity = 1.15 - .8 * n; hemi.color.setHex(0xfff4e6).lerp(new THREE.Color(0x6f7fa8), n);
      sun.intensity = 2.4 * (1 - n) + .15; lamp.intensity = 9 * n; rim.intensity = .6 + .8 * n;
      renderer.toneMappingExposure = 1.05 + .15 * n;
    }
    if (moving || dirty) { renderer.render(scene, camera); dirty = false; }
    if ((moving || dirty) && visible) requestAnimationFrame(tick); else running = false;
  }

  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) { dirty = true; wake(); } }, { rootMargin: '150% 0px' }).observe(stage);
  new ResizeObserver(() => { dirty = true; wake(); }).observe(cv);

  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stage.classList.remove('live'); }, false);
  cv.addEventListener('webglcontextrestored', () => { stage.classList.add('live'); dirty = true; wake(); }, false);

  size();
  try { renderer.compile(scene, camera); } catch (e) {}
  renderer.render(scene, camera);
  stage.classList.add('live');
  ready();
}

const fontReady = document.fonts ? Promise.race([document.fonts.load('700 64px Cinzel'), new Promise(r => setTimeout(r, 3000))]) : Promise.resolve();
fontReady.then(() => { try { init(); } catch (e) { console.warn('signpost failed', e); ready(); } });
