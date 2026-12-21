/* presence.js — "X other peaceful shrimp gazers online", under the player.
   Sends one thing: a random ID for this visit, every 30 s, and only while the
   video is playing in a visible tab. Never the watch time. */
(function () {
  "use strict";

  const URL_ = "https://elysium-cloud.onrender.com/presence";
  const BEAT_MS = 30000;
  const video = document.getElementById("elysium-stream");
  const line = document.getElementById("gazers");
  if (!video || !line) return;

  // Kept for the tab's life, so a reload doesn't count the viewer twice.
  function visitId() {
    const KEY = "elysium-presence";
    try { const old = sessionStorage.getItem(KEY); if (old) return old; } catch (e) {}
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (b) => b.toString(16).padStart(2, "0")).join("");
    try { sessionStorage.setItem(KEY, id); } catch (e) {}
    return id;
  }
  const id = visitId();

  let others = null;    // null = unknown, so the line stays hidden
  let timer = null, lastBeat = -Infinity;

  const watching = () => !video.paused && !video.error && !video.hidden &&
    video.readyState > 0 && document.visibilityState === "visible";

  function render() {
    line.hidden = others === null;
    if (others === null) return;
    const jp = typeof currentLang !== "undefined" && currentLang === "jp";
    if (others === 0) line.textContent = jp ? "やっと、エビとふたりきり。" : "Alone with the shrimp. At last.";
    else if (jp) line.textContent = `ほかに${others}人がのんびりエビを眺めています`;
    else line.textContent = `${others} other peaceful shrimp gazer${others === 1 ? "" : "s"} online`;
  }

  async function beat() {
    lastBeat = performance.now();
    const ctl = new AbortController();
    const giveUp = setTimeout(() => ctl.abort(), 10000);
    let n = null;
    try {
      const r = await fetch(URL_, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        signal: ctl.signal
      });
      const d = r.ok ? await r.json() : null;
      if (d && Number.isInteger(d.others) && d.others >= 0) n = d.others;
    } catch (e) {}
    clearTimeout(giveUp);
    others = watching() ? n : null;
    render();
  }

  // Start beating when watching begins, stop and hide the line when it ends.
  // A quick pause and play waits out the 30 s instead of sending an extra beat.
  function next() {
    timer = setTimeout(() => { beat(); next(); }, Math.max(0, lastBeat + BEAT_MS - performance.now()));
  }
  function sync() {
    if (watching()) {
      if (timer === null) next();
    } else {
      clearTimeout(timer);
      timer = null;
      others = null;
      render();
    }
  }

  ["playing", "pause", "emptied", "error"].forEach((ev) => video.addEventListener(ev, sync));
  document.addEventListener("visibilitychange", sync);
  // Runs after toggleLanguage(), so currentLang is already the new language.
  const langBtn = document.querySelector(".lang-toggle");
  if (langBtn) langBtn.addEventListener("click", render);
  sync();
})();
