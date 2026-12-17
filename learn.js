/* "Learn first" cards: a short explanation + a hands-on animation + the character's voice, shown before the
   pupil practises (game levels and 360 stations). Data: { title, text: [..], demo: {type, ...}, audio, cta }.
   Demo types: vibrate · balloon · particles · spread · pump · race. Nothing is sent anywhere. */
(function () {
  "use strict";
  var U = window.UI, C = U.C;
  var actx = null;
  function ctx() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } return actx; }

  /* ---------- tiny sound makers ---------- */
  function drumHit() {
    if (U.isMuted() || !ctx()) return;
    var t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.25);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.32);
  }
  function hiss(on) {
    if (!ctx()) return null;
    if (!on) return null;
    var len = actx.sampleRate * 1.2, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.25;
    var s = actx.createBufferSource(); s.buffer = buf; s.connect(actx.destination); s.start();
    return s;
  }
  function tick() {
    if (U.isMuted() || !ctx()) return;
    var t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = "square"; o.frequency.value = 1200; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.05);
  }

  function btn(label, cls) { var b = U.el("button", "btn " + (cls || "ghost"), label); b.type = "button"; return b; }
  function caption(box) { var c = U.el("p", "demo-cap"); c.setAttribute("aria-live", "polite"); box.appendChild(c); return c; }

  /* ---------- canvas particles ---------- */
  function partCanvas(box, h) {
    var cv = U.el("canvas", "demo-cv"); box.appendChild(cv);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    function size() { var w = Math.max(220, box.clientWidth || 300); cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + "px"; return w; }
    var W = size();
    var g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { cv: cv, g: g, W: function () { return W; }, H: h, resize: function () { W = size(); g.setTransform(dpr, 0, 0, dpr, 0, 0); } };
  }
  function makeParticles(kind, x0, y0, w, h, n) {
    var P = [], r = 9, i, j;
    if (kind === "solid") {
      var cols = Math.floor((w - 16) / (2 * r + 1)), rows = Math.floor((h - 16) / (2 * r + 1));
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++)
        P.push({ hx: x0 + 8 + r + i * (2 * r + 1), hy: y0 + h - 8 - r - j * (2 * r + 1), x: 0, y: 0, vx: 0, vy: 0, mode: "solid" });
    } else if (kind === "liquid") {
      var c2 = Math.floor((w - 16) / (2 * r + 2));
      for (j = 0; j < 4; j++) for (i = 0; i < c2; i++)
        P.push({ x: x0 + 8 + r + i * (2 * r + 2) + (j % 2) * 5, y: y0 + h - 8 - r - j * (2 * r + 1), vx: (Math.random() - 0.5) * 1.2, vy: 0, mode: "liquid" });
    } else {
      for (i = 0; i < (n || 12); i++)
        P.push({ x: x0 + r + Math.random() * (w - 2 * r), y: y0 + r + Math.random() * (h - 2 * r), vx: (Math.random() - 0.5) * 3.2, vy: (Math.random() - 0.5) * 3.2, mode: "gas" });
    }
    P.forEach(function (p) { if (p.mode === "solid") { p.x = p.hx; p.y = p.hy; } p.r = r; });
    return P;
  }
  function stepParticles(P, x0, y0, w, h, t) {
    P.forEach(function (p) {
      if (p.mode === "solid") { p.x = p.hx + Math.sin(t / 70 + p.hx) * 1.6; p.y = p.hy + Math.cos(t / 60 + p.hy) * 1.6; return; }
      if (p.mode === "liquid") {
        p.x += p.vx; if (p.x < x0 + p.r || p.x > x0 + w - p.r) p.vx *= -1;
        p.vx += (Math.random() - 0.5) * 0.15; p.vx = Math.max(-1.2, Math.min(1.2, p.vx)); return;
      }
      p.x += p.vx; p.y += p.vy;
      if (p.x < x0 + p.r) { p.x = x0 + p.r; p.vx = Math.abs(p.vx); }
      if (p.x > x0 + w - p.r) { p.x = x0 + w - p.r; p.vx = -Math.abs(p.vx); }
      if (p.y < y0 + p.r) { p.y = y0 + p.r; p.vy = Math.abs(p.vy); }
      if (p.y > y0 + h - p.r) { p.y = y0 + h - p.r; p.vy = -Math.abs(p.vy); }
    });
  }
  function drawBox(g, x0, y0, w, h, label, col) {
    g.fillStyle = U.color.mix(C.surface, col, 0.07); g.strokeStyle = U.color.mix(C.surface, C.ink, 0.35); g.lineWidth = 2;
    g.beginPath(); g.rect(x0, y0, w, h); g.fill(); g.stroke();
    if (label) { g.fillStyle = C.ink; g.font = "700 15px Tajawal, sans-serif"; g.textAlign = "center"; g.fillText(label, x0 + w / 2, y0 - 8); }
  }
  function drawParticles(g, P, col) {
    P.forEach(function (p) { g.fillStyle = col; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); });
  }
  var KCOL = { solid: "#7B8794", liquid: "#2F80ED", gas: "#FF8A3D" };

  /* ---------- demos ---------- */
  var DEMOS = {
    vibrate: function (box, d) {
      var stage = U.el("div", "demo-stage"); box.appendChild(stage);
      var obj = U.el("span", "demo-obj", d.emoji || "🥁"); stage.appendChild(obj);
      var waves = U.el("span", "demo-waves", ")))"); stage.appendChild(waves);
      var cap = caption(box), row = U.el("div", "demo-row"); box.appendChild(row);
      var hit = btn(d.hit || "اقرع الطبل", "block"), stop = btn(d.stop || "ضع يدك عليه ✋");
      row.appendChild(hit); row.appendChild(stop);
      var timer = null;
      function start() { obj.classList.add("shake"); waves.classList.add("on"); drumHit(); clearInterval(timer); timer = setInterval(drumHit, 380); cap.textContent = d.on || "الجلد يهتز إلى الأمام وإلى الخلف ← نسمع صوتًا."; }
      function halt() { obj.classList.remove("shake"); waves.classList.remove("on"); clearInterval(timer); cap.textContent = d.off || "توقّف الاهتزاز ← توقّف الصوت."; }
      hit.addEventListener("click", start); stop.addEventListener("click", halt);
      cap.textContent = d.start || "اضغط «اقرع» وراقب جلد الطبل.";
      return function () { clearInterval(timer); };
    },
    balloon: function (box, d) {
      var stage = U.el("div", "demo-stage scale"); box.appendChild(stage);
      stage.innerHTML = '<div class="beam"><span class="pan l"><span class="bl">🎈</span></span><span class="pan r"><span class="br">🎈</span></span></div><div class="post"></div>';
      var beam = stage.querySelector(".beam"), bl = stage.querySelector(".bl");
      var cap = caption(box), row = U.el("div", "demo-row"); box.appendChild(row);
      var blow = btn("انفخ البالون الأيمن 💨", "block"), reset = btn("أعد");
      row.appendChild(blow); row.appendChild(reset);
      cap.textContent = d.start || "بالونان فارغان متساويان: الميزان متوازن.";
      blow.addEventListener("click", function () { var s = hiss(!U.isMuted()); void s; bl.classList.add("big"); beam.classList.add("tilt"); cap.textContent = d.on || "كبر البالون: الهواء شغل حيّزًا. ومال الميزان: للهواء كتلة. إذن الهواء مادة!"; });
      reset.addEventListener("click", function () { bl.classList.remove("big"); beam.classList.remove("tilt"); cap.textContent = d.start || "بالونان فارغان متساويان: الميزان متوازن."; });
    },
    particles: function (box, d) {
      var kinds = d.kinds || ["solid", "gas"], labels = d.labels || kinds;
      var pc = partCanvas(box, 190), cap = caption(box);
      var sets, raf = 0;
      function layout() {
        var W = pc.W(), n = kinds.length, gap = 14, bw = (W - gap * (n + 1)) / n, bh = 140;
        sets = kinds.map(function (k, i) { var x0 = W - (i + 1) * (bw + gap); return { k: k, x0: x0, y0: 34, w: bw, h: bh, P: makeParticles(k, x0, 34, bw, bh, d.n) }; });
      }
      layout();
      function frame(t) {
        var g = pc.g; g.clearRect(0, 0, pc.W(), pc.H);
        sets.forEach(function (s, i) { drawBox(g, s.x0, s.y0, s.w, s.h, labels[i], KCOL[s.k]); stepParticles(s.P, s.x0, s.y0, s.w, s.h, t); drawParticles(g, s.P, KCOL[s.k]); });
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      cap.textContent = d.caption || "";
      window.addEventListener("resize", function () { pc.resize(); layout(); });
      return function () { cancelAnimationFrame(raf); };
    },
    spread: function (box, d) {
      var pc = partCanvas(box, 200), cap = caption(box), row = U.el("div", "demo-row"); box.appendChild(row);
      var open = btn(d.button || "افتح زجاجة العطر 🌸", "block"); row.appendChild(open);
      var P = [], raf = 0, opened = false;
      function frame(t) {
        var g = pc.g, W = pc.W(), x0 = 12, y0 = 12, w = W - 24, h = 176;
        g.clearRect(0, 0, W, pc.H); drawBox(g, x0, y0, w, h, "", KCOL.gas);
        g.font = "34px serif"; g.textAlign = "center"; g.fillText("🧴", x0 + 30, y0 + h - 12); g.fillText("👦", x0 + w - 30, y0 + h - 12);
        stepParticles(P, x0, y0, w, h, t); drawParticles(g, P, "#E05FA0");
        if (opened && P.some(function (p) { return p.x > x0 + w - 70; }) && !frame.told) { frame.told = true; cap.textContent = d.on || "وصلت الجسيمات إلى الزاوية الأخرى: شمّ الولد الرائحة! جسيمات الغاز متباعدة وتتحرك بحرية فتنتشر."; }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      cap.textContent = d.start || "زجاجة العطر مغلقة في الزاوية.";
      open.addEventListener("click", function () {
        if (opened) return; opened = true; cap.textContent = "انظر: جسيمات العطر تخرج وتتحرك في كل اتجاه…";
        for (var i = 0; i < 16; i++) P.push({ x: 50 + Math.random() * 10, y: 150 + Math.random() * 10, vx: Math.random() * 2.6 + 0.4, vy: -(Math.random() * 2.6 + 0.2), r: 7, mode: "gas" });
      });
      return function () { cancelAnimationFrame(raf); };
    },
    pump: function (box, d) {
      var pc = partCanvas(box, 200), cap = caption(box), row = U.el("div", "demo-row"); box.appendChild(row);
      var pump = btn(d.button || "اسحب الهواء من الجرّة", "block"), reset = btn("أعد الهواء"); row.appendChild(pump); row.appendChild(reset);
      var raf = 0, P, x0, y0, w = 0, h = 150;
      function fill() { var W = pc.W(); w = Math.min(260, W - 40); x0 = (W - w) / 2; y0 = 30; P = makeParticles("gas", x0, y0, w, h, 16); }
      fill();
      function frame(t) {
        var g = pc.g; g.clearRect(0, 0, pc.W(), pc.H);
        drawBox(g, x0, y0, w, h, "جرّة زجاجية مغلقة", KCOL.gas);
        stepParticles(P, x0, y0, w, h, t); drawParticles(g, P, KCOL.gas);
        if (!P.length) { g.fillStyle = C.ink; g.font = "700 18px Tajawal, sans-serif"; g.textAlign = "center"; g.fillText("فراغ", x0 + w / 2, y0 + h / 2 + 6); }
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      cap.textContent = d.start || "في الجرّة هواء: جسيمات غاز متباعدة تتحرك. الهواء مادة.";
      pump.addEventListener("click", function () {
        var k = setInterval(function () {
          if (!P.length) { clearInterval(k); cap.textContent = d.on || "سُحب الهواء كله: لا جسيمات في الجرّة. هذا فراغ، والفراغ ليس مادة."; return; }
          P.pop(); tick(); cap.textContent = "نسحب الهواء… بقي " + U.ar(P.length) + " جسيمًا.";
        }, 260);
      });
      reset.addEventListener("click", function () { fill(); cap.textContent = d.start || "في الجرّة هواء."; });
      return function () { cancelAnimationFrame(raf); };
    },
    race: function (box, d) {
      var runners = d.runners || [], max = Math.max.apply(null, runners.map(function (r) { return r.time; }));
      var track = U.el("div", "demo-race"); box.appendChild(track);
      var clock = U.el("p", "demo-clock", "⏱️ " + U.ar(0) + " ث"); box.insertBefore(clock, track);
      var lanes = runners.map(function (r) {
        var lane = U.el("div", "lane"), who = U.el("span", "runner", r.emoji), res = U.el("span", "res", "");
        lane.appendChild(U.el("span", "flag", "🏁")); lane.appendChild(who); lane.appendChild(res); track.appendChild(lane);
        return { r: r, who: who, res: res };
      });
      var cap = caption(box), row = U.el("div", "demo-row"); box.appendChild(row);
      var go = btn(d.button || "انطلق! 🏁", "block"); row.appendChild(go);
      cap.textContent = d.start || "كلهم ينطلقون في اللحظة نفسها ويقطعون المسافة نفسها. من يصل أولًا؟";
      var raf = 0, speed = d.speed || 4; // simulated seconds per real second
      go.addEventListener("click", function () {
        cancelAnimationFrame(raf); var t0 = performance.now(), order = [];
        lanes.forEach(function (l) { l.who.style.insetInlineStart = "0%"; l.res.textContent = ""; });
        (function frame(now) {
          var s = (now - t0) / 1000 * speed;
          clock.textContent = "⏱️ " + U.ar(Math.min(Math.floor(s), max)) + " ث";
          lanes.forEach(function (l) {
            var f = Math.min(1, s / l.r.time); l.who.style.insetInlineStart = (f * 82) + "%";
            if (f >= 1 && !l.res.textContent) { order.push(l); l.res.textContent = U.ar(order.length) + " · " + l.r.label; tick(); }
          });
          if (s < max + 0.5) raf = requestAnimationFrame(frame);
          else cap.textContent = d.on || "وصل «" + order[0].r.label + "» أولًا لأنه احتاج أقل زمن. الأقل زمنًا هو الأسرع.";
        })(t0);
      });
      return function () { cancelAnimationFrame(raf); };
    }
  };

  /* ---------- the card ---------- */
  U.learn = function (L, done, opts) {
    opts = opts || {};
    var ov = U.el("div", "overlay"), dlg = U.el("div", "dialog learn");
    dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-labelledby", "learn-t");
    dlg.appendChild(U.el("p", "learn-kicker", opts.kicker || "📖 أتعلّم مع رنّان"));
    var h = U.el("h2", "", L.title || ""); h.id = "learn-t"; dlg.appendChild(h);
    (L.text || []).forEach(function (t) { dlg.appendChild(U.el("p", "learn-p", t)); });
    var stop = null;
    if (L.demo && DEMOS[L.demo.type]) {
      var box = U.el("div", "demo"); dlg.appendChild(box);
      dlg.appendChild(U.el("p", "learn-try", "👆 جرّب بنفسك:"));
      dlg.insertBefore(dlg.lastChild, box);
      ov.appendChild(dlg); document.body.appendChild(ov);
      stop = DEMOS[L.demo.type](box, L.demo);
    } else { ov.appendChild(dlg); document.body.appendChild(ov); }
    if (L.remember) { var rm = U.el("p", "learn-remember", "⭐ أتذكّر: " + L.remember); dlg.appendChild(rm); }
    var row = U.el("div", "row");
    if (L.audio) { var ls = btn("🔊 استمع إلى رنّان"); ls.addEventListener("click", function () { U.say(L.audio, "", true); }); row.appendChild(ls); }
    var ok = btn(L.cta || opts.cta || "فهمت، لنطبّق ←", "block"); row.appendChild(ok); dlg.appendChild(row);
    if (L.audio) U.say(L.audio);
    dlg.tabIndex = -1; dlg.style.outline = "none"; dlg.focus();
    ok.addEventListener("click", function () { U.stopVoice(); if (stop) stop(); ov.remove(); if (done) done(); });
  };
})();
