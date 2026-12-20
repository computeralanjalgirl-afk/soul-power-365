/* ==========================================================
   SOUL POWER 365 – Unique You · IT Teachers Edition
   Static, no backend, no personal data. Progress lives in localStorage.
   ========================================================== */
(function () {
  "use strict";

  /* ---------- Constants ---------- */
  var STORE_KEY = "sp365:v1";
  var MSG_CACHE_KEY = "sp365:messages-cache";
  var MESSAGES_URL = "data/messages.json";
  var TOTAL_DAYS = 365;
  var DAY_MS = 86400000;
  // Asia/Riyadh is UTC+3 all year (no daylight saving), so a fixed offset gives
  // the exact Riyadh calendar date on every device, whatever its own timezone.
  var RIYADH_OFFSET_MS = 3 * 3600000;
  var CHARGE_MS = 2600;

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var CHARGE_LINES = [
    "Connecting to positive energy...",
    "Restoring your happiness...",
    "Loading your daily inspiration...",
    "Recharging your soul..."
  ];

  // Used only if data/messages.json cannot be loaded and nothing is cached.
  var FALLBACK_MESSAGES = [
    { day: 1, arabic: "تذكّري دائمًا أن بصمتكِ في حياة الآخرين أجمل بكثير مما تتخيلين.", english: "Never underestimate the beautiful impact you leave on others.", category: "self-worth" },
    { day: 2, arabic: "أعيدي تشغيل أفكاركِ، وليس أحلامكِ.", english: "Restart your thoughts, not your dreams.", category: "tech-inspired" },
    { day: 3, arabic: "الراحة ليست خطأ في النظام، بل جزء من نجاحه.", english: "Rest is not a system error. It is part of success.", category: "rest" },
    { day: 4, arabic: "احفظي اللحظات الجميلة، واحذفي ما يثقل قلبكِ.", english: "Save the beautiful moments. Delete what weighs you down.", category: "tech-inspired" },
    { day: 5, arabic: "أنتِ تستحقين نفس الطاقة الجميلة التي تمنحينها للآخرين.", english: "You deserve the same beautiful energy you give to others.", category: "self-worth" }
  ];

  /* ---------- Storage (with in-memory fallback for private modes) ---------- */
  var memoryStore = {};
  function lsGet(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return Object.prototype.hasOwnProperty.call(memoryStore, k) ? memoryStore[k] : null; }
  }
  function lsSet(k, v) {
    try { window.localStorage.setItem(k, v); } catch (e) { memoryStore[k] = v; }
  }

  var DEFAULT_STATE = { onboarded: false, startDay: null, startDate: null, favorites: [], sound: false, celebrated: null };
  var state = loadState();

  function loadState() {
    var s = {};
    try { s = JSON.parse(lsGet(STORE_KEY) || "{}") || {}; } catch (e) { s = {}; }
    var out = {};
    for (var k in DEFAULT_STATE) out[k] = Object.prototype.hasOwnProperty.call(s, k) ? s[k] : DEFAULT_STATE[k];
    if (!Array.isArray(out.favorites)) out.favorites = [];
    out.favorites = out.favorites.filter(function (d) { return Number.isInteger(d) && d >= 1 && d <= TOTAL_DAYS; });
    if (out.onboarded && !Number.isInteger(out.startDay)) { out.startDay = todayIndex(); out.startDate = isoFromIndex(out.startDay); }
    return out;
  }
  function saveState() { lsSet(STORE_KEY, JSON.stringify(state)); }

  /* ---------- Calendar logic (Asia/Riyadh) ---------- */
  function todayIndex(now) {
    return Math.floor(((now == null ? Date.now() : now) + RIYADH_OFFSET_MS) / DAY_MS);
  }
  function isoFromIndex(idx) { return new Date(idx * DAY_MS).toISOString().slice(0, 10); }
  function msUntilNextDay(now) {
    now = now == null ? Date.now() : now;
    return (todayIndex(now) + 1) * DAY_MS - RIYADH_OFFSET_MS - now;
  }
  function getJourney(now) {
    var today = todayIndex(now);
    var elapsed = Math.max(0, today - state.startDay); // never negative, even if the device clock moved back
    return {
      todayIdx: today,
      elapsed: elapsed,
      cycle: Math.floor(elapsed / TOTAL_DAYS) + 1,
      day: (elapsed % TOTAL_DAYS) + 1
    };
  }
  // Calendar index of the most recent date on which `day` was unlocked.
  function indexForDay(day, j) {
    var cycleStart = state.startDay + (j.cycle - 1) * TOTAL_DAYS;
    return day <= j.day ? cycleStart + day - 1 : cycleStart - TOTAL_DAYS + day - 1;
  }
  function isUnlocked(day, j) { return day >= 1 && day <= TOTAL_DAYS && (j.cycle > 1 || day <= j.day); }

  var fmtAr, fmtEn, fmtShortEn;
  try { fmtAr = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); }
  catch (e) { fmtAr = null; }
  try {
    fmtEn = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    fmtShortEn = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  } catch (e) { fmtEn = fmtShortEn = null; }
  function fmt(f, idx) { var d = new Date(idx * DAY_MS); return f ? f.format(d) : d.toISOString().slice(0, 10); }

  /* ---------- Messages ---------- */
  var messages = null, byDay = {};
  function validMessages(data) {
    var list = data && Array.isArray(data.messages) ? data.messages : Array.isArray(data) ? data : null;
    if (!list) return null;
    list = list.filter(function (m) {
      return m && Number.isInteger(m.day) && m.day >= 1 && m.day <= TOTAL_DAYS &&
        typeof m.arabic === "string" && m.arabic.trim() && typeof m.english === "string" && m.english.trim();
    });
    return list.length ? list : null;
  }
  function setMessages(list) {
    messages = list.slice().sort(function (a, b) { return a.day - b.day; });
    byDay = {};
    messages.forEach(function (m) { if (!byDay[m.day]) byDay[m.day] = m; });
  }
  function msgFor(day) {
    return byDay[day] || messages[(day - 1) % messages.length];
  }
  var messagesReady = (function () {
    var p = window.fetch ? fetch(MESSAGES_URL, { cache: "no-cache" }) : Promise.reject(new Error("no fetch"));
    return p.then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        var list = validMessages(data);
        if (!list) throw new Error("Invalid messages file");
        setMessages(list);
        try { lsSet(MSG_CACHE_KEY, JSON.stringify({ messages: list })); } catch (e) { /* quota: ignore */ }
      })
      .catch(function (err) {
        console.warn("[SOUL POWER 365] Could not load messages:", err);
        var cached = null;
        try { cached = validMessages(JSON.parse(lsGet(MSG_CACHE_KEY) || "null")); } catch (e) { cached = null; }
        setMessages(cached || FALLBACK_MESSAGES);
        if (!cached) toast("تعذّر تحميل الرسائل، تأكدي من الاتصال بالإنترنت. · Couldn't load messages — please check your connection.", 5000);
      });
  })();

  /* ---------- Helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function pad3(n) { return ("00" + n).slice(-3); }
  function pad2(n) { return ("0" + n).slice(-2); }
  var toastTimer;
  function toast(text, ms) {
    var t = $("toast");
    if (!t) return;
    t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 2600);
  }
  function siteUrl() { return location.origin + location.pathname; }
  function whatsappHref(day) {
    var m = msgFor(day);
    var text = "✨ SOUL POWER 365 – Unique You\n" + "Day " + pad3(day) + " / 365\n\n" + m.arabic + "\n\n" + m.english +
      "\n\n💜 Not for your phone. For your soul.\n" + siteUrl();
    return "https://wa.me/?text=" + encodeURIComponent(text);
  }

  /* ---------- Fingerprint SVG ---------- */
  var HEART_D = "M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.9 5c2 0 3.4 1.1 5.1 3 1.7-1.9 3.1-3 5.1-3 3.6 0 5.7 3.6 4.4 6.8C19.5 16.4 12 21 12 21z";
  var fpCount = 0;
  function fingerprintSVG(opts) {
    opts = opts || {};
    var uid = "fp" + (++fpCount);
    var cx = 120, cy = 106;
    var radii = opts.mini ? [30, 46, 62, 78] : [28, 37, 46, 55, 64, 73, 82];
    var splits = { 2: 215, 4: 300, 5: 250, 6: 330 };
    var lav = "#C8A9EE", pink = "#F0BBD9";
    function pt(rx, ry, deg) {
      var a = deg * Math.PI / 180;
      return (cx + rx * Math.cos(a)).toFixed(2) + " " + (cy + ry * Math.sin(a)).toFixed(2);
    }
    function arc(rx, ry, a1, a2) {
      return "M" + pt(rx, ry, a1) + " A" + rx + " " + ry + " 0 " + (a2 - a1 > 180 ? 1 : 0) + " 1 " + pt(rx, ry, a2);
    }
    var ridges = "";
    radii.forEach(function (r, i) {
      var rx = r, ry = r * 1.1;
      var a1 = 118 + (i % 2) * 10 + i * 2, a2 = 424 - i * 3 - (i % 3) * 7;
      var segs = [[a1, a2]];
      if (!opts.mini && splits[i]) segs = [[a1, splits[i] - 7], [splits[i] + 7, a2]];
      segs.forEach(function (s) {
        ridges += '<path class="fp-ridge" pathLength="1" d="' + arc(rx, ry, s[0], s[1]) + '" fill="none" stroke="' + lav +
          '" stroke-width="' + (opts.mini ? 6 : 3.2) + '" stroke-linecap="round"/>';
      });
    });
    var circuits = "";
    if (!opts.mini) {
      var traces = [
        "M8 74 H26 L36 84 V110", "M4 128 H22 L30 120", "M14 168 L30 152 H40",
        "M232 74 H214 L204 84 V110", "M236 128 H218 L210 120", "M226 168 L210 152 H200"
      ];
      var nodes = [[8, 74], [4, 128], [14, 168], [232, 74], [236, 128], [226, 168], [36, 110], [204, 110]];
      traces.forEach(function (d) { circuits += '<path class="fp-circuit" d="' + d + '" fill="none" stroke="' + lav + '" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>'; });
      nodes.forEach(function (n) { circuits += '<circle class="fp-node" cx="' + n[0] + '" cy="' + n[1] + '" r="4" fill="#251B35" stroke="' + lav + '" stroke-width="2"/>'; });
    }
    var heartScale = opts.mini ? 2.1 : 1.55;
    var glow = opts.glow ? ' filter="url(#' + uid + 'g)"' : "";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 220" role="img" aria-hidden="true">' +
      "<defs>" +
      '<linearGradient id="' + uid + 's" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + pink + '" stop-opacity="0"/><stop offset=".5" stop-color="' + pink + '" stop-opacity=".9"/><stop offset="1" stop-color="' + pink + '" stop-opacity="0"/></linearGradient>' +
      '<filter id="' + uid + 'g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      "</defs>" +
      circuits + '<g class="fp-ridges">' + ridges + "</g>" +
      '<rect class="fp-scanline" x="28" y="100" width="184" height="10" rx="5" fill="url(#' + uid + 's)" opacity="0"/>' +
      '<g class="fp-heart-g"><path class="fp-heart" d="' + HEART_D + '" transform="translate(' + cx + " " + (cy + 1) + ") scale(" + heartScale + ') translate(-12 -13)" fill="' +
      (opts.lit ? pink : "rgba(240,187,217,.18)") + '" stroke="' + pink + '" stroke-width="' + (opts.mini ? 2.4 : 2) + '"' + glow + "/></g>" +
      "</svg>";
  }
  function mountFingerprints() {
    document.querySelectorAll("[data-fp]").forEach(function (el) {
      el.innerHTML = fingerprintSVG({ mini: el.getAttribute("data-fp") === "mini" });
      if (el.getAttribute("data-fp") === "mini" || el.getAttribute("data-fp") === "today") el.classList.add("lit");
    });
  }
  function restartFingerprint(el) {
    el.classList.remove("lit");
    el.innerHTML = fingerprintSVG({});
  }

  /* ---------- Sound (Web Audio, off by default, no files needed) ---------- */
  var actx = null;
  function audio() {
    if (!state.sound) return null;
    try {
      if (!actx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; actx = new AC(); }
      if (actx.state === "suspended") actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function playCharge(ms) {
    var a = audio(); if (!a) return;
    try {
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime, d = ms / 1000;
      o.type = "sine"; o.frequency.setValueAtTime(196, t); o.frequency.exponentialRampToValueAtTime(587, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.05);
    } catch (e) { /* ignore */ }
  }
  function playChime() {
    var a = audio(); if (!a) return;
    try {
      [1046.5, 1318.5, 1568, 2093].forEach(function (f, i) {
        var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * 0.11;
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1.2);
      });
    } catch (e) { /* ignore */ }
  }
  function syncSoundBtn() {
    var b = $("btn-sound");
    b.setAttribute("aria-pressed", state.sound ? "true" : "false");
    b.setAttribute("aria-label", state.sound ? "Sound on / الصوت مفعّل" : "Sound off / الصوت مغلق");
  }

  /* ---------- Screens & routing ---------- */
  var current = null, charging = false;
  function showScreen(name) {
    document.querySelectorAll(".screen").forEach(function (s) { s.classList.toggle("active", s.id === "screen-" + name); });
    var chrome = name !== "welcome" && name !== "charging";
    $("topbar").hidden = !chrome;
    $("bottom-nav").hidden = !chrome;
    $("app").classList.toggle("no-nav", !chrome);
    document.querySelectorAll(".bottom-nav a").forEach(function (a) {
      var on = a.getAttribute("data-nav") === name;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (current !== name) { window.scrollTo(0, 0); }
    current = name;
  }
  function route() {
    if (charging) return;
    var h = (location.hash || "").replace("#", "");
    if (!state.onboarded) { showWelcome(false); return; }
    if (h === "about") showWelcome(true);
    else if (h === "journey") renderJourney();
    else if (h === "favorites") renderFavorites();
    else renderToday(false);
  }

  /* ---------- Welcome ---------- */
  var welcomeTimer;
  function showWelcome(revisit) {
    showScreen("welcome");
    $("start-ar").textContent = revisit ? "العودة إلى رسالتي" : "ابدئي رحلتكِ";
    $("start-en").textContent = revisit ? "Back to My Message" : "Start Your Journey";
    var fp = document.querySelector("#screen-welcome .fp-wrap");
    var label = document.querySelector(".scan-label");
    var reveals = document.querySelectorAll("#screen-welcome .reveal");
    restartFingerprint(fp); fp.classList.add("fp-scan");
    label.classList.remove("done");
    reveals.forEach(function (r) { r.classList.remove("in"); });
    clearTimeout(welcomeTimer);
    welcomeTimer = setTimeout(function () {
      fp.classList.add("lit"); label.classList.add("done");
      reveals.forEach(function (r) { r.classList.add("in"); });
    }, reduceMotion ? 0 : 1900);
  }
  function onStart() {
    if (!state.onboarded) {
      state.onboarded = true;
      state.startDay = todayIndex();
      state.startDate = isoFromIndex(state.startDay);
      saveState();
      history.replaceState(null, "", "#today");
      runCharging();
    } else {
      location.hash = "#today";
    }
  }

  /* ---------- Charging ---------- */
  var chargeRaf, chargeFinish;
  function runCharging() {
    charging = true;
    showScreen("charging");
    var fp = document.querySelector("#screen-charging .fp-wrap");
    restartFingerprint(fp); fp.classList.add("fp-charge");
    var fill = document.querySelector("#charge-battery .battery-fill");
    var bar = document.querySelector("#charge-battery .battery");
    var pctEl = $("charge-pct"), msgEl = $("charge-msg"), doneEl = $("charge-done"), orbit = document.querySelector(".energy-orbit");
    doneEl.hidden = true; msgEl.hidden = false; orbit.style.opacity = "1";
    var duration = reduceMotion ? 500 : CHARGE_MS;
    var start = null, lineIdx = -1, finished = false;
    playCharge(duration);

    function setLine(i) {
      if (i === lineIdx) return;
      lineIdx = i;
      if (reduceMotion) { msgEl.textContent = CHARGE_LINES[i]; return; }
      msgEl.classList.add("swap");
      setTimeout(function () { msgEl.textContent = CHARGE_LINES[i]; msgEl.classList.remove("swap"); }, 150);
    }
    function setPct(p) {
      fill.style.width = "calc(" + p + "% - " + (p / 10).toFixed(1) + "px)";
      pctEl.textContent = p;
      bar.setAttribute("aria-valuenow", p);
    }
    setPct(0); msgEl.textContent = CHARGE_LINES[0]; lineIdx = 0;

    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / duration);
      var eased = 1 - Math.pow(1 - t, 2.2);
      var p = Math.round(eased * 100);
      setPct(p);
      setLine(Math.min(3, Math.floor(t * 4)));
      if (t < 1) chargeRaf = requestAnimationFrame(step); else finish();
    }
    function finish() {
      if (finished) return; finished = true;
      cancelAnimationFrame(chargeRaf);
      setPct(100);
      msgEl.hidden = true; doneEl.hidden = false; orbit.style.opacity = "0";
      fp.classList.add("lit");
      playChime();
      messagesReady.then(function () {
        setTimeout(function () {
          charging = false;
          var h = location.hash;
          if (h === "#journey" || h === "#favorites") route(); else renderToday(true);
        }, reduceMotion ? 300 : 1100);
      });
    }
    chargeFinish = finish;
    chargeRaf = requestAnimationFrame(step);
  }

  /* ---------- Today ---------- */
  var renderedDayKey = null;
  function renderToday(reveal) {
    if (!messages) { messagesReady.then(function () { renderToday(reveal); }); return; }
    showScreen("today");
    var j = getJourney();
    var m = msgFor(j.day);
    renderedDayKey = j.todayIdx;
    $("day-num").textContent = pad3(j.day);
    var cb = $("cycle-badge");
    cb.hidden = j.cycle < 2;
    cb.textContent = "Cycle " + j.cycle + " · الدورة " + j.cycle;
    $("date-ar").textContent = fmt(fmtAr, j.todayIdx);
    $("date-en").textContent = fmt(fmtEn, j.todayIdx);
    $("msg-ar").textContent = m.arabic;
    $("msg-en").textContent = m.english;
    var card = $("message-card");
    if (reveal && !reduceMotion) { card.classList.remove("reveal-msg"); void card.offsetWidth; card.classList.add("reveal-msg"); }
    $("btn-share").href = whatsappHref(j.day);
    syncFavBtn(j.day);
    var pct = Math.round(j.day / TOTAL_DAYS * 100);
    $("progress-pct").textContent = pct + "%";
    $("progress-bar").setAttribute("aria-valuenow", j.day);
    var pf = $("progress-fill");
    if (reveal) { pf.style.width = "0"; void pf.offsetWidth; }
    requestAnimationFrame(function () { pf.style.width = Math.max(1.5, j.day / TOTAL_DAYS * 100) + "%"; });

    var isFinal = j.day === TOTAL_DAYS;
    $("celebration").hidden = !isFinal;
    if (isFinal && reveal) {
      state.celebrated = j.cycle + ":" + j.todayIdx; saveState();
      setTimeout(confetti, 300);
    }
    tick();
  }
  function syncFavBtn(day) {
    var on = state.favorites.indexOf(day) !== -1;
    var b = $("btn-fav");
    b.setAttribute("aria-pressed", on ? "true" : "false");
    $("fav-ar").textContent = on ? "في المفضلة" : "أضيفي للمفضلة";
    $("fav-en").textContent = on ? "Saved to Favorites" : "Add to Favorites";
  }
  function toggleFav(day) {
    var i = state.favorites.indexOf(day);
    if (i === -1) { state.favorites.push(day); toast("💜 أُضيفت إلى المفضلة · Added to favorites"); }
    else { state.favorites.splice(i, 1); toast("أُزيلت من المفضلة · Removed from favorites"); }
    saveState();
    return i === -1;
  }

  /* ---------- Countdown & day rollover ---------- */
  function tick() {
    if (!state.onboarded) return;
    var ms = msUntilNextDay();
    var s = Math.floor(ms / 1000);
    $("cd-h").textContent = pad2(Math.floor(s / 3600));
    $("cd-m").textContent = pad2(Math.floor(s % 3600 / 60));
    $("cd-s").textContent = pad2(s % 60);
    if (renderedDayKey !== null && todayIndex() !== renderedDayKey && !charging) {
      renderedDayKey = todayIndex();
      if (current === "today") { renderToday(true); toast("✨ رسالة جديدة بانتظاركِ! · A new message is here!", 4000); }
      else if (current === "journey") renderJourney();
    }
  }

  /* ---------- Journey & favorites ---------- */
  var ICON_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-6.5-4-8.2-8C2.7 9.3 4.5 6 7.6 6c1.8 0 3 1 4.4 2.6C13.4 7 14.6 6 16.4 6c3.1 0 4.9 3.3 3.8 6-1.7 4-8.2 8-8.2 8z"/></svg>';
  var ICON_WA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.6a8.2 8.2 0 0 1-12.2 7.1L4 20l1.3-3.7A8.2 8.2 0 1 1 20 11.6z"/></svg>';
  var ICON_IMG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="3"/><circle cx="9.5" cy="9" r="1.8"/><path d="M4.5 17l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/></svg>';
  function cardHTML(day, j, isToday) {
    var m = msgFor(day), fav = state.favorites.indexOf(day) !== -1;
    return '<article class="glass msg-item' + (isToday ? " today" : "") + '">' +
      '<header><span class="tag">DAY ' + pad3(day) + "<small>" + esc(fmt(fmtShortEn, indexForDay(day, j))) + (isToday ? " · Today" : "") + "</small></span>" +
      '<span class="row">' +
      '<button class="mini-btn" type="button" data-fav="' + day + '" aria-pressed="' + fav + '" aria-label="Favorite day ' + day + ' / مفضلة">' + ICON_HEART + "</button>" +
      '<button class="mini-btn" type="button" data-img="' + day + '" aria-label="Save image for day ' + day + ' / حفظ صورة">' + ICON_IMG + "</button>" +
      '<a class="mini-btn" href="' + esc(whatsappHref(day)) + '" target="_blank" rel="noopener" aria-label="Share day ' + day + ' on WhatsApp / مشاركة">' + ICON_WA + "</a>" +
      "</span></header>" +
      '<p class="ar-t">' + esc(m.arabic) + "</p>" +
      '<p class="en-t" lang="en" dir="ltr">' + esc(m.english) + "</p></article>";
  }
  function renderJourney() {
    if (!messages) { messagesReady.then(renderJourney); return; }
    showScreen("journey");
    var j = getJourney();
    var unlocked = j.cycle > 1 ? TOTAL_DAYS : j.day;
    var html = "";
    if (j.cycle === 1 && j.day < TOTAL_DAYS) {
      var h = Math.floor(msUntilNextDay() / 3600000), mi = Math.floor(msUntilNextDay() % 3600000 / 60000);
      html += '<div class="glass msg-item locked"><svg class="lock-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>' +
        '<span class="tag" lang="en">DAY ' + pad3(j.day + 1) + "</span>" +
        "<p>تُفتح بعد <bdi>" + h + "</bdi> ساعة و <bdi>" + mi + "</bdi> دقيقة</p><p lang=\"en\" dir=\"ltr\">Unlocks in " + h + "h " + mi + "m · " + (TOTAL_DAYS - j.day) + " messages waiting for you</p></div>";
    }
    var order = [];
    for (var d = j.day; d >= 1; d--) order.push(d);
    if (j.cycle > 1) for (var d2 = TOTAL_DAYS; d2 > j.day; d2--) order.push(d2);
    order.forEach(function (d) { html += cardHTML(d, j, d === j.day); });
    $("journey-list").innerHTML = html;
    $("journey-sub").innerHTML = "فتحتِ <b>" + unlocked + "</b> من 365 رسالة" + '<br><span class="en" lang="en" dir="ltr">' + unlocked + " of 365 messages unlocked</span>";
  }
  function renderFavorites() {
    if (!messages) { messagesReady.then(renderFavorites); return; }
    showScreen("favorites");
    var j = getJourney();
    var favs = state.favorites.filter(function (d) { return isUnlocked(d, j); }).sort(function (a, b) { return b - a; });
    $("fav-list").innerHTML = favs.length ? favs.map(function (d) { return cardHTML(d, j, d === j.day); }).join("") :
      '<div class="glass empty"><span class="big-heart" aria-hidden="true">💜</span>لم تضيفي أي رسالة بعد.<br>اضغطي على القلب لحفظ الرسائل التي تلامس قلبكِ.' +
      '<br><span class="en" lang="en" dir="ltr">No favorites yet. Tap the heart to keep the messages that touch your heart.</span></div>';
  }
  function onListClick(e) {
    var favBtn = e.target.closest("[data-fav]");
    if (favBtn) {
      var day = +favBtn.getAttribute("data-fav");
      var on = toggleFav(day);
      favBtn.setAttribute("aria-pressed", on ? "true" : "false");
      if (current === "favorites" && !on) renderFavorites();
      return;
    }
    var imgBtn = e.target.closest("[data-img]");
    if (imgBtn) saveImage(+imgBtn.getAttribute("data-img"));
  }

  /* ---------- Branded image (1080×1920, story format) ---------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function wrap(ctx, text, maxW) {
    var words = text.split(/\s+/), lines = [], line = "";
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }
  function loadSvgImage(svg) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () { res(img); };
      img.onerror = rej;
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }
  function makeImage(day) {
    var m = msgFor(day);
    var W = 1080, H = 1920;
    var c = document.createElement("canvas"); c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    var fontsReady = document.fonts && document.fonts.load ?
      Promise.all(["700 60px Cairo", "600 40px Poppins", "italic 400 40px Poppins", "700 40px Poppins", "italic 500 40px Poppins"].map(function (f) { return document.fonts.load(f).catch(function () {}); })) : Promise.resolve();
    return fontsReady.then(function () { return loadSvgImage(fingerprintSVG({ lit: true, glow: true })); }).then(function (fpImg) {
      // Background
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#251B35"); g.addColorStop(.55, "#39294C"); g.addColorStop(1, "#251B35");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      [[540, 360, 620, "rgba(200,169,238,0.30)"], [1000, 1250, 560, "rgba(240,187,217,0.16)"], [60, 1650, 520, "rgba(139,92,246,0.22)"]].forEach(function (b) {
        var rg = ctx.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]);
        rg.addColorStop(0, b[3]); rg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      });
      // Circuit accents
      ctx.strokeStyle = "rgba(200,169,238,0.28)"; ctx.lineWidth = 3; ctx.lineCap = "round";
      [[[0, 120], [120, 120], [170, 170], [170, 260]], [[1080, 1780], [950, 1780], [900, 1730], [900, 1660]], [[1080, 160], [990, 160], [950, 200]], [[0, 1700], [90, 1700], [130, 1740]]].forEach(function (pts) {
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.stroke();
        var e = pts[pts.length - 1]; ctx.beginPath(); ctx.arc(e[0], e[1], 8, 0, Math.PI * 2); ctx.fillStyle = "#251B35"; ctx.fill(); ctx.stroke();
      });
      // Sparkles
      for (var i = 0; i < 46; i++) {
        var sx = (i * 197) % W, sy = (i * 331) % H, sr = 1.5 + (i % 4);
        ctx.fillStyle = i % 3 ? "rgba(200,169,238,0.45)" : "rgba(240,187,217,0.55)";
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      // Logo
      ctx.fillStyle = "#FFF8EE"; ctx.font = "700 70px Poppins, sans-serif";
      ctx.fillText("SOUL POWER 365", W / 2, 190);
      ctx.fillStyle = "#C8A9EE"; ctx.font = "italic 500 46px Poppins, sans-serif";
      ctx.fillText("— Unique You —", W / 2, 258);
      // Fingerprint
      var fw = 470, fh = fw * 220 / 240;
      ctx.drawImage(fpImg, (W - fw) / 2, 300, fw, fh);
      // Battery
      var bx = W / 2 - 110, by = 300 + fh + 30, bw = 190, bh = 70;
      ctx.shadowColor = "rgba(200,169,238,0.8)"; ctx.shadowBlur = 24;
      ctx.lineWidth = 6; ctx.strokeStyle = "#C8A9EE"; roundRect(ctx, bx, by, bw, bh, 16); ctx.stroke();
      ctx.shadowBlur = 0;
      var bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      bg.addColorStop(0, "#8B5CF6"); bg.addColorStop(.5, "#C8A9EE"); bg.addColorStop(1, "#F0BBD9");
      ctx.fillStyle = bg; roundRect(ctx, bx + 10, by + 10, bw - 20, bh - 20, 8); ctx.fill();
      ctx.fillStyle = "#C8A9EE"; roundRect(ctx, bx + bw + 4, by + 22, 14, 26, 5); ctx.fill();
      ctx.fillStyle = "#F0BBD9"; ctx.font = "700 40px Poppins, sans-serif"; ctx.textAlign = "left";
      ctx.fillText("100%", bx + bw + 34, by + 50); ctx.textAlign = "center";
      // Day pill
      var py = by + bh + 50, label = "DAY " + pad3(day) + " / 365";
      ctx.font = "600 40px Poppins, sans-serif";
      var pw = ctx.measureText(label).width + 90;
      ctx.fillStyle = "rgba(200,169,238,0.16)"; ctx.strokeStyle = "rgba(200,169,238,0.55)"; ctx.lineWidth = 2.5;
      roundRect(ctx, (W - pw) / 2, py, pw, 76, 38); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#FFF8EE"; ctx.fillText(label, W / 2, py + 52);

      // Message card
      var cardX = 70, cardW = W - 140, inner = cardW - 120, cardY = py + 120;
      var arSize = 64, arLines, enSize = 42, enLines;
      ctx.direction = "rtl";
      do { ctx.font = "700 " + arSize + "px Cairo, sans-serif"; arLines = wrap(ctx, m.arabic, inner); arSize -= 4; } while (arLines.length > 6 && arSize > 36);
      arSize += 4;
      ctx.direction = "ltr";
      do { ctx.font = "italic 400 " + enSize + "px Poppins, sans-serif"; enLines = wrap(ctx, m.english, inner); enSize -= 2; } while (enLines.length > 4 && enSize > 28);
      enSize += 2;
      var arLH = arSize * 1.7, enLH = enSize * 1.5;
      var contentH = arLines.length * arLH + 90 + enLines.length * enLH;
      var footerTop = 1690;
      var cardH = Math.min(footerTop - 40 - cardY, contentH + 140);
      ctx.fillStyle = "rgba(255,248,238,0.08)"; ctx.strokeStyle = "rgba(200,169,238,0.45)"; ctx.lineWidth = 2.5;
      ctx.shadowColor = "rgba(10,4,20,0.5)"; ctx.shadowBlur = 40;
      roundRect(ctx, cardX, cardY, cardW, cardH, 48); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
      var ty = cardY + (cardH - contentH) / 2 + arLH * 0.72;
      ctx.fillStyle = "#FFF8EE"; ctx.direction = "rtl"; ctx.font = "700 " + arSize + "px Cairo, sans-serif";
      arLines.forEach(function (l, k) { ctx.fillText("\u200F" + l + "\u200F", W / 2, ty + k * arLH); });
      var dy = ty + (arLines.length - 1) * arLH + 62;
      ctx.direction = "ltr";
      var lg = ctx.createLinearGradient(cardX + 80, 0, W - cardX - 80, 0);
      lg.addColorStop(0, "rgba(200,169,238,0)"); lg.addColorStop(.5, "rgba(200,169,238,0.9)"); lg.addColorStop(1, "rgba(200,169,238,0)");
      ctx.strokeStyle = lg; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(cardX + 80, dy); ctx.lineTo(W / 2 - 40, dy); ctx.moveTo(W / 2 + 40, dy); ctx.lineTo(W - cardX - 80, dy); ctx.stroke();
      ctx.shadowColor = "rgba(240,187,217,0.9)"; ctx.shadowBlur = 16;
      ctx.fillStyle = "#F0BBD9"; ctx.font = "700 40px sans-serif"; ctx.fillText("♥", W / 2, dy + 14); ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,248,238,0.82)"; ctx.font = "italic 400 " + enSize + "px Poppins, sans-serif";
      var ey = dy + 46 + enLH * 0.7;
      enLines.forEach(function (l, k) { ctx.fillText(l, W / 2, ey + k * enLH); });

      // Footer
      ctx.fillStyle = "#FFF8EE"; ctx.font = "500 40px Poppins, sans-serif";
      ctx.fillText("Not for your phone.", W / 2, footerTop + 30);
      ctx.fillStyle = "#F0BBD9"; ctx.font = "700 44px Poppins, sans-serif";
      ctx.fillText("For your soul.", W / 2, footerTop + 90);
      ctx.fillStyle = "rgba(255,248,238,0.6)"; ctx.font = "500 28px Poppins, sans-serif";
      ctx.fillText("SOUL POWER 365 – Unique You · Made with love. Powered by technology.", W / 2, footerTop + 165);
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error("toBlob failed")); }, "image/png"); });
    });
  }
  var lastUrl = null, busy = false;
  function saveImage(day) {
    if (busy) return; busy = true;
    toast("✨ جارٍ تجهيز صورتكِ... · Creating your image...", 1800);
    makeImage(day).then(function (blob) {
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastUrl = URL.createObjectURL(blob);
      var name = "soul-power-365-day-" + pad3(day) + ".png";
      $("image-preview").src = lastUrl;
      var dl = $("btn-image-download"); dl.href = lastUrl; dl.setAttribute("download", name);
      var shareBtn = $("btn-image-share");
      var file = null;
      try { file = new File([blob], name, { type: "image/png" }); } catch (e) { file = null; }
      var canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      shareBtn.hidden = !canShare;
      shareBtn.onclick = function () {
        navigator.share({ files: [file], title: "SOUL POWER 365", text: "Not for your phone. For your soul. 💜" }).catch(function () {});
      };
      openModal();
    }).catch(function (err) {
      console.error(err);
      toast("تعذّر إنشاء الصورة، حاولي مرة أخرى. · Couldn't create the image, please try again.", 4000);
    }).then(function () { busy = false; });
  }
  var lastFocus = null;
  function openModal() {
    lastFocus = document.activeElement;
    var m = $("image-modal"); m.hidden = false;
    m.querySelector("[data-close]").focus();
  }
  function closeModal() {
    $("image-modal").hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------- Background particles ---------- */
  function startParticles() {
    var cv = $("particles"), ctx = cv.getContext("2d");
    var dpr = Math.min(2, window.devicePixelRatio || 1), W, H, parts = [];
    function size() { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function make(randomY) {
      return { x: Math.random() * W, y: randomY ? Math.random() * H : H + 10, r: .6 + Math.random() * 1.8, v: .15 + Math.random() * .45,
        a: .2 + Math.random() * .5, heart: Math.random() < .12, drift: Math.random() * Math.PI * 2, c: Math.random() < .5 ? "200,169,238" : "240,187,217" };
    }
    size();
    var n = W < 600 ? 30 : 48;
    for (var i = 0; i < n; i++) parts.push(make(true));
    function draw(move) {
      ctx.clearRect(0, 0, W, H);
      parts.forEach(function (p, idx) {
        if (move) { p.y -= p.v; p.drift += .01; p.x += Math.sin(p.drift) * .2; if (p.y < -12) parts[idx] = make(false); }
        ctx.fillStyle = "rgba(" + p.c + "," + p.a + ")";
        if (p.heart) { ctx.font = (8 + p.r * 4) + "px sans-serif"; ctx.fillText("♥", p.x, p.y); }
        else { ctx.shadowColor = "rgba(" + p.c + ",.9)"; ctx.shadowBlur = 6; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
      });
    }
    window.addEventListener("resize", function () { size(); draw(false); });
    if (reduceMotion) { draw(false); return; }
    (function loop() { if (!document.hidden) draw(true); requestAnimationFrame(loop); })();
  }

  /* ---------- Confetti (Day 365) ---------- */
  function confetti() {
    if (reduceMotion) return;
    var cv = $("confetti"), ctx = cv.getContext("2d");
    var W = cv.width = window.innerWidth, H = cv.height = window.innerHeight;
    var colors = ["#C8A9EE", "#F0BBD9", "#FFF8EE", "#8B5CF6", "#E9D5FF"];
    var bits = [];
    for (var i = 0; i < 140; i++) bits.push({ x: W / 2 + (Math.random() - .5) * 120, y: H * .35, vx: (Math.random() - .5) * 11, vy: -Math.random() * 12 - 4,
      s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: colors[i % colors.length], heart: i % 6 === 0 });
    var t0 = performance.now();
    (function frame(now) {
      var t = now - t0;
      ctx.clearRect(0, 0, W, H);
      bits.forEach(function (b) {
        b.vy += .22; b.vx *= .99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.globalAlpha = Math.max(0, 1 - t / 4500); ctx.fillStyle = b.c;
        if (b.heart) { ctx.font = (b.s * 2.4) + "px sans-serif"; ctx.fillText("♥", 0, 0); } else ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
        ctx.restore();
      });
      if (t < 4500) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    })(t0);
  }

  /* ---------- Wire up ---------- */
  function init() {
    mountFingerprints();
    syncSoundBtn();
    startParticles();

    $("btn-start").addEventListener("click", onStart);
    $("btn-skip").addEventListener("click", function () { if (chargeFinish) chargeFinish(); });
    $("btn-about").addEventListener("click", function () { location.hash = "#about"; });
    $("btn-sound").addEventListener("click", function () {
      state.sound = !state.sound; saveState(); syncSoundBtn();
      if (state.sound) playChime();
      toast(state.sound ? "🔊 الصوت مفعّل · Sound on" : "🔇 الصوت مغلق · Sound off");
    });
    $("btn-fav").addEventListener("click", function () {
      var j = getJourney();
      toggleFav(j.day); syncFavBtn(j.day);
      var b = $("btn-fav"); b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    });
    $("btn-save").addEventListener("click", function () { saveImage(getJourney().day); });
    $("btn-recharge").addEventListener("click", runCharging);
    $("journey-list").addEventListener("click", onListClick);
    $("fav-list").addEventListener("click", onListClick);
    $("image-modal").addEventListener("click", function (e) { if (e.target === e.currentTarget || e.target.closest("[data-close]")) closeModal(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("image-modal").hidden) closeModal(); });
    window.addEventListener("hashchange", route);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });
    setInterval(tick, 1000);

    if (!state.onboarded) {
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
      showWelcome(false);
    } else {
      if (location.hash === "#about") history.replaceState(null, "", "#today");
      runCharging();
    }
  }

  // Test/debug hook (read-only helpers; cannot unlock future messages).
  window.SoulPower365 = { getJourney: function () { return state.onboarded ? getJourney() : null; }, todayIndex: todayIndex };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
