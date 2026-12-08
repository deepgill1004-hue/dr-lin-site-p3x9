/* 林柏霖醫師官網訪客計數 drlin-visit（2026-11-26 凱菲「照這樣做」；收數端點＝go-worker /v，表格見 go-worker/visits_schema.sql）
   算一次的條件：在 drlinheart.tw，這頁看得見的時間累計 5 秒以上，而且有滑動或點擊（含觸控、滾輪、鍵盤）。
   不算：審稿頁（/review-）、粉專素材頁（/pack/）；看過審稿頁或開過 #dl-self 連結的瀏覽器（自己人）；自動化程式（navigator.webdriver、無頭瀏覽器、爬蟲）。
   不寫 cookie、不記 IP：只送「哪一頁、從哪裡來、手機或電腦、是不是這次造訪第一個算數的頁」，日期由伺服器記。
   自己人標記存在這個瀏覽器的 localStorage（dl_self），不會送出去；這次造訪的來源存 sessionStorage（關掉分頁就消失）。
   掛號、粉專連結（go-worker /go/）：自己人與自動化程式點的，網址加 x=1，轉址後台就不計（同一套排除）。
   2026-12-05 方案 A（site_config go_direct）：按鈕直連原網址，點擊用 sendBeacon 送 /t；自己人、自動化程式不送。 */
(function () {
  try {
    var L = location, S = document.currentScript, EP = S && S.getAttribute("data-ep");
    if (L.hostname !== "drlinheart.tw" || !EP) return;
    var path = L.pathname === "/" ? "/index.html" : L.pathname;
    var hidden = /^\/(review-|pack\/)/.test(path);          // 審稿頁、粉專素材頁：不算
    var self = false;
    try {
      if (/^\/review-/.test(path) || L.hash === "#dl-self") localStorage.setItem("dl_self", "1");   // 看過審稿頁＝自己人
      self = localStorage.getItem("dl_self") === "1";
    } catch (e) {}
    if (L.hash === "#dl-self") try { history.replaceState(null, "", L.pathname + L.search); } catch (e) {}
    var ua = navigator.userAgent || "";
    var bot = navigator.webdriver === true || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|prerender|playwright|puppeteer|selenium|phantomjs|preview/i.test(ua);
    if (hidden || self || bot) {
      var base = EP.replace(/\/v$/, "/go/"), go = document.querySelectorAll("a[href]");
      for (var i = 0; i < go.length; i++) {
        var h = go[i].href;
        if (h.indexOf(base) === 0 && !/[?&]x=1(&|$)/.test(h)) go[i].href = h + (h.indexOf("?") < 0 ? "?" : "&") + "x=1";
      }
      return;
    }
    // 2026-12-09 統一追蹤派發（GA4 / Google Ads / Meta Pixel / Clarity）；自己人、審稿頁、爬蟲在上面已 return，不會送
    function dlTrack(name, params) {
      params = params || {};
      try { if (typeof window.gtag === "function") window.gtag("event", name, params); } catch (x) {}
      try {
        if (typeof window.fbq === "function") {
          if (name === "cta_booking") window.fbq("track", "Schedule", params);
          else if (name === "cta_line") window.fbq("track", "Contact", params);
          else window.fbq("trackCustom", name, params);
        }
      } catch (x) {}
      try { if (typeof window.clarity === "function") window.clarity("event", name); } catch (x) {}
    }
    window.drlinTrack = dlTrack;
    // 2026-12-05 方案 A：掛號、粉專按鈕直連原網址，點的時候在背景送一筆到 go-worker /t（不擋跳轉；自己人、自動化程式在上面就 return 了，不會送）
    var TB = EP.replace(/\/v$/, "/t");
    function goClick(e) {
      if (e.type === "auxclick" && e.button !== 1) return;
      var a = e.target && e.target.closest ? e.target.closest("a[data-go]") : null;
      if (!a) return;
      var ev = a.getAttribute("data-go") || "", pg = a.getAttribute("data-p") || "", at = a.getAttribute("data-at") || "";
      dlTrack("cta_" + ev, { page: pg, spot: at });
      if (ev !== "booking" && ev !== "fb") return;
      var u = TB + "?ev=" + encodeURIComponent(ev) + "&p=" + encodeURIComponent(pg) + "&at=" + encodeURIComponent(at);
      try { if (navigator.sendBeacon && navigator.sendBeacon(u)) return; } catch (x) {}
      try { fetch(u, { method: "POST", mode: "no-cors", keepalive: true }); } catch (x) {}
    }
    document.addEventListener("click", goClick, true);
    document.addEventListener("auxclick", goClick, true);
    // 衛教文章閱讀深度 75%（只送一次，供 GA4 / Meta / Clarity 建立高意圖再行銷受眾）
    var postEl = document.querySelector("article.post");
    if (postEl) {
      var read75 = false;
      function checkRead() {
        if (read75) return;
        var rect = postEl.getBoundingClientRect();
        var done = rect.height > 200 ? (window.innerHeight - rect.top) / rect.height : 0;
        if (done >= 0.75) {
          read75 = true;
          removeEventListener("scroll", checkRead, true);
          dlTrack("article_read_75", { page: path });
        }
      }
      addEventListener("scroll", checkRead, { capture: true, passive: true });
    }
    // 從哪裡來
    var ref = document.referrer || "", rh = "";
    try { rh = ref ? new URL(ref).hostname.toLowerCase() : ""; } catch (e) {}
    var qs = L.search.toLowerCase(), utm = (qs.match(/[?&]utm_source=([^&]*)/) || [])[1] || "", cat;
    if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|poe\.com|you\.com|phind\.com|deepseek\.com|grok\.com|meta\.ai|mistral\.ai|kimi\.com|felo\.ai)$/.test(rh) ||
        rh === "gemini.google.com" || rh === "copilot.microsoft.com" || rh === "edgeservices.bing.com" || /chatgpt|openai|perplexity|gemini|copilot|claude|deepseek|grok/.test(utm)) cat = "ai";
    else if (rh === "drlinheart.tw" || rh === "www.drlinheart.tw") cat = "";            // 站內換頁：沿用這次造訪的來源
    else if (/(^|\.)google\.[a-z.]+$/.test(rh)) cat = "google";
    else if (/(^|\.)bing\.com$/.test(rh)) cat = "bing";
    else if (/(^|\.)yahoo\.[a-z.]+$/.test(rh)) cat = "yahoo";
    else if (/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(rh) || /[?&]fbclid=/.test(qs)) cat = "facebook";
    else if (/(^|\.)instagram\.com$/.test(rh)) cat = "instagram";
    else if (/(^|\.)threads\.(net|com)$/.test(rh)) cat = "threads";
    else if (/(^|\.)line\.me$/.test(rh)) cat = "line";
    else if (!rh) cat = "direct";
    else cat = "other";
    var src = cat;
    try { if (cat) sessionStorage.setItem("dl_src", cat); else src = sessionStorage.getItem("dl_src") || "direct"; } catch (e) { src = src || "direct"; }
    var dev = /Mobi|Android|iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua)) ? "m" : "d";
    // 停留 5 秒（只算看得見的時間）＋有滑動或點擊
    var acc = 0, since = document.visibilityState === "visible" ? Date.now() : 0, acted = false, sent = false, y0 = window.scrollY || 0, t0 = Date.now(), tm;
    var EV = ["pointerdown", "keydown", "touchstart", "wheel"];
    function seen() { return acc + (since ? Date.now() - since : 0); }
    function entry() {   // 這個分頁這次造訪第一個算數的頁＝1（訪客數算這個），之後換頁＝0
      try { if (sessionStorage.getItem("dl_v") === "1") return 0; sessionStorage.setItem("dl_v", "1"); return 1; } catch (e) { return cat ? 1 : 0; }
    }
    function off() {
      EV.forEach(function (n) { removeEventListener(n, act, true); });
      removeEventListener("scroll", onScroll, true);
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(tm);
    }
    function check() {
      if (sent || !acted || seen() < 5000) return;
      sent = true;
      off();
      var body = JSON.stringify({ p: path, s: src, d: dev, e: entry() });
      try { if (!(navigator.sendBeacon && navigator.sendBeacon(EP, body))) fetch(EP, { method: "POST", body: body, keepalive: true, mode: "no-cors" }); } catch (e) {}
    }
    function act() { acted = true; check(); }
    function onScroll() { if (Date.now() - t0 > 500 && Math.abs((window.scrollY || 0) - y0) > 30) act(); }
    function onVis() {
      if (document.visibilityState === "visible") { if (!since) since = Date.now(); }
      else { if (since) { acc += Date.now() - since; since = 0; } check(); }
    }
    EV.forEach(function (n) { addEventListener(n, act, { capture: true, passive: true }); });
    addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVis);
    addEventListener("pagehide", check);
    tm = setInterval(check, 1000);
  } catch (e) {}
})();
