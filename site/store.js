/* Silent Oath store switch (2026-12-27). Reads /store.json and fills the landing page's pre-order slots
   (#preorder-slot-hero, #preorder-slot-notice; falls back to right after .notice-pill). mode "off" changes nothing.
   Effective mode: auto -> preopen before preorder_opens, preorder until launch, live after; off -> off (page untouched);
   preorder -> live from launch on; live -> preorder until launch (links unlock at launch). */
(function () {
  "use strict";
  // returns "off" (manual off: change nothing), "preopen" (auto, before pre-orders open: no button, preopen_text),
  // "preorder" or "live"
  function effectiveMode(cfg, now) {
    var m = String((cfg && cfg.mode) || "off").toLowerCase();
    if (m !== "preorder" && m !== "live" && m !== "auto") return "off";
    if (!cfg.checkout_url) return "off";
    var L = Date.parse(cfg.launch || ""), O = Date.parse(cfg.preorder_opens || "");
    var launched = isNaN(L) ? true : now >= L;
    if (m === "auto" && !isNaN(O) && now < O) return "preopen";
    return launched ? "live" : "preorder";
  }
  function setPills(text) {
    Array.prototype.forEach.call(document.querySelectorAll(".notice-pill"), function (p) { p.textContent = text; p.style.textTransform = "none"; });
    Array.prototype.forEach.call(document.querySelectorAll(".status-pill"), function (p) {
      var i = p.querySelector("i"); p.textContent = "PC & Android · " + text; p.style.textTransform = "none"; if (i) p.insertBefore(i, p.firstChild);
    });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function css() {
    if (document.getElementById("so-store-css")) return;
    var st = document.createElement("style"); st.id = "so-store-css";
    st.textContent = ".so-buy{display:inline-flex;flex-direction:column;align-items:flex-start;gap:8px;margin-top:14px}" +
      ".so-buy-btn{display:inline-block;background:linear-gradient(180deg,#ecd08f,#d9b46a);color:#14110a;font-weight:800;letter-spacing:.12em;" +
      "text-transform:uppercase;font-size:13px;padding:13px 22px;border-radius:999px;text-decoration:none;box-shadow:0 6px 24px rgba(217,180,106,.25)}" +
      ".so-buy-btn:hover{filter:brightness(1.06)}.so-buy-note{font-size:12px;line-height:1.5;color:#9a9387;max-width:420px}" +
      ".so-buy-note a{color:#d9b46a}";
    document.head.appendChild(st);
  }
  function block(cfg, mode) {
    var d = document.createElement("div"); d.className = "so-buy"; d.setAttribute("data-so-mode", mode);
    var label = mode === "preorder" ? "Pre-order · " + cfg.price : "Buy · " + cfg.price;
    var note = mode === "preorder"
      ? "Card only. Charged today. Includes the Oath Keeper Pack and 48-hour early access: downloads (" + cfg.platforms + ") unlock " +
        (cfg.early_access_label || cfg.launch_label) + ". Full refund any time before launch."
      : "Card only. " + cfg.platforms + " downloads right after checkout.";
    d.innerHTML = '<a class="so-buy-btn" rel="nofollow" href="' + esc(cfg.checkout_url) + '">' + esc(label) + "</a>" +
      '<span class="so-buy-note">' + esc(note) + ' Already ordered? <a href="/purchase/">My purchase</a></span>';
    return d;
  }
  function apply(cfg, now) {
    var mode = effectiveMode(cfg, now == null ? Date.now() : now);
    document.documentElement.setAttribute("data-store-mode", mode);
    if (mode === "off") return mode;
    var slots0 = document.querySelectorAll("[data-preorder-slot]");
    if (mode === "preopen") {
      Array.prototype.forEach.call(slots0, function (s) { s.innerHTML = ""; });
      Array.prototype.forEach.call(document.querySelectorAll(".so-buy"), function (b) { b.parentNode.removeChild(b); });
      setPills(cfg.preopen_text || "Available for Pre-Order | 1.1.2027");
      return mode;
    }
    css();
    var slots = document.querySelectorAll("[data-preorder-slot]");
    if (!slots.length) {
      var pill = document.querySelector(".notice-pill");
      if (pill && pill.parentNode) { var s = document.createElement("span"); s.setAttribute("data-preorder-slot", "fallback"); pill.parentNode.insertBefore(s, pill.nextSibling); slots = [s]; }
    }
    Array.prototype.forEach.call(slots, function (s) { s.innerHTML = ""; s.appendChild(block(cfg, mode)); });
    setPills(mode === "preorder" ? cfg.price + " · Pre-order now · Launches " + (cfg.launch_label || "").replace(/ at .*/, "") : cfg.price + " · Available now");
    if (mode === "live") addons(cfg);
    return mode;
  }
  // Post-launch add-ons (Oath Keeper bonuses sold alone, card only). Only in live mode; the Square links are fetched
  // from cfg.addons_url at that point, so they never sit in the page before launch.
  function addons(cfg) {
    var slot = document.querySelector("[data-addons-slot]");
    if (!slot || !cfg.addons_url || slot.getAttribute("data-filled")) return;
    fetch(cfg.addons_url + "?t=" + Math.floor(Date.now() / 600000), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (sc) {
      var grid = slot.querySelector(".okp-grid") || slot, h = "";
      (sc.addons || []).forEach(function (a) {
        if (!a.url) return;
        h += '<a rel="nofollow" href="' + esc(a.url) + '">' + esc(a.name) + "<span>" + esc(cfg.addon_price || "$1.50") + "</span></a>";
      });
      if (!h) return;
      grid.innerHTML = h;
      slot.setAttribute("data-filled", "1");
      slot.hidden = false;
    }).catch(function () {});
  }
  window.SilentOathStore = { effectiveMode: effectiveMode, apply: apply, addons: addons };
  function load() {
    fetch("/store.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (cfg) {
      apply(cfg);
      // a page left open across Jan 1 / launch flips on its own
      [cfg.preorder_opens, cfg.launch].forEach(function (t) {
        var wait = Date.parse(t || "") - Date.now();
        if (wait > 0 && wait < 2147483647) setTimeout(function () { apply(cfg); }, wait + 1000);
      });
    }).catch(function () {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load); else load();
})();
