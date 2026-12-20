// ===== CONFIG: the only line you need to change =====
const API = "https://rating-flax-delta.vercel.app"; // origin of the Review Booster app, no trailing slash
// ====================================================

(function () {
  "use strict";

  var REFRESH_MS = 60000;
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var CONFIGURED = API.indexOf("YOUR-MAIN-APP-DOMAIN") === -1;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- storage helpers (localStorage can throw in private mode) ----------
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function deviceId() {
    var id = lsGet("rbt_device");
    if (id && /^[A-Za-z0-9_-]{16,64}$/.test(id)) return id;
    var bytes = new Uint8Array(18);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    id = Array.prototype.map.call(bytes, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    lsSet("rbt_device", id);
    return id;
  }
  var DEVICE = deviceId();

  // ---------- network ----------
  function api(path, opts) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 12000);
    opts = opts || {};
    opts.signal = ctl.signal;
    opts.credentials = "omit";
    return fetch(API + path, opts).then(function (r) {
      clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (body) {
        if (!r.ok) { var e = new Error("http " + r.status); e.status = r.status; e.body = body; throw e; }
        return body;
      });
    }, function (err) { clearTimeout(timer); throw err; });
  }
  function post(path, data) {
    return api(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      keepalive: true
    });
  }

  // ---------- formatting ----------
  var nf = new Intl.NumberFormat("en-US");
  function fmt(n) { return nf.format(Math.round(n)); }
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  function fmtDay(day) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day));
    if (!m) return "";
    return parseInt(m[3], 10) + " " + MONTHS[parseInt(m[2], 10) - 1];
  }
  function safeUrl(u) {
    try { var x = new URL(u); return x.protocol === "https:" ? x.href : ""; } catch (e) { return ""; }
  }

  // ---------- count-up ----------
  var shown = {}; // id -> last displayed value
  function countTo(id, target) {
    var el = $(id);
    var from = shown[id];
    shown[id] = target;
    if (REDUCED) { el.textContent = fmt(target); return; }
    if (from === undefined) from = 0;
    if (from === target) { el.textContent = fmt(target); return; }
    var start = performance.now(), dur = 1200;
    (function step(now) {
      var t = Math.min(1, (now - start) / dur);
      var e = 1 - Math.pow(1 - t, 3);
      el.textContent = fmt(from + (target - from) * e);
      if (t < 1 && shown[id] === target) requestAnimationFrame(step);
      else el.textContent = fmt(shown[id]);
    })(start);
  }

  // ---------- live numbers ----------
  function showSoon(note) {
    $("soon").hidden = false;
    $("stats").hidden = true;
    $("feedBox").hidden = true;
    $("contractLine").hidden = true;
    var n = $("liveNote");
    n.hidden = !note;
    n.textContent = note || "";
  }

  function render(d) {
    if (!d || !d.enabled || !d.launched) { showSoon(); return; }
    var supply = Number(d.supply), burned = Number(d.burned);
    if (!isFinite(supply) || !isFinite(burned)) { showSoon(); return; }

    $("soon").hidden = true;
    $("stats").hidden = false;
    $("liveNote").hidden = true;
    countTo("burned", burned);
    countTo("supply", supply);
    var pct = Number(d.burnedPct);
    $("burnedPct").textContent = isFinite(pct) ? pct.toFixed(pct < 1 ? 3 : 2).replace(/\.?0+$/, "") + "% of supply" : "";

    var burns = (Array.isArray(d.burns) ? d.burns : []).filter(function (b) { return b && b.day; })
      .sort(function (a, b) { return a.day < b.day ? 1 : -1; });

    if (burns.length) {
      countTo("lastBurn", Number(burns[0].tokens) || 0);
      $("lastBurnDay").textContent = fmtDay(burns[0].day);
    } else {
      $("lastBurn").textContent = "–";
      $("lastBurnDay").textContent = "";
    }

    var list = $("feed");
    list.textContent = "";
    burns.slice(0, 5).forEach(function (b) {
      var li = document.createElement("li");
      var day = document.createElement("span"); day.className = "d"; day.textContent = fmtDay(b.day);
      var tok = document.createElement("span"); tok.className = "t"; tok.textContent = "🔥 " + fmt(Number(b.tokens) || 0);
      li.appendChild(day); li.appendChild(tok);
      var u = safeUrl(b.txUrl);
      if (u) {
        var a = document.createElement("a");
        a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = "verify ↗";
        a.setAttribute("aria-label", "Verify burn of " + fmtDay(b.day) + " on BscScan");
        li.appendChild(a);
      }
      list.appendChild(li);
    });
    $("feedBox").hidden = burns.length === 0;

    var c = safeUrl(d.contractUrl);
    $("contractLine").hidden = !c;
    if (c) $("contractLink").href = c;
  }

  var lastGood = null;
  function load() {
    if (!CONFIGURED) { showSoon(); return Promise.resolve(); }
    return api("/api/public/coin").then(function (d) {
      lastGood = d;
      if (d && d.enabled) { setBanner(d.banner); renderPosts(d.posts); renderGoals(d.milestones); }
      else if (d) { setBanner(null); renderPosts([]); renderGoals(null); } // switched off: nothing old stays on screen
      render(d);
    }, function () {
      // network/API trouble: keep what we last showed; never invent numbers
      if (lastGood) render(lastGood); else showSoon("Can't reach the live feed right now.");
    });
  }
  load();
  setInterval(function () { if (!document.hidden) load(); }, REFRESH_MS);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });

  // ---------- banner + updates (written by the admin; plain text only) ----------
  function setBanner(b) {
    var box = $("banner");
    box.textContent = "";
    if (!b || !b.title) { box.hidden = true; return; }
    var u = safeUrl(b.link);
    if (u) {
      var a = document.createElement("a");
      a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = b.title;
      box.appendChild(a);
    } else {
      box.textContent = b.title;
    }
    box.hidden = false;
  }

  function countdownText(iso) {
    var ms = Date.parse(iso) - Date.now();
    if (!isFinite(ms)) return "";
    if (ms <= 0) return "Live now";
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    if (d > 0) return "Starts in " + d + "d " + h + "h";
    if (h > 0) return "Starts in " + h + "h " + m + "m";
    return "Starts in " + m + "m " + (s % 60) + "s";
  }
  var countdowns = [];
  function renderPosts(list) {
    var ul = $("updates");
    ul.textContent = "";
    countdowns = [];
    var posts = (Array.isArray(list) ? list : []).filter(function (p) { return p && p.title; });
    posts.forEach(function (p) {
      var li = document.createElement("li");
      li.className = "post" + (p.pinned ? " pinned" : "");
      var img = safeUrl(p.imageUrl);
      if (img) {
        var im = document.createElement("img");
        im.className = "pic"; im.src = img; im.alt = ""; im.loading = "lazy"; im.referrerPolicy = "no-referrer";
        im.onerror = function () { im.remove(); };
        li.appendChild(im);
      }
      var box = document.createElement("div"); box.className = "in";
      var k = document.createElement("span"); k.className = "k";
      k.textContent = p.kind === "event" ? "Event" : "News";
      box.appendChild(k);
      var h = document.createElement("h3"); h.textContent = p.title; box.appendChild(h);
      if (p.kind === "event" && p.startsAt) {
        var w = document.createElement("span"); w.className = "when"; w.textContent = countdownText(p.startsAt);
        box.appendChild(w); countdowns.push({ el: w, at: p.startsAt });
      }
      if (p.text) { var t = document.createElement("p"); t.textContent = p.text; box.appendChild(t); }
      var u = safeUrl(p.link);
      if (u) {
        var a = document.createElement("a");
        a.className = "go"; a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = "Open ↗";
        box.appendChild(a);
      }
      li.appendChild(box);
      ul.appendChild(li);
    });
    $("updatesBox").hidden = posts.length === 0;
  }
  setInterval(function () { countdowns.forEach(function (c) { c.el.textContent = countdownText(c.at); }); }, 1000);

  // ---------- community goals (all shops' scans; shown only when the admin turned them on) ----------
  function renderGoals(m) {
    var box = $("goalsBox");
    var goals = m && Array.isArray(m.goals) ? m.goals.filter(function (g) { return g && isFinite(Number(g.scans)); }) : [];
    var total = m ? Number(m.scans) : NaN;
    if (!goals.length || !isFinite(total)) { box.hidden = true; return; }
    goals.sort(function (a, b) { return a.scans - b.scans; });
    $("goalScans").textContent = fmt(total);
    var next = null;
    goals.forEach(function (g) { if (!g.reached && !next) next = g; });
    var prevScans = 0;
    goals.forEach(function (g) { if (g.reached && g.scans > prevScans) prevScans = g.scans; });
    var pct = next ? Math.max(0, Math.min(100, ((total - prevScans) / (next.scans - prevScans)) * 100)) : 100;
    $("goalFill").style.width = pct.toFixed(1) + "%";
    $("goalBar").setAttribute("aria-valuenow", String(Math.round(pct)));
    $("goalNext").textContent = next
      ? "Next goal: " + fmt(next.scans) + " scans (" + fmt(Math.max(0, next.scans - total)) + " to go)"
      : "Every goal reached. Thank you!";
    var ul = $("goalList");
    ul.textContent = "";
    goals.forEach(function (g) {
      var li = document.createElement("li");
      li.className = g.reached ? "done" : "";
      var mark = document.createElement("span"); mark.className = "tick"; mark.textContent = g.reached ? "✓" : "○";
      mark.setAttribute("aria-hidden", "true");
      var main = document.createElement("span"); main.className = "g";
      var t = document.createElement("strong"); t.textContent = fmt(g.scans) + " scans";
      var s = document.createElement("span"); s.textContent = String(g.title || "");
      main.appendChild(t); main.appendChild(s);
      var bonus = Number(g.bonusRbt);
      if (bonus > 0) {
        var b = document.createElement("small");
        b.textContent = (g.reached ? "Bonus burn announced: " : "Bonus burn: ") + fmt(bonus) + " RBT";
        main.appendChild(b);
      }
      li.appendChild(mark); li.appendChild(main);
      var u = g.reached ? safeUrl(g.txUrl) : "";
      if (u) {
        var a = document.createElement("a");
        a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = "verify ↗";
        a.setAttribute("aria-label", "Verify the bonus burn for " + fmt(g.scans) + " scans");
        li.appendChild(a);
      }
      ul.appendChild(li);
    });
    box.hidden = false;
  }

  // ---------- celebrations (played by the admin) ----------
  var SEEN_KEY = "rbt_cel_seen";
  var firstLive = true;
  function checkLive() {
    if (!CONFIGURED || !window.RBTCelebrate) return;
    var first = firstLive;
    api("/api/public/coin/live").then(function (d) {
      firstLive = false; // only once a poll has really worked, so a failed first try can't replay an old celebration
      var c = d && d.enabled && d.celebration;
      if (!c || !c.seq) return;
      var seen = parseInt(lsGet(SEEN_KEY) || "0", 10) || 0;
      if (c.seq <= seen) return;
      lsSet(SEEN_KEY, String(c.seq));
      // someone opening the page long after it happened should not see an old celebration
      var age = Date.parse(d.now) - Date.parse(c.at);
      if (first && (!isFinite(age) || age > 120000)) return;
      window.RBTCelebrate.play(c.kind, c.title, c.message);
    }, function () {});
  }
  checkLive();
  setInterval(function () { if (!document.hidden) checkLive(); }, 15000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) checkLive(); });

  // preview from Admin: /?demo=treasure&t=Title&m=Message plays it for this visitor only
  (function () {
    var q = new URLSearchParams(location.search), kind = q.get("demo");
    if (!kind || !window.RBTCelebrate) return;
    // Anyone can open this link with their own words, so a preview always says so on screen.
    setTimeout(function () { window.RBTCelebrate.play(kind, (q.get("t") || "").slice(0, 40), (q.get("m") || "").slice(0, 140), true); }, 350);
  })();

  // ---------- join form ----------
  var form = $("joinForm"), msg = $("formMsg"), busy = false;
  var btns = form.querySelectorAll("button[type=submit]");

  function setMsg(text, ok) {
    msg.hidden = !text;
    msg.textContent = text || "";
    msg.className = "msg" + (ok ? " ok" : "");
  }
  function setBusy(b) {
    busy = b;
    Array.prototype.forEach.call(btns, function (x) { x.disabled = b; });
  }
  function showState(choice, tg) {
    form.hidden = choice !== null;
    $("thanks").hidden = choice !== "join";
    $("declined").hidden = choice !== "not_join";
    if (choice === "join") {
      var u = safeUrl(tg);
      var a = $("tgBtn");
      if (u) { a.href = u; a.hidden = false; } else { a.hidden = true; }
    }
    var target = choice === "join" ? $("thanks") : choice === "not_join" ? $("declined") : form;
    var focusEl = target.querySelector("a:not([hidden]),button,input");
    if (focusEl && choice !== null && document.activeElement !== focusEl) try { focusEl.focus({ preventScroll: true }); } catch (e) {}
  }

  // Older browsers don't say which button was tapped when the form is sent, so remember the last tap.
  var lastChoice = null;
  Array.prototype.forEach.call(btns, function (b) {
    b.addEventListener("click", function () { lastChoice = b.getAttribute("data-choice"); });
  });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (busy) return;
    var choice = (ev.submitter && ev.submitter.getAttribute("data-choice")) || lastChoice;
    if (choice !== "join" && choice !== "not_join") { setMsg("Please tap “Join the community” or “Not now”."); return; }
    if (!navigator.onLine) { setMsg("You're offline. Try again when you're back online."); return; }
    if (!CONFIGURED) { setMsg("Not connected yet. Please come back soon."); return; }
    var name = $("name").value.trim().slice(0, 40);
    setBusy(true);
    setMsg("Sending…", true);
    post("/api/public/coin/join", { choice: choice, name: name || undefined, device: DEVICE })
      .then(function (r) {
        setMsg("");
        lsSet("rbt_choice", choice);
        if (choice === "join") lsSet("rbt_tg", r && r.telegramUrl || "");
        showState(choice, r && r.telegramUrl);
      })
      .catch(function (e) {
        if (e && e.status === 429) setMsg("Too many tries. Please wait a bit.");
        else if (e && e.status === 404) setMsg("Not open yet. Please come back soon.");
        else if (e && e.status === 400) setMsg("Please check your name and try again.");
        else setMsg("Something went wrong. Please try again.");
      })
      .then(function () { setBusy(false); });
  });

  $("tgBtn").addEventListener("click", function () {
    if (!CONFIGURED) return;
    post("/api/public/coin/click", { device: DEVICE }).catch(function () {});
  });

  function reopen() { lsSet("rbt_choice", ""); showState(null); setMsg(""); $("name").focus(); }
  $("changeBtn").addEventListener("click", reopen);
  $("changeBtn2").addEventListener("click", reopen);

  // restore earlier answer on this device
  var prev = lsGet("rbt_choice");
  if (prev === "join" || prev === "not_join") showState(prev, lsGet("rbt_tg"));
})();
