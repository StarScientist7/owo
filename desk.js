// OWO apps · site layer for every screen (see desk.css).
(() => {
  const BASE = (document.currentScript && document.currentScript.src) || location.href;
  const big = matchMedia("(min-width: 760px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // "3 h ago" from data-t (ms)
  const ago = t => { const m = Math.max(1, Math.round((Date.now() - t) / 60000));
    return m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) === 1 ? "yesterday" : Math.round(m / 1440) + " days ago"; };
  const tick = () => $$("[data-t]").forEach(e => e.textContent = ago(+e.dataset.t));
  tick(); setInterval(tick, 60000);

  // top bar: shadow once scrolled; Apps menu (760px+); ☰ drawer (phones)
  const nav = $(".topnav");
  if (nav) {
    const sc = () => nav.classList.toggle("scrolled", scrollY > 8); sc(); addEventListener("scroll", sc, { passive: true });
    const li = $(".has-menu", nav), b = li && $("button", li);
    if (b) {
      const set = o => { li.classList.toggle("open", o); b.setAttribute("aria-expanded", o); };
      b.addEventListener("click", e => { e.stopPropagation(); set(!li.classList.contains("open")); });
      let t; li.addEventListener("mouseenter", () => { clearTimeout(t); set(true); });
      li.addEventListener("mouseleave", () => { t = setTimeout(() => set(false), 220); });
      document.addEventListener("click", e => { if (!li.contains(e.target)) set(false); });
      document.addEventListener("keydown", e => { if (e.key !== "Escape") return; if (li.classList.contains("open") && $(".menu", li).contains(document.activeElement)) b.focus(); set(false); });
    }
    const burger = $(".burger", nav), drawer = $(".drawer");
    if (burger && drawer) {
      const open = o => { drawer.classList.toggle("open", o); burger.setAttribute("aria-expanded", o); document.body.classList.toggle("drawer-open", o);
                          burger.setAttribute("aria-label", o ? "Close menu" : "Menu"); };
      burger.addEventListener("click", () => open(!drawer.classList.contains("open")));
      drawer.addEventListener("click", e => { if (e.target.closest("a")) open(false); });
      document.addEventListener("keydown", e => { if (e.key === "Escape") open(false); });
      big.addEventListener("change", () => open(false));
    }
  }

  // app cards: a clear "Open page" button everywhere; on bigger screens a click on the card opens its page
  // (on phones a tap still opens the quick sheet, and the button goes to the full page)
  $$(".apps .app").forEach(card => {
    const pg = $("a.pg", card);
    if (pg && !$(".open-pg", card)) for (const hint of $$(".more-hint", card)) {
      const a = document.createElement("a"); a.className = "open-pg"; a.href = pg.getAttribute("href"); a.textContent = "Open page →";
      hint.after(a);
    }
  });
  const toPage = (card, e) => { const pg = $("a.pg", card); if (!pg) return; e.stopImmediatePropagation(); e.preventDefault(); location.href = pg.getAttribute("href"); };
  document.addEventListener("click", e => {
    const card = e.target.closest(".apps .app");
    if (card && !e.target.closest("a") && (big.matches || !document.getElementById("sheet"))) toPage(card, e);
  }, true);
  document.addEventListener("keydown", e => {
    const card = e.target.closest && e.target.closest(".apps .app");
    if (card && (e.key === "Enter" || e.key === " ") && (big.matches || !document.getElementById("sheet"))) toPage(card, e);
  }, true);

  // OWO the pilot flies his 3D biplane round the home headline (three.js, loaded after the page)
  const hero = $(".home header");
  if (hero && !$(".flyer", hero) && window.WebGLRenderingContext) {
    const f = document.createElement("div"); f.className = "flyer"; f.setAttribute("aria-hidden", "true"); hero.prepend(f);
    const go = () => import(new URL("pilot3d.js?v=5", BASE).href).then(m => m.start(f)).catch(() => f.remove());
    const later = () => ("requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 400));
    document.readyState === "complete" ? later() : addEventListener("load", later, { once: true });
  }

  // numbers count up when they come into view; the download total is refreshed from GitHub
  const count = el => { const n = +el.dataset.n;
    if (calm.matches) { el.textContent = n.toLocaleString(); return; }
    const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); };
  const nio = "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { count(e.target); nio.unobserve(e.target); } }));
  $$("[data-n]").forEach(el => nio ? nio.observe(el) : count(el));
  const totals = $$(".dl-total");
  if (totals.length && totals[0].dataset.repos) {
    Promise.all(totals[0].dataset.repos.split(",").map(r => fetch(`https://api.github.com/repos/StarScientist7/${r}/releases?per_page=100`).then(x => x.ok ? x.json() : Promise.reject())))
      .then(all => { const n = all.flat().reduce((s, rel) => s + rel.assets.reduce((a, x) => a + x.download_count, 0), 0);
        totals.forEach(el => { if (n > +el.dataset.n) { el.dataset.n = n; count(el); } });
        window.owoDownloads = n; dispatchEvent(new CustomEvent("owo:downloads", { detail: n })); })   // the pilot's banner uses it too
      .catch(() => {});
  }

  if (calm.matches || !("IntersectionObserver" in window)) return;
  // things slide in as you scroll to them
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  $$(".apps .app, .owos .owo, .faq details, .checker, .msg, .support, .rel, .promises li, .cbox, .agrid, .adetails, .others li, .wn-strip li")
    .forEach((el, i) => { el.classList.add("rv"); el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });
})();
