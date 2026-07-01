/* ==========================================================================
   Teams -> Meet Style :: content.js  (v2.1)
   Changes from v2:
     - ONLY activates during an active call. We detect "in a call" by the
       presence of a Leave / Hang-up button (the pre-join / setup screen has
       "Join now" instead, so it is left completely untouched). Leaving the
       call reverts everything.
     - Buttons that carry a real text label (device pickers, "Background",
       etc.) are no longer forced into circles, so their text stops
       overflowing. Only icon-style controls get the circular treatment.
   ========================================================================== */

(function () {
  "use strict";

  const STATE = { enabled: true };
  let applied = false;       // whether Meet styling is currently applied
  let lastInCall = null;     // for debug logging on state change

  // Flip to false once everything works if the console noise bothers you.
  const DEBUG = true;
  const log = (...a) => { if (DEBUG) console.info("[Teams\u2192Meet]", ...a); };

  log("content script loaded on", location.href);

  const ICONS = {
    mic: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="9" y="2" width="6" height="12" rx="3" fill="#fff"/>
      <path d="M5 11a7 7 0 0 0 14 0" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/>
      <line x1="12" y1="18" x2="12" y2="22" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      <line x1="8" y1="22" x2="16" y2="22" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    micOff: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="9" y="2" width="6" height="12" rx="3" fill="#fff"/>
      <path d="M5 11a7 7 0 0 0 14 0" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/>
      <line x1="12" y1="18" x2="12" y2="22" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      <line x1="8" y1="22" x2="16" y2="22" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      <line x1="3" y1="3" x2="21" y2="21" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
    cam: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="6" width="14" height="12" rx="2.5" fill="#fff"/>
      <path d="M16 10l5-3v10l-5-3z" fill="#fff"/>
    </svg>`,
    camOff: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="6" width="14" height="12" rx="2.5" fill="#fff"/>
      <path d="M16 10l5-3v10l-5-3z" fill="#fff"/>
      <line x1="3" y1="3" x2="21" y2="21" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
    leave: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 15.5a11 11 0 0 0-16 0l1.8 2.2a1.5 1.5 0 0 0 2 .3l1.6-1a1.2 1.2 0 0 0 .5-1.4l-.4-1.3a8 8 0 0 1 5 0l-.4 1.3a1.2 1.2 0 0 0 .5 1.4l1.6 1a1.5 1.5 0 0 0 2-.3z" fill="#fff" transform="rotate(135 12 12)"/>
    </svg>`,
  };

  function classify(label) {
    const l = label.toLowerCase().trim();
    if (l.includes("mute") || l.includes("microphone"))
      return { type: "mic", isOff: l.includes("unmute") };
    if (l.includes("camera") || l.includes("video"))
      return { type: "camera", isOff: l.includes(" on") };
    if (l.includes("leave") || l.includes("hang up") || l.includes("hang-up"))
      return { type: "leave", isOff: false };
    return null;
  }

  /* ---- overlay handling for mic / camera / leave ---- */
  function ensureOverlay(button) {
    if (!button.querySelector(":scope > .gm-original-content")) {
      const wrap = document.createElement("span");
      wrap.className = "gm-original-content";
      while (button.firstChild) wrap.appendChild(button.firstChild);
      button.appendChild(wrap);
    }
    let overlay = button.querySelector(":scope > .gm-overlay-icon");
    if (!overlay) {
      overlay = document.createElement("span");
      overlay.className = "gm-overlay-icon";
      button.appendChild(overlay);
    }
    return overlay;
  }

  function styleButton(button, info) {
    button.classList.add("gm-style-btn");
    const overlay = ensureOverlay(button);
    let svg, red = info.isOff;
    if (info.type === "mic") svg = info.isOff ? ICONS.micOff : ICONS.mic;
    else if (info.type === "camera") svg = info.isOff ? ICONS.camOff : ICONS.cam;
    else if (info.type === "leave") { svg = ICONS.leave; red = true; button.classList.add("gm-leave-btn"); }
    overlay.innerHTML = svg;
    button.classList.toggle("gm-state-red", red && info.type !== "leave");
  }

  /* ---- toolbar detection via lowest common ancestor ---- */
  function pairLCA(a, b) {
    const seen = new Set();
    for (let n = a; n; n = n.parentElement) seen.add(n);
    for (let n = b; n; n = n.parentElement) if (seen.has(n)) return n;
    return null;
  }

  function findToolbar(mic, cam) {
    if (!mic || !cam) return null;
    let lca = pairLCA(mic, cam);
    let guard = 0;
    while (lca && lca.parentElement && guard++ < 6) {
      const btnCount = lca.querySelectorAll("button, [role='button']").length;
      if (btnCount >= 3) break;
      lca = lca.parentElement;
    }
    return lca;
  }

  // Only circularize genuine icon controls. Buttons that render a real text
  // label (device pickers, "Background", etc.) are left alone so their text
  // doesn't get crammed into a circle.
  function isIconOnly(btn) {
    if (btn.classList.contains("gm-style-btn")) return true; // our mic/cam/leave
    const text = (btn.textContent || "").replace(/\s+/g, " ").trim();
    return text.length <= 3; // icon-font glyphs are ~1 char; word labels are longer
  }

  function styleToolbarButtons(toolbar) {
    toolbar.querySelectorAll("button, [role='button']").forEach((b) => {
      if (isIconOnly(b)) b.classList.add("gm-ctl-btn");
    });
  }

  function markCallStage() {
    document.documentElement.classList.add("gm-meet-theme");
  }

  /* ---- main scan ---- */
  function isJoinButton(btn) {
    const label = btn.getAttribute("aria-label") || "";
    const text = btn.textContent || "";
    const name = (label || text).replace(/\s+/g, " ").trim().toLowerCase();
    return name === "join" || name === "join now" || name.startsWith("join ");
  }

  function scan() {
    if (!STATE.enabled) return;

    const all = document.querySelectorAll("button, [role='button']");
    let mic = null, cam = null, leave = null, joinPresent = false;
    const matches = [];
    all.forEach((btn) => {
      if (isJoinButton(btn)) joinPresent = true;
      const label = btn.getAttribute("aria-label") || "";
      const info = classify(label);
      if (!info) return;
      matches.push([btn, info]);
      if (info.type === "mic") mic = btn;
      if (info.type === "camera") cam = btn;
      if (info.type === "leave") leave = btn;
    });

    // In a call if we have a Leave button, OR mic+camera are present without
    // a "Join" button (the pre-join screen is the one with "Join now").
    const inCall = !!leave || (!!mic && !!cam && !joinPresent);

    if (inCall !== lastInCall) {
      log("in-call:", inCall, "| mic:", !!mic, "cam:", !!cam,
          "leave:", !!leave, "join:", joinPresent);
      lastInCall = inCall;
    }

    if (!inCall) {
      if (applied) { unstyleAll(); applied = false; }
      return;
    }

    matches.forEach(([btn, info]) => styleButton(btn, info));
    const toolbar = findToolbar(mic, cam);
    if (toolbar) {
      toolbar.classList.add("gm-toolbar");
      styleToolbarButtons(toolbar);
      markCallStage();
    }
    applied = true;
  }

  function unstyleAll() {
    document.querySelectorAll(".gm-style-btn").forEach((button) => {
      button.classList.remove("gm-style-btn", "gm-state-red", "gm-leave-btn");
      const wrap = button.querySelector(":scope > .gm-original-content");
      if (wrap) { while (wrap.firstChild) button.insertBefore(wrap.firstChild, wrap); wrap.remove(); }
      const ov = button.querySelector(":scope > .gm-overlay-icon");
      if (ov) ov.remove();
    });
    document.querySelectorAll(".gm-ctl-btn").forEach((b) => b.classList.remove("gm-ctl-btn"));
    document.querySelectorAll(".gm-toolbar").forEach((b) => b.classList.remove("gm-toolbar"));
    document.documentElement.classList.remove("gm-meet-theme");
  }

  let scheduled = false;
  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; scan(); });
  }

  const observer = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "attributes" && m.attributeName === "aria-label") return scheduleScan();
      if (m.addedNodes && m.addedNodes.length) return scheduleScan();
    }
  });

  function start() {
    observer.observe(document.documentElement, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label"],
    });
    scheduleScan();
  }

  if (chrome?.storage?.sync) {
    chrome.storage.sync.get({ enabled: true }, (d) => { STATE.enabled = d.enabled; if (STATE.enabled) start(); });
    chrome.storage.onChanged.addListener((c) => {
      if (c.enabled) {
        STATE.enabled = c.enabled.newValue;
        if (STATE.enabled) start();
        else { observer.disconnect(); unstyleAll(); applied = false; }
      }
    });
  } else start();
})();
