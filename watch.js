/* watch.js — the viewer's own stats ("Your stats"), shown beside the LIVE badge.
   Everything here stays in this browser; nothing is sent anywhere. */
(function () {
  "use strict";

  const video = document.getElementById("elysium-stream");
  const toggle = document.getElementById("watch-toggle");
  const panel = document.getElementById("watch-stats");
  if (!video || !toggle || !panel) return;

  const KEY = "elysium-watch";          // localStorage: { total: seconds, visits }
  const VISIT_KEY = "elysium-visit";    // sessionStorage: { secs, seen: ms }
  const VISIT_GAP = 30 * 60 * 1000;     // away longer than this is a new visit

  // Storage can be blocked outright, in which case even touching it throws.
  function read(area, key) {
    try { return JSON.parse(window[area].getItem(key)) || {}; } catch (e) { return {}; }
  }
  function write(area, key, value) {
    try { window[area].setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  const num = (n) => (Number.isFinite(n) && n > 0 ? n : 0);

  // ---- this visit: survives a reload, not a new tab ---------------------------
  const prev = read("sessionStorage", VISIT_KEY);
  const resumed = Date.now() - num(prev.seen) < VISIT_GAP;
  let visit = resumed ? num(prev.secs) : 0;
  let unsaved = 0;    // seconds not yet added to the device total

  // Adds to what is stored now, so two open tabs don't overwrite each other.
  let saves = true;
  function save(newVisit) {
    const d = read("localStorage", KEY);
    const next = { total: num(d.total) + unsaved, visits: num(d.visits) + (newVisit ? 1 : 0) };
    saves = write("localStorage", KEY, next);
    if (saves) unsaved = 0;
    write("sessionStorage", VISIT_KEY, { secs: visit, seen: Date.now() });
  }
  save(!resumed);

  // ---- counting: visible, playing time only, as analytics.js does --------------
  let last = null, savedAt = performance.now();
  video.addEventListener("timeupdate", () => {
    const now = performance.now();
    if (last !== null && !video.paused && document.visibilityState === "visible") {
      const dt = (now - last) / 1000;
      if (dt > 0 && dt < 5) { visit += dt; unsaved += dt; }
    }
    last = now;
    if (now - savedAt > 5000) { savedAt = now; save(); }
  });
  video.addEventListener("pause", () => { last = null; save(); });
  document.addEventListener("visibilitychange", () => { last = null; save(); });
  window.addEventListener("pagehide", () => save());

  // ---- panel ------------------------------------------------------------------
  const jp = () => typeof currentLang !== "undefined" && currentLang === "jp";
  function fmt(secs) {
    const s = Math.floor(secs), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    const two = (n) => String(n).padStart(2, "0");
    if (h) return jp() ? `${h}時間${two(m)}分` : `${h}h ${two(m)}m`;
    return jp() ? `${m}分${two(s % 60)}秒` : `${m}m ${two(s % 60)}s`;
  }

  function render() {
    const name = jp() ? "あなたの記録" : "Your stats";
    toggle.setAttribute("aria-label", name);   // the visible label is hidden on phones
    panel.setAttribute("aria-label", name);
    if (panel.hidden) return;
    const d = read("localStorage", KEY);
    document.getElementById("ws-visit").textContent = fmt(visit);
    document.getElementById("ws-total").textContent = fmt(num(d.total) + unsaved);
    document.getElementById("ws-visits").textContent = num(d.visits);
    panel.querySelectorAll(".ws-saved").forEach((el) => { el.hidden = !saves; });
    panel.querySelector(".ws-unsaved").hidden = saves;
  }

  toggle.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute("aria-expanded", String(!panel.hidden));
    render();
  });
  // Runs after toggleLanguage(), so currentLang is already the new language.
  const langBtn = document.querySelector(".lang-toggle");
  if (langBtn) langBtn.addEventListener("click", render);
  setInterval(render, 1000);
  render();
})();
