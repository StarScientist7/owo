// OWO apps · desktop layer (see desk.css). Does nothing on phones except keep the "x hours ago" labels fresh.
(() => {
  const wide = matchMedia("(min-width: 1000px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // "3 h ago" from data-t (ms)
  const ago = t => { const m = Math.max(1, Math.round((Date.now() - t) / 60000));
    return m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) === 1 ? "yesterday" : Math.round(m / 1440) + " days ago"; };
  const tick = () => $$("[data-t]").forEach(e => e.textContent = ago(+e.dataset.t));
  tick(); setInterval(tick, 60000);

  // top bar: shadow once scrolled, Apps menu (click, hover, Esc, click outside)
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
      document.addEventListener("keydown", e => { if (e.key === "Escape") set(false); });
    }
  }

  if (!wide.matches) return;

  // app cards: a clear "Open page" button, and a click on the card opens its page (the pop-up sheet stays on phones)
  $$(".apps .app").forEach(card => {
    const pg = $("a.pg", card); if (!pg) return;
    const hint = $(".more-hint", card);
    if (hint && !$(".open-pg", card)) {
      const a = document.createElement("a"); a.className = "open-pg"; a.href = pg.getAttribute("href"); a.textContent = "Open page →";
      hint.after(a);
    }
  });
  document.addEventListener("click", e => {
    const card = e.target.closest(".apps .app");
    if (!card || e.target.closest("a") || !wide.matches) return;
    const pg = $("a.pg", card); if (!pg) return;
    e.stopImmediatePropagation(); e.preventDefault(); location.href = pg.getAttribute("href");
  }, true);
  document.addEventListener("keydown", e => {
    const card = e.target.closest && e.target.closest(".apps .app");
    if (card && (e.key === "Enter" || e.key === " ") && wide.matches) { const pg = $("a.pg", card); if (pg) { e.stopImmediatePropagation(); e.preventDefault(); location.href = pg.getAttribute("href"); } }
  }, true);

  // OWO the pilot flies across the home hero
  const hero = $(".home header");
  if (hero && !$(".flyer", hero)) {
    const f = document.createElement("div"); f.className = "flyer"; f.setAttribute("aria-hidden", "true");
    f.innerHTML = '<img src="mascot/drop-cut.png" alt="">'; hero.prepend(f);
  }

  if (calm.matches) return;

  // things slide in as you scroll to them
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    $$(".apps .app, .owos .owo, .faq details, .checker, .msg, .support, .rel, .promises li, .cbox, .agrid, .adetails, .others li")
      .forEach((el, i) => { el.classList.add("rv"); el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });
  }

  // numbers count up when they come into view
  const count = el => { const n = +el.dataset.n, t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); };
  const nio = "IntersectionObserver" in window && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { count(e.target); nio.unobserve(e.target); } }));
  $$("[data-n]").forEach(el => nio ? nio.observe(el) : count(el));

  // the download total, fresh from GitHub (falls back to the number baked in at build time)
  const dl = $("#dl-total");
  if (dl && dl.dataset.repos) {
    Promise.all(dl.dataset.repos.split(",").map(r => fetch(`https://api.github.com/repos/StarScientist7/${r}/releases?per_page=100`).then(x => x.ok ? x.json() : Promise.reject())))
      .then(all => { const n = all.flat().reduce((s, rel) => s + rel.assets.reduce((a, x) => a + x.download_count, 0), 0);
        if (n > +dl.dataset.n) { dl.dataset.n = n; count(dl); } })
      .catch(() => {});
  }
})();
