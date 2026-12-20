// Full-screen celebrations for the RBT coin page: treasure box, fireworks,
// coin rain, rocket launch and burn flames. Plain canvas + CSS, no libraries.
// RBTCelebrate.play(kind, title, message). All text goes in with textContent.
(function () {
  "use strict";

  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var COLORS = ["#f7c948", "#ffe28a", "#ffffff", "#ff9d2e", "#ff5e8a", "#4fd8ff", "#9b7bff"];
  var active = null;

  var coinImg = new Image();
  coinImg.src = "assets/coin-256.png";

  function el(tag, cls, parent) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (parent) parent.appendChild(n);
    return n;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  // ---------- particles ----------
  function makeFx(canvas) {
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var parts = [], hooks = [], w = 0, h = 0, raf = 0, last = 0, running = true;

    function size() {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    window.addEventListener("resize", size);

    function add(p) {
      if (parts.length > 900) return;
      p.max = p.life; p.rot = p.rot || 0; p.vr = p.vr || 0; p.drag = p.drag || 0; p.g = p.g || 0; p.r = p.r || 3;
      p.spin = p.spin || 0; p.t = 0;
      parts.push(p);
    }
    function burst(x, y, n, o) {
      o = o || {};
      for (var i = 0; i < n; i++) {
        var a = rnd(0, Math.PI * 2), s = rnd(o.min || 40, o.speed || 260);
        add({
          x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0),
          g: o.g === undefined ? 260 : o.g, drag: o.drag === undefined ? 1.1 : o.drag,
          life: rnd(o.life ? o.life * 0.6 : 0.8, o.life || 1.6), r: rnd(o.r0 || 1.6, o.r1 || 3.4),
          color: o.colors ? pick(o.colors) : pick(COLORS), shape: o.shape || "dot",
          rot: rnd(0, 6.28), vr: rnd(-8, 8), spin: rnd(4, 9), glow: o.glow !== false
        });
      }
    }
    function tick(t) {
      if (!running) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0.016);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (var k = 0; k < hooks.length; k++) hooks[k](dt, w, h);
      for (var i = parts.length - 1; i >= 0; i--) {
        var p = parts[i];
        p.t += dt; p.life -= dt;
        if (p.life <= 0 || p.y > h + 60 || p.y < -80 && p.vy < 0) { parts.splice(i, 1); continue; }
        var d = 1 - Math.min(0.95, p.drag * dt);
        p.vx *= d; p.vy = p.vy * d + p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        var al = Math.max(0, Math.min(1, p.life / (p.max * 0.5)));
        ctx.globalAlpha = al;
        if (p.shape === "coin") {
          var sc = Math.cos(p.t * p.spin), sz = p.r;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * 0.15); ctx.scale(Math.max(0.12, Math.abs(sc)), 1);
          if (coinImg.complete && coinImg.naturalWidth) ctx.drawImage(coinImg, -sz, -sz, sz * 2, sz * 2);
          else { ctx.fillStyle = "#f7c948"; ctx.beginPath(); ctx.arc(0, 0, sz, 0, 6.3); ctx.fill(); }
          ctx.restore();
        } else if (p.shape === "rect") {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.cos(p.t * p.spin));
          ctx.fillStyle = p.color; ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); ctx.restore();
        } else {
          ctx.globalCompositeOperation = p.glow ? "lighter" : "source-over";
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + al * 0.5), 0, 6.3); ctx.fill();
          ctx.globalCompositeOperation = "source-over";
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return {
      add: add, burst: burst, hooks: hooks,
      size: function () { return { w: w, h: h }; },
      stop: function () { running = false; cancelAnimationFrame(raf); window.removeEventListener("resize", size); }
    };
  }

  // ---------- scenes: each gets { stage, fx, at(ms, fn), card() } ----------
  function coinEl(parent, cls) {
    var wrap = el("div", "celeb-coin " + (cls || ""), parent);
    var img = el("img", "", wrap);
    img.src = "assets/coin-512.png"; img.alt = ""; img.width = 160; img.height = 160;
    return wrap;
  }

  var SCENES = {
    treasure: function (c) {
      var chest = el("div", "chest", c.stage);
      el("div", "glow", chest);
      var out = el("div", "coinout", chest); var im = el("img", "", out); im.src = "assets/coin-512.png"; im.alt = "";
      el("div", "lid", chest); el("div", "body", chest);
      chest.classList.add("drop");
      c.at(750, function () { chest.classList.remove("drop"); chest.classList.add("in", "shake"); });
      c.at(2000, function () {
        chest.classList.remove("shake"); chest.classList.add("open");
        var s = c.fx.size(), r = chest.getBoundingClientRect();
        c.fx.burst(r.left + r.width / 2, r.top + 30, 70, { speed: 340, up: 160, life: 1.8, colors: ["#f7c948", "#ffe28a", "#ffffff"] });
        c.at(450, function () { c.fx.burst(s.w / 2, r.top - 40, 50, { speed: 280, up: 100, life: 1.6 }); });
      });
      c.at(3300, c.card);
    },

    fireworks: function (c) {
      coinEl(c.stage, "pop big");
      var rockets = [], n = 0;
      function launch() {
        var s = c.fx.size();
        rockets.push({ x: rnd(s.w * 0.15, s.w * 0.85), y: s.h + 10, vy: -rnd(520, 700), ty: rnd(s.h * 0.12, s.h * 0.45), col: pick(COLORS) });
      }
      c.fx.hooks.push(function (dt) {
        for (var i = rockets.length - 1; i >= 0; i--) {
          var r = rockets[i];
          r.y += r.vy * dt;
          c.fx.add({ x: r.x + rnd(-1, 1), y: r.y, vx: rnd(-12, 12), vy: rnd(20, 60), life: 0.45, r: 1.6, color: "#ffe9a8", drag: 2 });
          if (r.y <= r.ty) {
            var cols = [r.col, pick(COLORS), "#ffffff"];
            c.fx.burst(r.x, r.y, 130, { speed: 430, min: 200, life: 2.3, colors: cols, g: 120, drag: 1.4, r0: 2, r1: 4.6 });
            c.fx.burst(r.x, r.y, 70, { speed: 220, life: 1.8, colors: [pick(COLORS), "#ffffff"], g: 120, drag: 1.4, r0: 1.6, r1: 3.4 });
            c.fx.burst(r.x, r.y, 16, { speed: 90, life: 1.3, colors: ["#ffffff"], g: 100, drag: 1.5, r0: 3, r1: 5 });
            rockets.splice(i, 1);
          }
        }
      });
      for (var i = 0; i < 20; i++) c.at(300 + i * 380, launch);
      c.at(600, launch); c.at(900, launch);
      c.at(1300, c.card);
    },

    goldrain: function (c) {
      coinEl(c.stage, "pop big");
      var until = 0, acc = 0;
      c.at(0, function () { until = performance.now() + 8000; });
      c.fx.hooks.push(function (dt, w) {
        if (!until || performance.now() > until) return;
        acc += dt * 42;
        while (acc >= 1) {
          acc -= 1;
          var sz = rnd(12, 26);
          c.fx.add({ x: rnd(0, w), y: -30, vx: rnd(-25, 25), vy: rnd(160, 330), g: 40, life: 6, r: sz, shape: "coin", rot: rnd(-3, 3), vr: rnd(-1, 1), spin: rnd(3, 8) });
        }
      });
      c.at(1100, c.card);
    },

    rocket: function (c) {
      var rk = el("div", "rocket", c.stage);
      rk.innerHTML = '<svg viewBox="0 0 80 160" width="90" height="180" aria-hidden="true"><path d="M40 4C58 28 62 62 58 104H22C18 62 22 28 40 4Z" fill="#f4efe2"/><path d="M40 4C50 20 54 36 55 50H25C26 36 30 20 40 4Z" fill="#f7c948"/><circle cx="40" cy="70" r="11" fill="#2aabee" stroke="#b9902a" stroke-width="4"/><path d="M22 84L4 118L22 108Z" fill="#d69a14"/><path d="M58 84L76 118L58 108Z" fill="#d69a14"/><rect x="30" y="104" width="20" height="8" rx="3" fill="#8f5c06"/></svg>';
      var t0 = 0, launched = false;
      c.at(900, function () { rk.classList.add("go"); t0 = performance.now(); launched = true; });
      c.fx.hooks.push(function () {
        if (!launched) return;
        var r = rk.getBoundingClientRect();
        if (r.bottom < -20) return;
        for (var i = 0; i < 3; i++) {
          c.fx.add({ x: r.left + r.width / 2 + rnd(-10, 10), y: r.bottom - 6, vx: rnd(-40, 40), vy: rnd(120, 260), g: 0, drag: 0.5, life: rnd(0.5, 1), r: rnd(3, 7), color: pick(["#ff9d2e", "#ffd34e", "#ff5e3a", "#fff3c0"]) });
        }
      });
      c.at(2900, function () {
        var s = c.fx.size();
        [0.2, 0.5, 0.8].forEach(function (f, i) {
          c.at(i * 220, function () { c.fx.burst(s.w * f, s.h * 0.3, 60, { speed: 360, up: 120, life: 2.6, shape: "rect", r0: 4, r1: 7, g: 220, drag: 0.8, glow: false }); });
        });
        coinEl(c.stage, "pop");
      });
      c.at(3000, c.card);
    },

    burn: function (c) {
      var cw = coinEl(c.stage, "burncoin pop big");
      var burning = false;
      c.at(900, function () { burning = true; cw.classList.add("hot"); });
      c.fx.hooks.push(function (dt) {
        if (!burning) return;
        var r = cw.getBoundingClientRect();
        for (var i = 0; i < 5; i++) {
          var a = rnd(0, 6.28), rad = r.width * 0.45 * Math.sqrt(Math.random());
          c.fx.add({ x: r.left + r.width / 2 + Math.cos(a) * rad, y: r.top + r.height / 2 + Math.sin(a) * rad * 0.8, vx: rnd(-30, 30), vy: -rnd(90, 230), g: -60, drag: 0.8, life: rnd(0.6, 1.3), r: rnd(3, 9), color: pick(["#ff5e1a", "#ff9d2e", "#ffd34e", "#ff3d3d"]) });
        }
      });
      c.at(2700, function () {
        var r = cw.getBoundingClientRect();
        cw.classList.add("gone");
        c.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 90, { speed: 300, up: 140, life: 2.2, colors: ["#ff9d2e", "#ffd34e", "#ff5e1a", "#fff3c0"], g: -30, drag: 1.2 });
        c.at(1200, function () { burning = false; });
      });
      c.at(3000, c.card);
    }
  };

  // ---------- the overlay ----------
  function play(kind, title, message, preview) {
    if (!Object.prototype.hasOwnProperty.call(SCENES, kind)) kind = "treasure";
    if (active) active.close(true);

    var root = el("div", "celeb");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Celebration");
    var canvas = el("canvas", "celeb-fx", root);
    var stage = el("div", "celeb-stage celeb-" + kind, root);
    var card = el("div", "celeb-card", root);
    if (title) { var h = el("h2", "", card); h.textContent = title; }
    if (message) { var p = el("p", "", card); p.textContent = message; }
    if (preview) el("span", "celeb-preview", card).textContent = "Preview only · not an official announcement";
    el("span", "celeb-hint", card).textContent = "Tap to close";
    var closeBtn = el("button", "celeb-close", root);
    closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "Close"); closeBtn.textContent = "✕";

    var prevFocus = document.activeElement;
    document.body.appendChild(root);
    document.body.classList.add("celeb-open");
    closeBtn.focus({ preventScroll: true });

    var timers = [], closed = false, cardShown = false, fx = null;
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function showCard() { if (cardShown) return; cardShown = true; card.classList.add("show"); at(13000, function () { close(); }); }

    function close(fast) {
      if (closed) return;
      closed = true;
      timers.forEach(clearTimeout);
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("celeb-open");
      var done = function () { if (fx) fx.stop(); if (root.parentNode) root.parentNode.removeChild(root); };
      if (fast) { done(); } else { root.classList.add("out"); setTimeout(done, 280); }
      if (active && active.root === root) active = null;
      if (prevFocus && prevFocus.focus) { try { prevFocus.focus({ preventScroll: true }); } catch (e) {} }
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    root.addEventListener("click", function () { if (cardShown || e_early) close(); });
    var e_early = false;
    at(2500, function () { e_early = true; });
    closeBtn.addEventListener("click", function (e) { e.stopPropagation(); close(); });
    active = { root: root, close: close };

    if (REDUCED) {
      canvas.style.display = "none";
      coinEl(stage, "still");
      showCard();
      return;
    }
    fx = makeFx(canvas);
    SCENES[kind]({ stage: stage, fx: fx, at: at, card: showCard });
  }

  window.RBTCelebrate = { play: play, kinds: Object.keys(SCENES) };
})();
