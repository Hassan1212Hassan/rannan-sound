/* tour360.html?path=N : stand in the middle and turn around. The stations of paths[].activity.stations stand in a
   circle around the viewer; the camera never moves, the viewer only looks around (drag, or turn the phone).
   A-Frame cannot draw Arabic text, so station badges are drawn on a canvas, and every question is an HTML dialog.
   No WebGL (or the libraries do not load): the same stations as HTML cards. ?flat=1 forces that view. */
(function () {
  "use strict";
  var U = window.UI, S = U.data, $ = U.$, ID = S.identity || {}, C = U.C, col = U.color;
  var AFRAME_URLS = [
    "https://cdn.jsdelivr.net/npm/aframe@1.6.0/dist/aframe-v1.6.0.min.js",
    "https://aframe.io/releases/1.6.0/aframe.min.js"
  ];
  var ENV_URL = "https://cdn.jsdelivr.net/npm/aframe-environment-component@1.5.0/dist/aframe-environment-component.min.js";
  var RADIUS = 5, EYE = 1.6;
  var HEAD = '"' + ((ID.fonts && ID.fonts.heading) || "IBM Plex Sans Arabic") + '", "Segoe UI", Tahoma, sans-serif';
  var LET = ["أ", "ب", "ج", "د"];

  var n = parseInt(U.param("path"), 10);
  var paths = S.paths || [];
  var P = paths.filter(function (p) { return p.n === n && p.activity && p.activity.stations; })[0]
       || (isNaN(n) ? paths.filter(function (p) { return p.activity && p.activity.stations; })[0] : null);
  U.muteButton($("mute"));
  if (!P) { $("intro").hidden = true; $("missing").hidden = false; document.body.classList.add("is-flat"); return; }
  var A = P.activity, ST = A.stations, total = ST.length;
  var state = { done: ST.map(function () { return false; }), firstTry: 0, tried: ST.map(function () { return false; }), mode: null, open: -1 };
  window.TOUR = state; // for testing in the browser console
  document.title = A.title + " · " + (ID.book_title || "");

  /* angle of station k: the first straight ahead, the next ones to the left (the reading direction of Arabic) */
  function angle(k) { return -k * (2 * Math.PI / total); }

  /* ---------- intro ---------- */
  var EMO = ID.emoji || "⭐";
  $("i-emoji").textContent = EMO; $("f-emoji").textContent = EMO;
  $("i-kicker").textContent = U.pathLabel(P) + " · " + P.name;
  $("i-title").textContent = A.title; $("f-title").textContent = A.title;
  $("f-kicker").textContent = U.pathLabel(P) + " · " + P.name;
  $("i-lead").textContent = "أنت في وسط المكان، وحولك " + U.ar(total) + " محطات.";
  ["التفت حولك: اسحب الشاشة أو حرّك الجوال.", "اضغط على المحطة المضيئة لتفتح سؤالها.", "أجب عن المحطات كلها لتكمل الجولة."]
    .forEach(function (t) { $("i-how").appendChild(U.el("li", "", t)); });

  function webglOK() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); }
    catch (e) { return false; }
  }
  var want3d = U.param("flat") !== "1" && webglOK();
  var ready = null;
  if (want3d) { ready = loadLibs(); ready.catch(function () { /* handled when the tour starts */ }); }
  else flat("هذا الجهاز لا يعرض المشهد ثلاثي الأبعاد، فهذه المحطات نفسها في بطاقات.");

  $("go").addEventListener("click", function () {
    $("intro").hidden = true;
    // iPhone asks for motion permission only after a tap
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") DeviceOrientationEvent.requestPermission().catch(function () {});
    } catch (e) { /* no motion: drag still works */ }
    if (state.mode === "flat") { var first = document.querySelector(".st-card"); if (first) first.focus(); return; }
    $("loading").hidden = false;
    ready.then(build, function () { $("loading").hidden = true; flat("تعذّر تحميل المشهد ثلاثي الأبعاد، فهذه المحطات نفسها في بطاقات."); });
  });

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.crossOrigin = "anonymous";
      s.onload = res; s.onerror = function () { s.remove(); rej(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function loadLibs() {
    var p = loadScript(AFRAME_URLS[0]).catch(function () { return loadScript(AFRAME_URLS[1]); });
    return p.then(function () { return loadScript(ENV_URL).catch(function () { return null; }); })
      .then(function () { return document.fonts && document.fonts.load ? Promise.race([document.fonts.load("700 46px " + HEAD), new Promise(function (r) { setTimeout(r, 2500); })]) : null; });
  }

  /* ---------- the badge of a station, drawn on a canvas ---------- */
  function badge(k) {
    var cv = document.createElement("canvas"); cv.width = cv.height = 512;
    var g = cv.getContext("2d"), done = state.done[k], ring = done ? C.ok : C.accent2;
    g.clearRect(0, 0, 512, 512);
    var halo = g.createRadialGradient(256, 256, 170, 256, 256, 256);
    halo.addColorStop(0, col.rgba(ring, 0.45)); halo.addColorStop(1, col.rgba(ring, 0));
    g.fillStyle = halo; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
    g.fillStyle = C.surface; g.beginPath(); g.arc(256, 256, 200, 0, 7); g.fill();
    g.lineWidth = 18; g.strokeStyle = ring; g.beginPath(); g.arc(256, 256, 200, 0, 7); g.stroke();
    g.textAlign = "center"; g.textBaseline = "middle";
    g.font = '150px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.fillText(ST[k].emoji || EMO, 256, 222);
    g.direction = "rtl"; g.fillStyle = col.ensure(C.ink, C.surface, 7);
    var fs = 46, title = ST[k].title || "";
    do { g.font = "700 " + fs + "px " + HEAD; fs -= 2; } while (g.measureText(title).width > 330 && fs > 24);
    g.fillText(title, 256, 345);
    // number (or a tick when done) at the top
    g.direction = "ltr";
    var dotc = done ? C.ok : C.accent2;
    g.fillStyle = dotc; g.beginPath(); g.arc(256, 62, 46, 0, 7); g.fill();
    g.lineWidth = 8; g.strokeStyle = C.surface; g.stroke();
    var onRing = col.contrast(C.surface, dotc) >= col.contrast(C.ink, dotc) ? C.surface : C.ink;
    if (done) {
      g.strokeStyle = onRing; g.lineWidth = 12; g.lineCap = "round"; g.lineJoin = "round";
      g.beginPath(); g.moveTo(232, 64); g.lineTo(250, 82); g.lineTo(282, 46); g.stroke();
    } else {
      g.fillStyle = onRing; g.font = "700 50px " + HEAD; g.fillText(U.ar(k + 1), 256, 66);
    }
    return cv;
  }

  /* ---------- the 3D scene ---------- */
  var scene = null, cam = null, marks = [], dragMoved = 0;
  function envAttr() {
    if (A.environment) return A.environment;
    // a bright daytime scene: real daylight sky, soft hills and trees tinted with the brand colours
    return [
      "preset: default", "seed: 7", "skyType: atmosphere", "sunPosition: 0.35 1 -0.55",
      "horizonColor: " + col.mix(C.bg, "#ffffff", 0.3), "lighting: distant", "lightPosition: 0.35 1 -0.55",
      "shadow: false", "fog: 0.12", "flatShading: true",
      "ground: hills", "groundYScale: 2.5", "groundTexture: walkernoise",
      "groundColor: " + col.mix(C.accent, "#000000", 0.18), "groundColor2: " + col.mix(C.accent, "#ffffff", 0.12),
      "dressing: trees", "dressingAmount: 40", "dressingColor: " + col.mix(C.accent, "#000000", 0.3),
      "dressingScale: 1.2", "dressingVariance: 1 2 1", "grid: none", "playArea: 6"
    ].join("; ");
  }
  function build() {
    registerBadge();
    var host = $("scene-host");
    scene = document.createElement("a-scene");
    scene.setAttribute("renderer", "antialias: true; colorManagement: true");
    scene.setAttribute("vr-mode-ui", "enabled: false");
    scene.setAttribute("loading-screen", "enabled: false");
    scene.setAttribute("device-orientation-permission-ui", "enabled: false");
    scene.setAttribute("cursor", "rayOrigin: mouse; fuse: false");
    scene.setAttribute("raycaster", "objects: .hit; far: 40");
    scene.setAttribute("background", "color: " + C.bg);
    if (A.environment === "lab") {
      buildLab(scene);
    } else if (AFRAME.components.environment) {
      var env = document.createElement("a-entity"); env.setAttribute("environment", envAttr()); scene.appendChild(env);
    } else {
      var light = document.createElement("a-entity"); light.setAttribute("light", "type: hemisphere; color: #ffffff; groundColor: " + C.bg); scene.appendChild(light);
      var floor = document.createElement("a-circle"); floor.setAttribute("radius", "40"); floor.setAttribute("rotation", "-90 0 0");
      floor.setAttribute("color", col.mix(C.bg, C.ok, 0.4)); scene.appendChild(floor);
    }
    cam = document.createElement("a-entity");
    cam.setAttribute("camera", "fov: 70");
    cam.setAttribute("look-controls", "reverseMouseDrag: false; touchEnabled: true; magicWindowTrackingEnabled: true; pointerLockEnabled: false");
    cam.setAttribute("position", "0 " + EYE + " 0");
    scene.appendChild(cam);
    var calm = U.reduced();
    var LAB = A.environment === "lab";
    ST.forEach(function (s, k) {
      var a = angle(k), root = document.createElement("a-entity"), R = LAB ? 4.1 : RADIUS, Y = LAB ? 2.08 : EYE;
      root.setAttribute("position", (R * Math.sin(a)).toFixed(3) + " " + Y + " " + (-R * Math.cos(a)).toFixed(3));
      root.setAttribute("rotation", "0 " + (-a * 180 / Math.PI).toFixed(2) + " 0");
      if (LAB) labStation(scene, k, a);
      var face = document.createElement("a-entity");
      face.className = "hit"; face.setAttribute("station-badge", "k: " + k);
      if (!calm) face.setAttribute("animation__float", "property: position; from: 0 -0.06 0; to: 0 0.06 0; dir: alternate; loop: true; dur: " + (1600 + k * 170) + "; easing: easeInOutSine");
      root.appendChild(face);
      if (LAB) face.setAttribute("scale", "0.7 0.7 0.7");
      var beam = document.createElement("a-cylinder");
      beam.setAttribute("radius", "0.025"); beam.setAttribute("height", EYE - 0.7); beam.setAttribute("position", "0 " + (-(EYE - 0.7) / 2 - 0.7) + " 0");
      beam.setAttribute("material", "shader: flat; transparent: true; opacity: 0.55; color: " + C.accent2);
      if (!LAB) root.appendChild(beam);
      var pad = document.createElement("a-ring");
      pad.setAttribute("radius-inner", "0.35"); pad.setAttribute("radius-outer", "0.5"); pad.setAttribute("rotation", "-90 0 0");
      pad.setAttribute("position", LAB ? "0 " + (-Y + 0.03) + " 0.85" : "0 " + (-EYE + 0.03) + " 0");
      pad.setAttribute("material", "shader: flat; transparent: true; opacity: 0.8; color: " + C.accent2);
      if (!calm) pad.setAttribute("animation__pulse", "property: scale; from: 0.8 0.8 0.8; to: 1.25 1.25 1.25; dir: alternate; loop: true; dur: 1100; easing: easeInOutSine");
      root.appendChild(pad);
      face.addEventListener("click", function () { if (dragMoved < 12) openStation(k); });
      face.addEventListener("mouseenter", function () { face.object3D.scale.set(1.12, 1.12, 1.12); scene.canvas && (scene.canvas.style.cursor = "pointer"); });
      face.addEventListener("mouseleave", function () { face.object3D.scale.set(1, 1, 1); scene.canvas && (scene.canvas.style.cursor = ""); });
      marks.push({ root: root, face: face, beam: beam, pad: pad });
      scene.appendChild(root);
    });
    host.appendChild(scene);
    scene.addEventListener("loaded", function () {
      $("loading").hidden = true;
      state.mode = "3d";
      $("radar").hidden = false; $("dock").hidden = false; $("hint").hidden = false;
      setTimeout(function () { $("hint").hidden = true; }, 7000);
      var cv = scene.canvas, sx = 0, sy = 0;
      cv.addEventListener("pointerdown", function (e) { sx = e.clientX; sy = e.clientY; dragMoved = 0; });
      cv.addEventListener("pointermove", function (e) { if (e.buttons || e.pointerType === "touch") dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - sx, e.clientY - sy)); });
      dock(); radarLoop();
    });
    update();
  }
  /* ---------- a furnished science lab (environment: "lab") ---------- */
  var cvN = 0;
  function canvasTex(w, h, draw) {
    var cv = document.createElement("canvas"); cv.width = w; cv.height = h; cv.id = "labcv" + (cvN++);
    draw(cv.getContext("2d"), w, h); cv.style.display = "none"; document.body.appendChild(cv); return "#" + cv.id;
  }
  function ent(parent, tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    parent.appendChild(e); return e;
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function dotsBox(g, x, y, w, h, kind, color) {
    // particles of a solid (packed grid), a liquid (close, uneven) or a gas (far apart)
    g.fillStyle = color;
    var n = kind === "solid" ? 0 : kind === "liquid" ? 1 : 2, r = 13;
    if (n === 0) { for (var i = 0; i < 5; i++) for (var j = 0; j < 4; j++) { g.beginPath(); g.arc(x + 22 + i * 28, y + h - 18 - j * 28, r, 0, 7); g.fill(); } }
    else if (n === 1) { var pts = [[20,18],[46,20],[74,16],[102,22],[130,18],[32,44],[60,46],[88,42],[116,46],[22,70],[50,72],[80,68],[110,72],[136,70]];
      pts.forEach(function (p) { g.beginPath(); g.arc(x + p[0], y + h - p[1], r, 0, 7); g.fill(); }); }
    else { [[24,30],[90,24],[140,60],[50,96],[118,120],[30,150],[96,160],[140,170]].forEach(function (p) { g.beginPath(); g.arc(x + p[0], y + p[1], r, 0, 7); g.fill(); }); }
    g.lineWidth = 5; g.strokeStyle = "#33415c"; rr(g, x, y, w, h, 10); g.stroke();
  }
  function poster(title, draw) {
    return canvasTex(512, 680, function (g, w, h) {
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
      g.fillStyle = C.accent; g.fillRect(0, 0, w, 110);
      g.fillStyle = "#ffffff"; g.font = "700 48px " + HEAD; g.textAlign = "center"; g.direction = "rtl"; g.textBaseline = "middle";
      g.fillText(title, w / 2, 58);
      draw(g, w, h);
      g.lineWidth = 14; g.strokeStyle = C.accent2; g.strokeRect(7, 7, w - 14, h - 14);
    });
  }
  function label(g, t, x, y, size, color) { g.fillStyle = color || "#1b2a44"; g.font = "700 " + (size || 34) + "px " + HEAD; g.textAlign = "center"; g.direction = "rtl"; g.textBaseline = "middle"; g.fillText(t, x, y); }

  function buildLab(scene) {
    var HW = 7.5, HH = 4.2, room = ent(scene, "a-entity", {});
    ent(scene, "a-entity", { light: "type: ambient; intensity: 0.55; color: #ffffff" });
    ent(scene, "a-entity", { light: "type: directional; intensity: 0.55; color: #fff6e8", position: "2 6 3" });
    ent(scene, "a-entity", { light: "type: point; intensity: 0.5; distance: 16; color: #ffffff", position: "0 3.9 0" });
    var floorT = canvasTex(512, 512, function (g, w) {
      g.fillStyle = "#dfe6ee"; g.fillRect(0, 0, w, w);
      for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#e9eef4" : "#d4dde8"; g.fillRect(i * 128 + 3, j * 128 + 3, 122, 122); }
    });
    ent(room, "a-plane", { width: HW * 2, height: HW * 2, rotation: "-90 0 0", material: "src: " + floorT + "; repeat: 7 7; roughness: 0.9" });
    var rugT = canvasTex(512, 512, function (g, w) {
      g.fillStyle = C.accent; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(256, 256, 205, 0, 7); g.fill();
      g.fillStyle = C.accent2; g.beginPath(); g.arc(256, 256, 160, 0, 7); g.fill();
      label(g, "مختبر الجسيمات", 256, 256, 44, "#ffffff");
    });
    ent(room, "a-circle", { radius: 1.6, rotation: "-90 0 0", position: "0 0.01 0", material: "src: " + rugT + "; transparent: true" });
    var wallT = canvasTex(1024, 512, function (g, w, h) {
      g.fillStyle = "#e3edf8"; g.fillRect(0, 0, w, h);
      g.fillStyle = col.mix(C.accent, "#ffffff", 0.15); g.fillRect(0, h * 0.68, w, h * 0.32);
      g.fillStyle = "#ffffff"; g.fillRect(0, h * 0.665, w, 10);
      g.fillStyle = "#c9d4e2"; g.fillRect(0, h - 14, w, 14);
    });
    [[0, HH / 2, -HW, 0], [0, HH / 2, HW, 180], [-HW, HH / 2, 0, 90], [HW, HH / 2, 0, -90]].forEach(function (p) {
      ent(room, "a-plane", { width: HW * 2, height: HH, position: p[0] + " " + p[1] + " " + p[2], rotation: "0 " + p[3] + " 0", material: "src: " + wallT + "; repeat: 3 1; roughness: 1" });
    });
    ent(room, "a-plane", { width: HW * 2, height: HW * 2, rotation: "90 0 0", position: "0 " + HH + " 0", material: "color: #f7f9fc; roughness: 1" });
    [-4, 0, 4].forEach(function (x) { [-4, 0, 4].forEach(function (z) {
      ent(room, "a-plane", { width: 1.6, height: 0.6, rotation: "90 0 0", position: x + " " + (HH - 0.01) + " " + z, material: "shader: flat; color: #ffffff" });
    }); });
    // windows with sky
    var winT = canvasTex(512, 512, function (g, w) {
      var sky = g.createLinearGradient(0, 0, 0, w); sky.addColorStop(0, "#7fb6f0"); sky.addColorStop(1, "#d8ecff");
      g.fillStyle = sky; g.fillRect(0, 0, w, w);
      g.fillStyle = "#ffffff"; [[120, 140, 50], [170, 130, 60], [220, 145, 45], [360, 250, 45], [405, 240, 55]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, 7); g.fill(); });
      g.fillStyle = "#8fc27a"; g.fillRect(0, 420, w, 92);
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, 22); g.fillRect(0, w - 22, w, 22); g.fillRect(0, 0, 22, w); g.fillRect(w - 22, 0, 22, w); g.fillRect(w / 2 - 9, 0, 18, w); g.fillRect(0, w / 2 - 9, w, 18);
    });
    [["-4.2 2.3 " + (-HW + 0.02), "0 0 0"], ["4.2 2.3 " + (-HW + 0.02), "0 0 0"], [(HW - 0.02) + " 2.3 2.6", "0 -90 0"], [(HW - 0.02) + " 2.3 -4.6", "0 -90 0"]].forEach(function (p) {
      ent(room, "a-plane", { width: 1.9, height: 1.7, position: p[0], rotation: p[1], material: "shader: flat; src: " + winT });
    });
    // big sign over the front wall
    var signT = canvasTex(1024, 200, function (g, w, h) {
      g.fillStyle = C.accent; rr(g, 0, 0, w, h, 40); g.fill();
      label(g, "🔬  مختبر الجسيمات", w / 2, h / 2 + 4, 84, "#ffffff");
    });
    ent(room, "a-plane", { width: 3.1, height: 0.6, position: "0 3.86 " + (-HW + 0.03), material: "shader: flat; transparent: true; src: " + signT });
    // posters
    var pStates = poster("حالات المادة", function (g) {
      dotsBox(g, 30, 150, 140, 140, "solid", "#7b8794"); label(g, "صلب", 100, 320);
      dotsBox(g, 186, 150, 140, 140, "liquid", "#2f80ed"); label(g, "سائل", 256, 320);
      dotsBox(g, 342, 150, 140, 200, "gas", "#ff8a3d"); label(g, "غاز", 412, 380);
      label(g, "جسيمات متراصّة", 256, 450, 30, "#33415c"); label(g, "جسيمات متقاربة تنزلق", 256, 500, 30, "#33415c"); label(g, "جسيمات متباعدة حرّة", 256, 550, 30, "#33415c");
    });
    var pSound = poster("الصوت يحتاج إلى وسط", function (g) {
      label(g, "🔔", 120, 240, 110); label(g, "👂", 400, 240, 110);
      g.strokeStyle = C.accent2; g.lineWidth = 9; for (var i = 0; i < 4; i++) { g.beginPath(); g.arc(150 + i * 55, 240, 40, -0.8, 0.8); g.stroke(); }
      label(g, "الحديد ← الماء ← الهواء", 256, 400, 36); label(g, "الأسرع ............ الأبطأ", 256, 450, 30, "#56637a");
      label(g, "🚀 الفضاء: لا صوت", 256, 560, 38, "#be2828");
    });
    var pRules = poster("قواعد المختبر", function (g) {
      ["🥽 أرتدي النظارة", "🤝 أعمل مع زميلي", "👀 ألاحظ بدقة", "✍️ أسجّل ملاحظاتي", "🧹 أرتّب مكاني"].forEach(function (t, i) { label(g, t, 256, 190 + i * 96, 40); });
    });
    [[pStates, (-HW + 0.03) + " 2.15 -4.6", "0 90 0"], [pSound, (HW - 0.03) + " 2.15 -0.9", "0 -90 0"], [pRules, "4.6 2.15 " + (HW - 0.03), "0 180 0"]].forEach(function (p) {
      ent(room, "a-plane", { width: 1.3, height: 1.73, position: p[1], rotation: p[2], material: "shader: flat; src: " + p[0] });
    });
    // whiteboard on the back wall
    var boardT = canvasTex(1024, 512, function (g, w, h) {
      g.fillStyle = "#fbfdff"; g.fillRect(0, 0, w, h); g.lineWidth = 22; g.strokeStyle = "#9aa7b8"; g.strokeRect(0, 0, w, h);
      label(g, "سؤال اليوم: كيف تتحرك الجسيمات؟", w / 2, 70, 50, C.accent);
      dotsBox(g, 90, 150, 160, 160, "solid", "#7b8794"); dotsBox(g, 430, 150, 160, 160, "liquid", "#2f80ed"); dotsBox(g, 770, 130, 170, 200, "gas", "#ff8a3d");
      label(g, "الحديد", 170, 360, 40); label(g, "الماء", 510, 360, 40); label(g, "الهواء", 855, 360, 40);
      label(g, "بين الجسيمات فراغ... وفي الفضاء لا جسيمات!", w / 2, 450, 40, "#be2828");
    });
    ent(room, "a-plane", { width: 4.4, height: 2.2, position: "0 2.1 " + (HW - 0.03), rotation: "0 180 0", material: "shader: flat; src: " + boardT });
    // door and clock
    ent(room, "a-box", { width: 1.2, height: 2.3, depth: 0.06, position: "-4.6 1.15 " + (HW - 0.04), color: "#a0704a" });
    ent(room, "a-sphere", { radius: 0.06, position: "-4.15 1.1 " + (HW - 0.1), color: "#f2c14e" });
    var clockT = canvasTex(256, 256, function (g) {
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.lineWidth = 12; g.strokeStyle = C.accent; g.stroke();
      g.strokeStyle = "#1b2a44"; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 50); g.stroke(); g.beginPath(); g.moveTo(128, 128); g.lineTo(185, 150); g.stroke();
      for (var i = 0; i < 12; i++) { var an = i * Math.PI / 6; g.fillStyle = "#1b2a44"; g.beginPath(); g.arc(128 + 98 * Math.sin(an), 128 - 98 * Math.cos(an), 6, 0, 7); g.fill(); }
    });
    ent(room, "a-circle", { radius: 0.35, position: "-2.9 3.35 " + (HW - 0.03), rotation: "0 180 0", material: "shader: flat; transparent: true; src: " + clockT });
    // shelves with glassware on the left wall
    var sh = ent(room, "a-entity", { position: (-HW + 0.3) + " 0 2.4", rotation: "0 90 0" });
    [0.9, 1.6, 2.3].forEach(function (y, row) {
      ent(sh, "a-box", { width: 2.6, height: 0.06, depth: 0.45, position: "0 " + y + " 0", color: "#c89b6d" });
      for (var i = 0; i < 6; i++) {
        var x = -1.1 + i * 0.44, c = ["#7fd1ff", "#ff9bb8", "#9be59b", "#ffd36b", "#c4a7ff", "#7fd1ff"][(i + row) % 6];
        if ((i + row) % 3 === 0) ent(sh, "a-sphere", { radius: 0.13, position: x + " " + (y + 0.16) + " 0", material: "color: " + c + "; opacity: 0.75; transparent: true; metalness: 0.1; roughness: 0.1" });
        else ent(sh, "a-cylinder", { radius: 0.08, height: 0.32, position: x + " " + (y + 0.19) + " 0", material: "color: " + c + "; opacity: 0.75; transparent: true; roughness: 0.1" });
      }
    });
    ent(sh, "a-box", { width: 0.06, height: 2.4, depth: 0.45, position: "-1.33 1.2 0", color: "#b08458" });
    ent(sh, "a-box", { width: 0.06, height: 2.4, depth: 0.45, position: "1.33 1.2 0", color: "#b08458" });
    // plants in the corners
    [[-6.6, -6.6], [6.6, -6.6], [6.6, 6.6]].forEach(function (p) {
      ent(room, "a-cylinder", { radius: 0.3, height: 0.55, position: p[0] + " 0.28 " + p[1], color: C.accent2 });
      [[0, 0.95, 0, 0.42], [0.2, 1.3, 0.1, 0.32], [-0.18, 1.25, -0.1, 0.3], [0, 1.6, 0, 0.25]].forEach(function (l) {
        ent(room, "a-sphere", { radius: l[3], position: (p[0] + l[0]) + " " + l[1] + " " + (p[1] + l[2]), color: "#3e9b57" });
      });
    });
  }

  /* the bench of station k with an object that shows its material */
  function labStation(scene, k, a) {
    var R = 4.1, g = ent(scene, "a-entity", { position: (R * Math.sin(a)).toFixed(3) + " 0 " + (-R * Math.cos(a)).toFixed(3), rotation: "0 " + (-a * 180 / Math.PI).toFixed(2) + " 0" });
    ent(g, "a-box", { width: 1.7, height: 0.9, depth: 0.8, position: "0 0.45 0", color: "#d6b48c" });
    ent(g, "a-box", { width: 1.8, height: 0.07, depth: 0.9, position: "0 0.93 0", color: "#2b3a55" });
    ent(g, "a-box", { width: 1.7, height: 0.12, depth: 0.02, position: "0 0.8 0.41", color: C.accent2 });
    var top = ent(g, "a-entity", { position: "0 0.97 0" }), calm = U.reduced();
    var key = ((ST[k].learn && ST[k].learn.demo && ST[k].learn.demo.type) || "") + "|" + (ST[k].emoji || "");
    if (ST[k].emoji === "🔩") {
      ent(top, "a-box", { width: 0.7, height: 0.3, depth: 0.4, position: "0 0.15 0", material: "color: #8a94a3; metalness: 0.8; roughness: 0.35" });
      ent(top, "a-cylinder", { radius: 0.06, height: 0.5, position: "0.5 0.25 0.1", material: "color: #b9c2cf; metalness: 0.9; roughness: 0.25" });
      ent(top, "a-cylinder", { radius: 0.12, height: 0.08, "segments-radial": 6, position: "0.5 0.52 0.1", material: "color: #b9c2cf; metalness: 0.9; roughness: 0.25" });
    } else if (ST[k].emoji === "🎈") {
      var b = ent(top, "a-sphere", { radius: 0.3, scale: "1 1.2 1", position: "0 0.95 0", material: "color: #e63946; roughness: 0.25; metalness: 0.05" });
      if (!calm) b.setAttribute("animation", "property: position; from: 0 0.92 0; to: 0 1.0 0; dir: alternate; loop: true; dur: 1800; easing: easeInOutSine");
      ent(top, "a-cone", { "radius-bottom": 0.05, "radius-top": 0.0, height: 0.08, position: "0 0.56 0", color: "#e63946" });
      ent(top, "a-cylinder", { radius: 0.006, height: 0.5, position: "0 0.3 0", color: "#555" });
      ent(top, "a-box", { width: 0.14, height: 0.08, depth: 0.14, position: "0 0.04 0", color: "#2b3a55" });
    } else if (ST[k].emoji === "🌸") {
      ent(top, "a-box", { width: 0.28, height: 0.36, depth: 0.16, position: "0 0.18 0", material: "color: #ff8fb8; opacity: 0.7; transparent: true; roughness: 0.05" });
      ent(top, "a-cylinder", { radius: 0.05, height: 0.1, position: "0 0.41 0", material: "color: #f2c14e; metalness: 0.8; roughness: 0.3" });
      for (var i = 0; i < 9; i++) {
        var d = ent(top, "a-sphere", { radius: 0.035, position: (0.1 + i * 0.07).toFixed(2) + " " + (0.5 + (i % 3) * 0.1).toFixed(2) + " 0", material: "color: #ff8fb8; opacity: 0.8; transparent: true" });
        if (!calm) d.setAttribute("animation", "property: position; to: " + (0.25 + i * 0.12).toFixed(2) + " " + (0.75 + (i % 3) * 0.18).toFixed(2) + " " + ((i % 2 ? 1 : -1) * 0.2) + "; dir: alternate; loop: true; dur: " + (1600 + i * 140) + "; easing: easeInOutSine");
      }
      ent(top, "a-cylinder", { radius: 0.05, height: 0.12, position: "-0.45 0.06 0", color: "#3e9b57" });
      ent(top, "a-sphere", { radius: 0.09, position: "-0.45 0.2 0", color: "#ff6fa3" });
    } else if (ST[k].emoji === "🧊") {
      ent(top, "a-cylinder", { radius: 0.38, height: 0.03, position: "0 0.015 0", material: "color: #ffffff; roughness: 0.2" });
      ent(top, "a-cylinder", { radius: 0.32, height: 0.012, position: "0.05 0.035 0.04", material: "color: #7fc8ff; opacity: 0.6; transparent: true" });
      ent(top, "a-box", { width: 0.3, height: 0.3, depth: 0.3, position: "0 0.19 0", rotation: "0 25 0", material: "color: #cdefff; opacity: 0.75; transparent: true; roughness: 0.05; metalness: 0.1" });
    } else {
      ent(top, "a-cylinder", { radius: 0.24, height: 0.5, position: "0 0.27 0", material: "color: #dff3ff; opacity: 0.35; transparent: true; roughness: 0.02" });
      ent(top, "a-cylinder", { radius: 0.26, height: 0.04, position: "0 0.54 0", color: "#2b3a55" });
      ent(top, "a-cylinder", { radius: 0.26, height: 0.03, position: "0 0.015 0", color: "#2b3a55" });
      ent(top, "a-box", { width: 0.25, height: 0.2, depth: 0.2, position: "0.6 0.1 0", color: C.accent });
      ent(top, "a-cylinder", { radius: 0.02, height: 0.4, position: "0.4 0.4 0", rotation: "0 0 50", color: "#555" });
      ent(top, "a-sphere", { radius: 0.05, position: "0 0.27 0", color: "#be2828" });
    }
    // a stool next to the bench
    ent(g, "a-cylinder", { radius: 0.22, height: 0.06, position: "-1.1 0.62 0.3", color: C.accent });
    ent(g, "a-cylinder", { radius: 0.03, height: 0.6, position: "-1.1 0.3 0.3", color: "#56637a" });
    return key;
  }

  function registerBadge() {
    if (AFRAME.components["station-badge"]) return;
    AFRAME.registerComponent("station-badge", {
      schema: { k: { type: "int" } },
      init: function () {
        var T = AFRAME.THREE;
        this.tex = new T.CanvasTexture(badge(this.data.k));
        if ("colorSpace" in this.tex) this.tex.colorSpace = T.SRGBColorSpace;
        this.tex.anisotropy = 4;
        var m = new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: T.DoubleSide });
        this.el.setObject3D("mesh", new T.Mesh(new T.PlaneGeometry(1.35, 1.35), m));
      },
      redraw: function () { this.tex.image = badge(this.data.k); this.tex.needsUpdate = true; }
    });
  }

  /* heading on the radar + chips that turn the view to a station */
  function yaw() { return cam ? cam.object3D.rotation.y : 0; }
  function radarLoop() {
    var g = $("r-dots");
    (function frame() {
      var y = yaw(), html = "";
      ST.forEach(function (_, k) {
        var b = angle(k) + y, x = 50 + 34 * Math.sin(b), yy = 50 - 34 * Math.cos(b);
        html += '<circle class="dot" cx="' + x.toFixed(1) + '" cy="' + yy.toFixed(1) + '" r="7" fill="' + (state.done[k] ? C.ok : C.accent2) + '"/>';
      });
      g.innerHTML = html;
      requestAnimationFrame(frame);
    })();
  }
  function turnTo(k, then) {
    var lc = cam && cam.components["look-controls"];
    if (!lc || !lc.yawObject) return then && then();
    var from = lc.yawObject.rotation.y, to = -angle(k);
    var d = ((to - from + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    var t0 = performance.now(), dur = U.reduced() ? 1 : 600, p0 = lc.pitchObject.rotation.x;
    (function step(now) {
      var t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
      lc.yawObject.rotation.y = from + d * e;
      lc.pitchObject.rotation.x = p0 * (1 - e);
      if (t < 1) requestAnimationFrame(step); else if (then) then();
    })(t0);
  }
  function dock() {
    var d = $("dock"); d.innerHTML = "";
    ST.forEach(function (s, k) {
      var b = U.el("button", "chip" + (state.done[k] ? " done" : ""));
      b.type = "button"; b.setAttribute("aria-label", "المحطة " + (k + 1) + ": " + s.title + (state.done[k] ? "، تمّت" : ""));
      b.innerHTML = '<span class="emoji" aria-hidden="true"></span><span class="n" aria-hidden="true"></span>';
      b.firstChild.textContent = s.emoji || EMO;
      if (state.done[k]) b.lastChild.innerHTML = U.ICON.check; else b.lastChild.textContent = U.ar(k + 1);
      b.addEventListener("click", function () { turnTo(k, function () { openStation(k); }); });
      d.appendChild(b);
    });
  }

  /* ---------- flat fallback ---------- */
  function flat(note) {
    state.mode = "flat";
    document.body.classList.add("is-flat");
    $("flat").hidden = false; $("f-note").textContent = note;
    cards();
    update();
  }
  function cards() {
    var box = $("f-cards"); box.innerHTML = "";
    ST.forEach(function (s, k) {
      var b = U.el("button", "st-card" + (state.done[k] ? " done" : "")); b.type = "button";
      b.innerHTML = '<span class="emoji" aria-hidden="true"></span><span></span><small></small>';
      b.children[0].textContent = s.emoji || EMO;
      b.children[1].textContent = s.title;
      b.children[2].textContent = state.done[k] ? "✓ تمّت" : "المحطة " + U.ar(k + 1);
      b.addEventListener("click", function () { openStation(k); });
      box.appendChild(b);
    });
  }

  /* ---------- station dialog (HTML, so Arabic renders) ---------- */
  function update() {
    var c = state.done.filter(Boolean).length;
    $("count").textContent = U.ar(c) + " من " + U.ar(total);
    if (state.mode === "3d") {
      dock();
      marks.forEach(function (m, k) {
        var bc = m.face.components["station-badge"]; if (bc && bc.tex) bc.redraw();
        var colr = state.done[k] ? C.ok : C.accent2;
        m.beam.setAttribute("material", "color", colr); m.pad.setAttribute("material", "color", colr);
      });
    } else if (state.mode === "flat") cards();
  }
  var lastFocus = null;
  function openStation(k) {
    if (state.open >= 0) return;
    var S0 = ST[k];
    if (!state.learned) state.learned = {};
    if (S0.learn && !state.learned[k]) {
      state.learned[k] = true; state.open = k;
      U.learn(S0.learn, function () { state.open = -1; openStation(k); }, { kicker: "📖 المحطة " + U.ar(k + 1) + " · " + S0.title, cta: "جرّب سؤال المحطة ←" });
      return;
    }
    state.open = k; lastFocus = document.activeElement;
    var s = ST[k], ov = U.el("div", "overlay"), dlg = U.el("div", "dialog");
    dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", "st-q");
    var em = U.el("span", "emoji big", s.emoji || EMO); em.setAttribute("aria-hidden", "true");
    dlg.appendChild(em);
    dlg.appendChild(U.el("p", "st-num", "المحطة " + U.ar(k + 1) + " · " + s.title));
    var q = U.el("h2", "", s.question); q.id = "st-q"; dlg.appendChild(q);
    var opts = U.el("div", "options"); opts.setAttribute("role", "group"); opts.setAttribute("aria-labelledby", "st-q");
    var fb = U.el("p", "fb"); fb.hidden = true; fb.setAttribute("aria-live", "polite");
    var closeBtn = U.el("button", "btn block ghost", "أغلق"); closeBtn.type = "button";
    var order = s.options.map(function (_, i) { return i; });
    if (s.shuffle) order = U.shuffle(order);
    order.forEach(function (i, pos) {
      var b = U.el("button", "opt"); b.type = "button"; b.dataset.k = i;
      b.innerHTML = '<span class="letter" aria-hidden="true">' + LET[pos] + '</span><span class="txt"></span><span class="mark" aria-hidden="true"></span>';
      b.querySelector(".txt").textContent = s.options[i];
      b.setAttribute("aria-label", LET[pos] + "، " + s.options[i]);
      b.addEventListener("click", function () { answer(i, b); });
      opts.appendChild(b);
    });
    dlg.appendChild(opts); dlg.appendChild(fb); dlg.appendChild(closeBtn);
    ov.appendChild(dlg); document.body.appendChild(ov);
    if (state.done[k]) { // already answered: show it solved
      Array.prototype.forEach.call(opts.children, function (b) { b.disabled = true; if (+b.dataset.k === s.answer) { b.classList.add("right"); b.querySelector(".mark").innerHTML = U.ICON.check; } else b.classList.add("dim"); });
      fb.hidden = false; fb.className = "fb good"; fb.textContent = s.feedback[s.answer] || "";
      closeBtn.textContent = "متابعة"; closeBtn.className = "btn block";
    }
    dlg.tabIndex = -1; dlg.style.outline = "none"; dlg.focus(); // focus the dialog, not an option (no option looks pre-chosen)
    if (s.audio && s.audio.stem) U.say(s.audio.stem);
    function answer(i, b) {
      var ok = i === s.answer;
      fb.hidden = false; fb.className = "fb " + (ok ? "good" : "bad");
      fb.textContent = s.feedback[i] || (ok ? "صحيح." : "حاول مرة أخرى.");
      if (s.audio && s.audio.fb && s.audio.fb[i]) U.say(s.audio.fb[i]);
      if (ok) {
        if (!state.tried[k]) state.firstTry += 1;
        state.done[k] = true; U.sfx.right();
        Array.prototype.forEach.call(opts.children, function (x) { x.disabled = true; if (x !== b) x.classList.add("dim"); });
        b.classList.add("right"); b.querySelector(".mark").innerHTML = U.ICON.check;
        closeBtn.textContent = state.done.every(Boolean) ? "أكمل الجولة ←" : "متابعة ←"; closeBtn.className = "btn block";
        closeBtn.focus();
        update();
      } else {
        state.tried[k] = true; U.sfx.wrong();
        b.disabled = true; b.classList.add("wrong"); b.querySelector(".mark").innerHTML = U.ICON.cross;
        fb.textContent += " جرّب الإجابة الأخرى.";
      }
    }
    function close() {
      ov.remove(); document.removeEventListener("keydown", esc); state.open = -1;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
      if (state.done.every(Boolean) && !state.finished) finish();
    }
    function esc(e) { if (e.key === "Escape") close(); }
    closeBtn.addEventListener("click", close);
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    document.addEventListener("keydown", esc);
  }

  function finish() {
    state.finished = true;
    var ov = U.el("div", "overlay"), dlg = U.el("div", "dialog");
    dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", "end-t");
    var em = U.el("span", "emoji big", "🏆"); em.setAttribute("aria-hidden", "true");
    var h = U.el("h2", "", "أكملت الجولة!"); h.id = "end-t";
    var stars = U.el("div", "stars");
    var st = state.firstTry === total ? 3 : state.firstTry >= total / 2 ? 2 : 1;
    stars.setAttribute("aria-label", st + " نجوم من 3");
    for (var k = 0; k < 3; k++) stars.appendChild(U.el("span", k < st ? "on" : "", "⭐"));
    var back = U.el("button", "btn block", "ارجع إلى الكتاب"); back.type = "button";
    var stay = U.el("button", "btn block ghost", "تجوّل مرة أخرى"); stay.type = "button";
    dlg.appendChild(em); dlg.appendChild(stars); dlg.appendChild(h);
    dlg.appendChild(U.el("p", "", "زرت المحطات " + U.ar(total) + " كلها، وأجبت من المحاولة الأولى عن " + U.ar(state.firstTry) + "."));
    dlg.appendChild(back); dlg.appendChild(stay);
    ov.appendChild(dlg); document.body.appendChild(ov);
    U.sfx.win(); U.confetti(3200);
    back.focus();
    back.addEventListener("click", function () { U.backToBook(P.page); });
    stay.addEventListener("click", function () { ov.remove(); });
  }
})();
