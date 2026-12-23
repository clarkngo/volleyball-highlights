(() => {
  const P = window.PLAYER || {};
  const VIDEOS = (window.HIGHLIGHTS || []).map((v, i) => ({ ...v, id: parseId(v.url), index: i }));

  const TYPES = {
    spike: { label: "SPIKE", jp: "スパイク", sfx: "ドンッ!" },
    block: { label: "BLOCK", jp: "ブロック", sfx: "バシッ!" },
    serve: { label: "ACE",   jp: "サーブ",   sfx: "ズドン!" },
    dig:   { label: "DIG",   jp: "レシーブ", sfx: "ザッ!"   },
    set:   { label: "SET",   jp: "トス",     sfx: "スッ…"   },
    rally: { label: "RALLY", jp: "ラリー",   sfx: "ゴゴゴ"  },
  };

  /* ---------- helpers ---------- */
  function parseId(url) {
    if (!url) return null;
    const s = String(url).trim();
    if (/^[\w-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
    return m ? m[1] : null;
  }
  const $ = (sel) => document.querySelector(sel);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (d) => {
    if (!d) return "";
    const dt = new Date(d + "T00:00:00");
    return isNaN(dt) ? d : dt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  };
  const typeOf = (v) => TYPES[v.type] || { label: (v.type || "PLAY").toUpperCase(), jp: "", sfx: "ドン!" };

  /* ---------- player info ---------- */
  const setText = (id, val) => { if (val) $(id).textContent = val; };
  setText("#heroName", P.name);
  setText("#heroNumber", P.number);
  setText("#heroPosition", P.position);
  setText("#heroTeam", P.team);
  setText("#heroTagline", P.tagline);
  if (P.name && P.name !== "YOUR NAME") {
    $("#navName").textContent = P.name.toUpperCase();
    document.title = `${P.name} — Volleyball Highlights`;
  }
  if (P.youtubeChannel) $("#channelLink").href = P.youtubeChannel;

  /* ---------- stats ---------- */
  const counts = VIDEOS.reduce((acc, v) => ((acc[v.type] = (acc[v.type] || 0) + 1), acc), {});
  const statItems = [
    { n: VIDEOS.length, label: "Highlights", jp: "ハイライト" },
    ...Object.keys(TYPES)
      .filter((t) => counts[t])
      .map((t) => ({ n: counts[t], label: TYPES[t].label + (counts[t] > 1 ? "S" : ""), jp: TYPES[t].jp })),
  ];
  $("#statsGrid").innerHTML = statItems
    .map((s) => `<div class="stat"><span class="stat__num" data-count="${s.n}">0</span><span class="stat__label">${esc(s.label)}<span class="stat__jp">${esc(s.jp)}</span></span></div>`)
    .join("");

  /* ---------- filters ---------- */
  let active = "all";
  const filterKeys = ["all", ...Object.keys(TYPES).filter((t) => counts[t])];
  $("#filters").innerHTML = filterKeys
    .map((k) => {
      const label = k === "all" ? "ALL" : TYPES[k].label;
      const n = k === "all" ? VIDEOS.length : counts[k];
      return `<button class="chip" role="tab" data-filter="${k}" aria-selected="${k === active}">${label}<small>${n}</small></button>`;
    })
    .join("");
  $("#filters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn) return;
    active = btn.dataset.filter;
    document.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-selected", c === btn));
    render();
  });

  /* ---------- panels ---------- */
  const sorted = [...VIDEOS].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || String(b.date).localeCompare(String(a.date)));

  function panelHTML(v) {
    const t = typeOf(v);
    const media = v.id
      ? `<img src="https://i.ytimg.com/vi/${v.id}/${v.featured ? "maxresdefault" : "hqdefault"}.jpg" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${v.id}/hqdefault.jpg'">`
      : `<div class="placeholder"><span>${esc(t.sfx)}</span></div>`;
    return `
      <article class="panel${v.featured && active === "all" ? " panel--featured" : ""}" tabindex="0" data-index="${v.index}" aria-label="Play ${esc(v.title)}">
        <div class="panel__media">
          ${media}
          <span class="badge panel__badge">${esc(t.label)}</span>
          <span class="panel__sfx" aria-hidden="true">${esc(t.sfx)}</span>
          <span class="panel__play" aria-hidden="true"></span>
          <div class="panel__caption">
            <h3>${esc(v.title || "Untitled")}</h3>
            <p>${esc(fmtDate(v.date))}${v.note ? " · " + esc(v.note) : ""}</p>
          </div>
        </div>
      </article>`;
  }

  function render() {
    const list = sorted.filter((v) => active === "all" || v.type === active);
    $("#panels").innerHTML = list.map(panelHTML).join("");
    $("#empty").hidden = list.length > 0;
    observePanels();
  }

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      setTimeout(() => el.classList.add("is-in"), (+el.dataset.delay || 0));
      io.unobserve(el);
    }),
    { threshold: 0.12 }
  );
  function observePanels() {
    document.querySelectorAll(".panel").forEach((p, i) => {
      p.dataset.delay = (i % 6) * 70;
      io.observe(p);
    });
  }

  /* ---------- count-up stats ---------- */
  const statIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.querySelectorAll("[data-count]").forEach((el) => {
        const end = +el.dataset.count;
        const t0 = performance.now();
        const step = (now) => {
          const p = Math.min(1, (now - t0) / 900);
          el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      statIO.disconnect();
    });
  }, { threshold: 0.4 });
  statIO.observe($("#statsGrid"));

  /* ---------- modal player ---------- */
  const modal = $("#modal");
  let lastFocus = null;
  function openVideo(v) {
    lastFocus = document.activeElement;
    const t = typeOf(v);
    $("#modalBadge").textContent = t.label;
    $("#modalTitle").textContent = v.title || "";
    $("#modalNote").textContent = [fmtDate(v.date), v.note].filter(Boolean).join(" · ");
    $("#modalVideo").innerHTML = v.id
      ? `<iframe src="https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`
      : `<div class="placeholder" style="position:relative;height:100%"><span>Add a YouTube link in js/videos.js</span></div>`;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modal.querySelector(".modal__close").focus();
  }
  function closeVideo() {
    modal.hidden = true;
    $("#modalVideo").innerHTML = "";
    document.body.style.overflow = "";
    lastFocus && lastFocus.focus();
  }
  $("#panels").addEventListener("click", (e) => {
    const p = e.target.closest(".panel");
    if (p) openVideo(VIDEOS[+p.dataset.index]);
  });
  $("#panels").addEventListener("keydown", (e) => {
    const p = e.target.closest(".panel");
    if (p && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openVideo(VIDEOS[+p.dataset.index]); }
  });
  modal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeVideo(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) closeVideo(); });

  render();
})();
