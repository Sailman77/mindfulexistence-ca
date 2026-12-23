/* Mindful Existence — site interactions (no tracking, no network calls) */
(function () {
  "use strict";

  /* ---------- Mobile navigation ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* ---------- Five senses tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var selected = t === tab;
      t.setAttribute("aria-selected", selected ? "true" : "false");
      t.tabIndex = selected ? 0 : -1;
      var panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !selected;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab); });
    tab.addEventListener("keydown", function (e) {
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === "Home") next = tabs[0];
      if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });
  function openSense(name) {
    var tab = document.getElementById("tab-" + name);
    if (tab) selectTab(tab);
  }
  document.querySelectorAll("[data-sense-link]").forEach(function (a) {
    a.addEventListener("click", function () { openSense(a.getAttribute("data-sense-link")); });
  });
  if (location.hash.indexOf("#sense-") === 0) openSense(location.hash.slice(7));

  /* ---------- Epicure product filters ---------- */
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip[data-filter]"));
  var products = Array.prototype.slice.call(document.querySelectorAll(".product"));
  var status = document.getElementById("filter-status");
  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var f = chip.getAttribute("data-filter");
      chips.forEach(function (c) { c.setAttribute("aria-pressed", c === chip ? "true" : "false"); });
      var shown = 0;
      products.forEach(function (p) {
        var cats = (p.getAttribute("data-cats") || "").split(/\s+/);
        var show = f === "all" || cats.indexOf(f) !== -1;
        p.hidden = !show;
        if (show) shown++;
      });
      if (status) status.textContent = shown + " staple" + (shown === 1 ? "" : "s") + " shown";
    });
  });

  /* ---------- One-minute mindful pause ---------- */
  var TOTAL = 60;          // seconds
  var STEP = 12;           // seconds per grounding step (5 steps x 12 s = 60 s)
  var CYCLE = 10;          // breath cycle: 4 s in, 1 s hold, 5 s out
  var steps = [
    { n: 5, text: "Look around and notice 5 things you can see." },
    { n: 4, text: "Notice 4 things you can feel, like your feet on the floor or the chair beneath you." },
    { n: 3, text: "Listen for 3 sounds around you, near or far." },
    { n: 2, text: "Notice 2 things you can smell." },
    { n: 1, text: "Notice 1 thing you can taste, or take a slow sip of water." }
  ];

  var breath = document.getElementById("breath");
  var timeEl = document.getElementById("breath-time");
  var phaseEl = document.getElementById("timer-phase");
  var textEl = document.getElementById("timer-text");
  var bar = document.getElementById("progress-bar");
  var announce = document.getElementById("timer-announce");
  var startBtn = document.getElementById("timer-start");
  var resetBtn = document.getElementById("timer-reset");
  var chimeBox = document.getElementById("timer-chime");

  var running = false, finished = false, elapsed = 0, lastTick = 0, raf = null, lastStep = -1;
  var audioCtx = null;

  function fmt(s) {
    s = Math.max(0, Math.ceil(s));
    return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
  }
  function chime() {
    if (!chimeBox || !chimeBox.checked) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = "sine"; o.frequency.value = 528;
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1.6);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + 1.7);
    } catch (e) { /* audio not available */ }
  }
  function render() {
    var remaining = TOTAL - elapsed;
    timeEl.textContent = fmt(remaining);
    bar.style.width = Math.min(100, (elapsed / TOTAL) * 100) + "%";

    var stepIdx = Math.min(steps.length - 1, Math.floor(elapsed / STEP));
    var c = elapsed % CYCLE;
    var phase = c < 4 ? "in" : c < 5 ? "hold" : "out";
    breath.setAttribute("data-state", phase);
    phaseEl.textContent = phase === "in" ? "Breathe in" : phase === "hold" ? "Hold" : "Breathe out";
    textEl.textContent = steps[stepIdx].n + " · " + steps[stepIdx].text;
    if (stepIdx !== lastStep) {
      lastStep = stepIdx;
      if (announce) announce.textContent = "Step " + (stepIdx + 1) + " of 5: " + steps[stepIdx].text;
      if (stepIdx > 0) chime();
    }
  }
  function tick(now) {
    if (!running) return;
    elapsed += (now - lastTick) / 1000;
    lastTick = now;
    if (elapsed >= TOTAL) { complete(); return; }
    render();
    raf = requestAnimationFrame(tick);
  }
  function complete() {
    running = false; finished = true; elapsed = TOTAL;
    cancelAnimationFrame(raf);
    timeEl.textContent = "0:00";
    bar.style.width = "100%";
    breath.setAttribute("data-state", "done");
    phaseEl.textContent = "That's your minute.";
    textEl.textContent = "Take one more easy breath, and carry on with your day.";
    if (announce) announce.textContent = "The one-minute pause is complete.";
    startBtn.textContent = "Start again";
    chime();
  }
  function start() {
    if (finished) reset();
    running = true;
    lastTick = performance.now();
    startBtn.textContent = "Pause";
    resetBtn.disabled = false;
    raf = requestAnimationFrame(tick);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(raf);
    startBtn.textContent = "Resume";
  }
  function reset() {
    running = false; finished = false; elapsed = 0; lastStep = -1;
    cancelAnimationFrame(raf);
    breath.setAttribute("data-state", "idle");
    timeEl.textContent = "1:00";
    bar.style.width = "0%";
    phaseEl.textContent = "Ready when you are";
    textEl.textContent = "Press start and follow the circle as it grows and settles.";
    startBtn.textContent = "Start";
    resetBtn.disabled = true;
  }
  if (startBtn) {
    startBtn.addEventListener("click", function () { running ? pause() : start(); });
    resetBtn.addEventListener("click", reset);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && running) pause();
    });
  }

  /* ---------- Newsletter (CASL opt-in) ---------- */
  var form = document.getElementById("note-form");
  if (form) {
    var email = document.getElementById("note-email");
    var consent = document.getElementById("note-consent");
    var err = document.getElementById("note-error");
    var ok = document.getElementById("note-status");
    form.addEventListener("submit", function (e) {
      err.hidden = true; ok.hidden = true;
      var msg = "";
      if (!email.value.trim() || !email.checkValidity()) msg = "Please enter a valid email address.";
      else if (!consent.checked) msg = "Please tick the consent box to receive the Weekly Mindful Note.";
      if (msg) { e.preventDefault(); err.textContent = msg; err.hidden = false; return; }

      if (form.getAttribute("data-configured") === "true") return; // normal submit to the configured endpoint

      // Not configured: fall back to a pre-filled email so nothing is lost or sent silently.
      e.preventDefault();
      var name = (document.getElementById("note-name").value || "").trim();
      var body = "Hello Mindful Existence,\n\nI would like to receive the Weekly Mindful Note.\n\n" +
        "Email: " + email.value.trim() + "\n" + (name ? "First name: " + name + "\n" : "") +
        "Consent: Yes, I agree to receive the Weekly Mindful Note by email. I understand I can unsubscribe at any time.\n";
      window.location.href = "mailto:mindfulexistence.ca@gmail.com?subject=" +
        encodeURIComponent("Weekly Mindful Note signup") + "&body=" + encodeURIComponent(body);
      ok.textContent = "Thanks! Your email app should open with your signup request ready to send to Mindful Existence. Nothing is added until that email is sent.";
      ok.hidden = false;
    });
  }

  /* ---------- Footer year ---------- */
  var y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
})();
