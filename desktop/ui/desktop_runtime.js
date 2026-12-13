(() => {
  if (window.__DAVINCI_DESKTOP_INIT__) return;
  window.__DAVINCI_DESKTOP_INIT__ = true;
  window.__DAVINCI_DESKTOP__ = { version: "__DV_VERSION__", engine: "rust-webview2" };

  const post = (msg) => {
    try { window.ipc && window.ipc.postMessage(msg); } catch {}
  };

  const mountNode = (el) => {
    const parent = document.documentElement || document.head || document.body;
    if (parent) {
      parent.appendChild(el);
    } else {
      window.addEventListener("DOMContentLoaded", () => {
        (document.documentElement || document.head || document.body).appendChild(el);
      }, { once: true });
    }
  };

  // 1. Sleek obsidian custom scrollbars + zero white flash background
  const baseStyle = document.createElement("style");
  baseStyle.id = "dv-desktop-base-css";
  baseStyle.textContent = `
    html, body { background-color: #07060b !important; }
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-track { background: #07060b; }
    ::-webkit-scrollbar-thumb { background: rgba(243, 196, 214, 0.22); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(243, 196, 214, 0.44); }
    #dv-desk-toast {
      position: fixed; bottom: 22px; right: 22px; z-index: 2147483645;
      padding: 8px 14px; border-radius: 999px;
      background: rgba(13, 10, 21, 0.92);
      border: 1px solid rgba(243, 196, 214, 0.28);
      color: #faf5f8; font: 600 12px/1 'Segoe UI Variable', 'Segoe UI', sans-serif;
      letter-spacing: 0.02em; backdrop-filter: blur(12px);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
      opacity: 0; transform: translate3d(0, 8px, 0);
      transition: opacity 200ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
      pointer-events: none;
    }
    #dv-desk-toast.show { opacity: 1; transform: translate3d(0, 0, 0); }
    #dv-desk-update {
      position: fixed; bottom: 22px; right: 22px; z-index: 2147483646;
      display: flex; align-items: center; gap: 10px;
      padding: 9px 12px 9px 15px; border-radius: 999px;
      background: rgba(14, 11, 23, 0.96);
      border: 1px solid rgba(243, 196, 214, 0.34);
      color: #faf5f8; font: 600 12px/1.2 'Segoe UI Variable', 'Segoe UI', sans-serif;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(14px);
    }
    #dv-desk-update .dv-upd-btn {
      border: 0; border-radius: 999px; padding: 6px 12px; cursor: pointer;
      background: #f6ecf0; color: #120c1a; font: 700 11.5px/1 'Segoe UI', sans-serif;
    }
    #dv-desk-update .dv-upd-btn:hover { background: #ffffff; }
    #dv-desk-update .dv-upd-x {
      border: 0; background: transparent; color: #9c8fa8; cursor: pointer;
      font-size: 14px; padding: 2px 5px; line-height: 1;
    }
    #dv-desk-update .dv-upd-x:hover { color: #ffffff; }
  `;
  mountNode(baseStyle);

  // Micro-toast helper for desktop controls (Zoom, Pin, Update check)
  let toastTimer = null;
  window.__dvDesktopToast = (text) => {
    const root = document.body || document.documentElement;
    if (!root) return;
    let el = document.getElementById("dv-desk-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "dv-desk-toast";
      root.appendChild(el);
    }
    el.textContent = text;
    requestAnimationFrame(() => el.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 1600);
  };

  // Safe JS-only update checker (reads public version.json; opens download portal in browser if newer)
  const parseSemver = (v) => String(v || "").replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);
  const isNewerVer = (remote, local) => {
    const r = parseSemver(remote), l = parseSemver(local);
    for (let i = 0; i < 3; i++) {
      if ((r[i] || 0) > (l[i] || 0)) return true;
      if ((r[i] || 0) < (l[i] || 0)) return false;
    }
    return false;
  };

  window.__dvShowUpdate = (version) => {
    const root = document.body || document.documentElement;
    if (!root || document.getElementById("dv-desk-update")) return;
    const bar = document.createElement("div");
    bar.id = "dv-desk-update";
    bar.innerHTML = `
      <span>Da Vinci Desktop v${String(version).replace(/[<>]/g, "")} available</span>
      <button class="dv-upd-btn" id="dvUpdNow">Download</button>
      <button class="dv-upd-x" id="dvUpdDismiss" title="Dismiss">&times;</button>
    `;
    root.appendChild(bar);
    bar.querySelector("#dvUpdNow").addEventListener("click", () => {
      post("cmd:open-update-portal");
      bar.remove();
    });
    bar.querySelector("#dvUpdDismiss").addEventListener("click", () => bar.remove());
  };

  window.__dvCheckDesktopUpdate = (manual) => {
    if (manual) window.__dvDesktopToast("Checking for desktop updates...");
    fetch("https://dathevinci.github.io/downloads/version.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.version && isNewerVer(d.version, window.__DAVINCI_DESKTOP__.version)) {
          window.__dvShowUpdate(d.version);
        } else if (manual) {
          window.__dvDesktopToast(`Da Vinci Desktop v${window.__DAVINCI_DESKTOP__.version} is up to date`);
        }
      })
      .catch(() => {
        if (manual) window.__dvDesktopToast("Could not check for updates right now");
      });
  };
  setTimeout(() => {
    if (location.hostname.toLowerCase().includes("dathevinci.xyz")) {
      window.__dvCheckDesktopUpdate(false);
    }
  }, 6000);

  // 2. APP-ONLY BUTTERFLY AESTHETIC LAUNCH INTRO (Never runs in web browsers or OAuth pages; plays once per app launch)
  const shouldPlayIntro = (() => {
    try {
      if (!location.hostname.toLowerCase().includes("dathevinci.xyz")) return false;
      if (sessionStorage.getItem("__dv_app_intro_v1") === "1") return false;
      sessionStorage.setItem("__dv_app_intro_v1", "1");
      return true;
    } catch {
      return false;
    }
  })();

  if (shouldPlayIntro) {
    const introStyle = document.createElement("style");
    introStyle.id = "dv-app-intro-css";
    introStyle.textContent = `
      #dv-app-intro {
        position: fixed; inset: 0; z-index: 2147483647;
        background: #07060b;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        overflow: hidden; user-select: none; cursor: pointer;
        opacity: 1; transform: scale(1);
        transition: opacity 620ms cubic-bezier(0.22, 1, 0.36, 1), transform 680ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      #dv-app-intro.dv-exit {
        opacity: 0; transform: scale(1.035); pointer-events: none;
      }
      .dv-glow-a, .dv-glow-b {
        position: absolute; border-radius: 50%; pointer-events: none; filter: blur(60px);
        will-change: transform, opacity;
      }
      .dv-glow-a {
        width: 460px; height: 460px;
        background: radial-gradient(circle, rgba(243, 196, 214, 0.17) 0%, rgba(168, 85, 247, 0.11) 42%, transparent 72%);
        animation: dvBreath 3.4s ease-in-out infinite alternate;
      }
      .dv-glow-b {
        width: 620px; height: 620px;
        background: radial-gradient(circle, rgba(139, 92, 246, 0.11) 0%, rgba(236, 72, 153, 0.05) 45%, transparent 74%);
        animation: dvBreath 4.2s ease-in-out infinite alternate-reverse;
      }
      .dv-frame-corner {
        position: absolute; width: 42px; height: 42px; pointer-events: none;
        border-color: rgba(243, 196, 214, 0.22); border-style: solid; opacity: 0;
        animation: dvFadeSoft 900ms cubic-bezier(0.22, 1, 0.36, 1) 180ms forwards;
      }
      .dv-fc-tl { top: 26px; left: 26px; border-width: 1px 0 0 1px; border-top-left-radius: 8px; }
      .dv-fc-tr { top: 26px; right: 26px; border-width: 1px 1px 0 0; border-top-right-radius: 8px; }
      .dv-fc-bl { bottom: 26px; left: 26px; border-width: 0 0 1px 1px; border-bottom-left-radius: 8px; }
      .dv-fc-br { bottom: 26px; right: 26px; border-width: 0 1px 1px 0; border-bottom-right-radius: 8px; }

      .dv-motes { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
      .dv-mote {
        position: absolute; border-radius: 50%;
        background: radial-gradient(circle, rgba(250, 232, 240, 0.95) 0%, rgba(243, 196, 214, 0.2) 65%, transparent 100%);
        opacity: 0; will-change: transform, opacity;
        animation: dvMoteRise var(--dur) ease-in-out var(--delay) infinite;
      }

      /* Delicate winged butterflies drifting smoothly in the dark velvet margins */
      .dv-bfly-path {
        position: absolute; pointer-events: none; opacity: 0;
        will-change: transform, opacity;
      }
      .dv-bfly-1 {
        top: 30%; left: 28%;
        animation: dvFlight1 3.4s cubic-bezier(0.37, 0, 0.63, 1) 120ms forwards;
      }
      .dv-bfly-2 {
        top: 58%; right: 27%;
        animation: dvFlight2 3.5s cubic-bezier(0.37, 0, 0.63, 1) 240ms forwards;
      }
      .dv-bfly-3 {
        top: 26%; right: 31%;
        animation: dvFlight3 3.3s cubic-bezier(0.37, 0, 0.63, 1) 360ms forwards;
      }
      .dv-bfly-4 {
        top: 63%; left: 32%;
        animation: dvFlight4 3.4s cubic-bezier(0.37, 0, 0.63, 1) 460ms forwards;
      }
      .dv-bfly-svg {
        display: block; transform-origin: center;
        filter: drop-shadow(0 0 12px rgba(243, 196, 214, 0.62));
      }
      .dv-wing-l { transform-origin: 24px 24px; animation: dvFlapL var(--flap, 520ms) ease-in-out infinite alternate; }
      .dv-wing-r { transform-origin: 24px 24px; animation: dvFlapR var(--flap, 520ms) ease-in-out infinite alternate; }

      .dv-center {
        position: relative; z-index: 2;
        display: flex; flex-direction: column; align-items: center; text-align: center;
      }
      .dv-crest-ring {
        position: relative; width: 124px; height: 124px; border-radius: 50%;
        padding: 3.5px;
        background: linear-gradient(135deg, rgba(243, 196, 214, 0.50), rgba(168, 85, 247, 0.36), rgba(243, 196, 214, 0.16));
        box-shadow: 0 0 46px rgba(168, 85, 247, 0.30), 0 0 88px rgba(243, 196, 214, 0.15);
        opacity: 0; transform: scale(0.84) translate3d(0, 10px, 0);
        animation: dvCrestIn 920ms cubic-bezier(0.22, 1, 0.36, 1) 60ms forwards;
      }
      .dv-crest-inner {
        position: relative; width: 100%; height: 100%; border-radius: 50%;
        overflow: hidden; background: #050408;
        box-shadow: inset 0 0 18px rgba(0, 0, 0, 0.85);
      }
      .dv-crest-poster {
        position: absolute; inset: 0; width: 100%; height: 100%;
        object-fit: cover; object-position: center;
        pointer-events: none;
      }
      .dv-crest-vid {
        position: absolute; inset: 0; width: 100%; height: 100%;
        object-fit: cover; object-position: 50% 53%;
        transform: translate(6%, -2%) scale(1.32);
        pointer-events: none;
        opacity: 0; transition: opacity 320ms ease;
      }
      .dv-crest-vid.ready { opacity: 1; }

      .dv-wordmark {
        margin-top: 26px;
        font-family: Georgia, 'Palatino Linotype', 'Times New Roman', serif;
        font-size: 36px; font-weight: 600; color: #faf5f8;
        letter-spacing: 0.24em; text-indent: 0.24em;
        opacity: 0; transform: translate3d(0, 12px, 0);
        text-shadow: 0 4px 26px rgba(243, 196, 214, 0.22);
        animation: dvWordIn 1050ms cubic-bezier(0.22, 1, 0.36, 1) 340ms forwards;
      }
      .dv-hairline {
        margin-top: 16px; width: 196px; height: 1px;
        background: linear-gradient(90deg, transparent 0%, rgba(243, 196, 214, 0.72) 50%, transparent 100%);
        transform: scaleX(0); opacity: 0;
        animation: dvRuleIn 860ms cubic-bezier(0.22, 1, 0.36, 1) 620ms forwards;
      }
      .dv-tagline {
        margin-top: 14px;
        font-family: Consolas, 'Cascadia Mono', monospace;
        font-size: 11px; font-weight: 700; letter-spacing: 0.28em; text-indent: 0.28em;
        color: rgba(235, 198, 214, 0.84); text-transform: uppercase;
        opacity: 0; transform: translate3d(0, 6px, 0);
        animation: dvTagIn 760ms cubic-bezier(0.22, 1, 0.36, 1) 820ms forwards;
      }
      .dv-skip {
        position: absolute; bottom: 26px;
        font-family: 'Segoe UI Variable', 'Segoe UI', sans-serif;
        font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase;
        color: rgba(196, 184, 210, 0.42);
        opacity: 0; animation: dvFadeSoft 700ms ease 1100ms forwards;
      }

      @keyframes dvBreath {
        0% { transform: scale(0.95); opacity: 0.78; }
        100% { transform: scale(1.07); opacity: 1; }
      }
      @keyframes dvCrestIn {
        to { opacity: 1; transform: scale(1) translate3d(0, 0, 0); }
      }
      @keyframes dvWordIn {
        to { opacity: 1; transform: translate3d(0, 0, 0); letter-spacing: 0.08em; text-indent: 0.08em; }
      }
      @keyframes dvRuleIn {
        to { opacity: 1; transform: scaleX(1); }
      }
      @keyframes dvTagIn {
        to { opacity: 1; transform: translate3d(0, 0, 0); }
      }
      @keyframes dvFadeSoft {
        to { opacity: 1; }
      }
      @keyframes dvMoteRise {
        0% { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.7); }
        35% { opacity: 0.75; }
        100% { opacity: 0; transform: translate3d(var(--dx), -44px, 0) scale(1.1); }
      }
      @keyframes dvFlapL {
        0% { transform: scaleX(1) rotate(-3deg); }
        100% { transform: scaleX(0.32) rotate(5deg); }
      }
      @keyframes dvFlapR {
        0% { transform: scaleX(1) rotate(3deg); }
        100% { transform: scaleX(0.32) rotate(-5deg); }
      }
      @keyframes dvFlight1 {
        0% { opacity: 0; transform: translate3d(-44px, 28px, 0) rotate(-14deg) scale(0.86); }
        20% { opacity: 0.9; }
        78% { opacity: 0.82; }
        100% { opacity: 0; transform: translate3d(58px, -36px, 0) rotate(8deg) scale(1.06); }
      }
      @keyframes dvFlight2 {
        0% { opacity: 0; transform: translate3d(42px, 34px, 0) rotate(12deg) scale(0.82); }
        22% { opacity: 0.86; }
        78% { opacity: 0.76; }
        100% { opacity: 0; transform: translate3d(-52px, -42px, 0) rotate(-10deg) scale(1.02); }
      }
      @keyframes dvFlight3 {
        0% { opacity: 0; transform: translate3d(28px, -18px, 0) rotate(18deg) scale(0.76); }
        24% { opacity: 0.78; }
        80% { opacity: 0.68; }
        100% { opacity: 0; transform: translate3d(-34px, 24px, 0) rotate(-6deg) scale(0.95); }
      }
      @keyframes dvFlight4 {
        0% { opacity: 0; transform: translate3d(-32px, 20px, 0) rotate(-16deg) scale(0.74); }
        24% { opacity: 0.74; }
        80% { opacity: 0.62; }
        100% { opacity: 0; transform: translate3d(38px, -26px, 0) rotate(10deg) scale(0.94); }
      }
    `;
    mountNode(introStyle);

    const bflySvg = (size, color, flapMs) => `
      <svg class="dv-bfly-svg" width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" style="--flap:${flapMs}ms">
        <g class="dv-wing-l">
          <path d="M24 22.5C21 14 13.5 7.8 6.8 10.2C2.8 11.6 3.4 18 7.8 22C11.6 25.5 18.2 25.6 23.2 24.4" stroke="${color}" stroke-width="1.35" stroke-linecap="round" fill="${color}" fill-opacity="0.16"/>
          <path d="M23.3 25.2C18.4 26 11.6 28.5 10.6 34C9.9 37.8 14.6 40.2 18.6 37.6C21.4 35.8 22.8 31.6 23.6 27.5" stroke="${color}" stroke-width="1.25" stroke-linecap="round" fill="${color}" fill-opacity="0.11"/>
        </g>
        <g class="dv-wing-r">
          <path d="M24 22.5C27 14 34.5 7.8 41.2 10.2C45.2 11.6 44.6 18 40.2 22C36.4 25.5 29.8 25.6 24.8 24.4" stroke="${color}" stroke-width="1.35" stroke-linecap="round" fill="${color}" fill-opacity="0.16"/>
          <path d="M24.7 25.2C29.6 26 36.4 28.5 37.4 34C38.1 37.8 33.4 40.2 29.4 37.6C26.6 35.8 25.2 31.6 24.4 27.5" stroke="${color}" stroke-width="1.25" stroke-linecap="round" fill="${color}" fill-opacity="0.11"/>
        </g>
        <path d="M24 16.5V34.5" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    `;

    const motesHtml = Array.from({ length: 14 }, (_, i) => {
      const left = 10 + ((i * 37) % 80);
      const top = 16 + ((i * 53) % 72);
      const sz = 2 + (i % 3);
      const dur = (2.2 + (i % 4) * 0.45).toFixed(2);
      const delay = ((i % 5) * 0.24).toFixed(2);
      const dx = (i % 2 === 0 ? 1 : -1) * (8 + (i % 14));
      return `<span class="dv-mote" style="left:${left}%;top:${top}%;width:${sz}px;height:${sz}px;--dur:${dur}s;--delay:${delay}s;--dx:${dx}px"></span>`;
    }).join("");

    const overlay = document.createElement("div");
    overlay.id = "dv-app-intro";
    overlay.innerHTML = `
      <div class="dv-glow-a"></div>
      <div class="dv-glow-b"></div>
      <div class="dv-frame-corner dv-fc-tl"></div>
      <div class="dv-frame-corner dv-fc-tr"></div>
      <div class="dv-frame-corner dv-fc-bl"></div>
      <div class="dv-frame-corner dv-fc-br"></div>
      <div class="dv-motes">${motesHtml}</div>
      <div class="dv-bfly-path dv-bfly-1">${bflySvg(40, "#F9DCE8", 440)}</div>
      <div class="dv-bfly-path dv-bfly-2">${bflySvg(34, "#DEC2FF", 500)}</div>
      <div class="dv-bfly-path dv-bfly-3">${bflySvg(26, "#FAE3EC", 410)}</div>
      <div class="dv-bfly-path dv-bfly-4">${bflySvg(24, "#C4B5FD", 470)}</div>
      <div class="dv-center">
        <div class="dv-crest-ring">
          <div class="dv-crest-inner">
            <img class="dv-crest-poster" src="data:image/jpeg;base64,__DV_BUTTERFLY_B64__" alt="Da Vinci" />
            <video class="dv-crest-vid" src="/logo.mp4" autoplay loop muted playsinline preload="auto"></video>
          </div>
        </div>
        <div class="dv-wordmark">Da Vinci</div>
        <div class="dv-hairline"></div>
        <div class="dv-tagline">Anime &middot; Manhwa &middot; Light Novels</div>
      </div>
      <div class="dv-skip">Desktop Edition &middot; Click to Enter</div>
    `;
    const prevHtmlOverflow = document.documentElement ? document.documentElement.style.overflow : "";
    if (document.documentElement) document.documentElement.style.overflow = "hidden";
    mountNode(overlay);

    const vid = overlay.querySelector(".dv-crest-vid");
    if (vid) {
      vid.muted = true;
      vid.defaultMuted = true;
      vid.addEventListener("playing", () => vid.classList.add("ready"), { once: true });
      const p = vid.play();
      if (p && p.catch) p.catch(() => {});
    }

    let dismissed = false;
    const dismissIntro = () => {
      if (dismissed) return;
      dismissed = true;
      if (document.documentElement) document.documentElement.style.overflow = prevHtmlOverflow;
      overlay.classList.add("dv-exit");
      setTimeout(() => {
        overlay.remove();
        introStyle.remove();
      }, 680);
    };

    overlay.addEventListener("click", dismissIntro);
    window.addEventListener("keydown", (e) => {
      if (!dismissed && (e.key === "Escape" || e.key === " " || e.key === "Enter")) {
        dismissIntro();
      }
    }, { once: true });

    let minHoldDone = false;
    let domReady = document.readyState === "interactive" || document.readyState === "complete";
    const maybeDismiss = () => {
      if (minHoldDone && domReady) dismissIntro();
    };
    setTimeout(() => {
      minHoldDone = true;
      maybeDismiss();
    }, 2450);
    if (!domReady) {
      window.addEventListener("DOMContentLoaded", () => {
        domReady = true;
        maybeDismiss();
      }, { once: true });
    }
    // Hard cap so even on slow connections it never stalls
    setTimeout(dismissIntro, 3400);
  }

  // 3. Track current route cleanly so next app launch resumes right where you left off
  let lastPath = "";
  const emitPath = () => {
    const p = location.pathname || "/";
    if (p !== lastPath) {
      lastPath = p;
      post("route:" + p);
    }
  };
  const wrapHistory = (fn) => function (...args) {
    const res = fn.apply(this, args);
    setTimeout(emitPath, 0);
    return res;
  };
  try {
    history.pushState = wrapHistory(history.pushState);
    history.replaceState = wrapHistory(history.replaceState);
  } catch {}
  window.addEventListener("popstate", emitPath);
  window.addEventListener("DOMContentLoaded", emitPath);
  setTimeout(emitPath, 200);

  // 4. Sync HTML5 video fullscreen with native borderless fullscreen
  document.addEventListener("fullscreenchange", () => {
    post(document.fullscreenElement ? "fs:enter" : "fs:exit");
  });

  // 5. Mouse Side Buttons (Back / Forward)
  window.addEventListener("mouseup", (e) => {
    if (e.button === 3) {
      e.preventDefault();
      history.back();
    } else if (e.button === 4) {
      e.preventDefault();
      history.forward();
    }
  }, true);

  // 6. Native Desktop Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "F11") {
      e.preventDefault();
      post("cmd:fullscreen");
    } else if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r")) {
      e.preventDefault();
      location.reload();
    } else if (e.altKey && e.key === "ArrowLeft") {
      e.preventDefault();
      history.back();
    } else if (e.altKey && e.key === "ArrowRight") {
      e.preventDefault();
      history.forward();
    } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "t") {
      e.preventDefault();
      post("cmd:toggle-pin");
    } else if ((e.ctrlKey || e.metaKey) && (e.key === "=" || e.key === "+")) {
      e.preventDefault();
      post("cmd:zoom-in");
    } else if ((e.ctrlKey || e.metaKey) && e.key === "-") {
      e.preventDefault();
      post("cmd:zoom-out");
    } else if ((e.ctrlKey || e.metaKey) && e.key === "0") {
      e.preventDefault();
      post("cmd:zoom-reset");
    } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const routes = {
        "1": "/anime",
        "2": "/manhwa",
        "3": "/novel",
        "4": "/cards",
        "5": "/guilds",
        "6": "/community",
        "7": "/profile",
      };
      if (routes[e.key]) {
        e.preventDefault();
        post("cmd:nav:" + routes[e.key]);
      }
    }
  }, true);
})();
