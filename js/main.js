(() => {
  const P = window.PLAYER || {};
  const PAGE = 24;

  const TYPES = {
    spike: { label: "SPIKE", jp: "スパイク", sfx: "ドンッ!" },
    block: { label: "BLOCK", jp: "ブロック", sfx: "バシッ!" },
    set:   { label: "SET",   jp: "トス",     sfx: "スッ…"   },
    dig:   { label: "DIG",   jp: "レシーブ", sfx: "ザッ!"   },
    serve: { label: "ACE",   jp: "サーブ",   sfx: "ズドン!" },
    team:  { label: "TEAM",  jp: "チーム",   sfx: "ワァッ!" },
    crew:  { label: "CREW",  jp: "仲間",     sfx: "ニッ!"   },
    game:  { label: "GAME",  jp: "試合",     sfx: "ゴゴゴ"  },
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

  /* ---------- data ---------- */
  // Undated videos borrow the date of the video before them in the playlist, so they sort sensibly.
  let lastDate = "";
  const VIDEOS = (window.HIGHLIGHTS || []).map((v, i) => {
    if (v.date) lastDate = v.date;
    const dt = v.date ? new Date(v.date + "T00:00:00") : null;
    return {
      ...v,
      id: parseId(v.url),
      index: i,
      sortKey: v.date || lastDate,
      year: (v.date || lastDate).slice(0, 4),
      haystack: [v.title, v.note, v.type, typeOf(v).label, v.date,
        dt && dt.toLocaleDateString("en-US", { month: "long", year: "numeric" })].join(" ").toLowerCase(),
    };
  });
  const sorted = [...VIDEOS].sort((a, b) =>
    (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.sortKey.localeCompare(a.sortKey) || a.index - b.index);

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
  const years = [...new Set(VIDEOS.map((v) => v.year).filter(Boolean))].sort().reverse();
  const statItems = [
    { n: VIDEOS.length, label: "Highlights", jp: "ハイライト" },
    { n: years.length, label: "Seasons", jp: "シーズン" },
    ...Object.keys(TYPES)
      .filter((t) => counts[t])
      .sort((a, b) => counts[b] - counts[a])
      .slice(0, 4)
      .map((t) => ({ n: counts[t], label: TYPES[t].label + (counts[t] > 1 ? "S" : ""), jp: TYPES[t].jp })),
  ];
  $("#statsGrid").innerHTML = statItems
    .map((s) => `<div class="stat"><span class="stat__num" data-count="${s.n}">0</span><span class="stat__label">${esc(s.label)}<span class="stat__jp">${esc(s.jp)}</span></span></div>`)
    .join("");

  /* ---------- filters ---------- */
  const state = { type: "all", year: "all", q: "", shown: PAGE };

  const chips = (el, key, items) => {
    el.innerHTML = items
      .map(([k, label, n]) => `<button class="chip" role="tab" data-${key}="${k}" aria-selected="${state[key] === k}">${label}${n != null ? `<small>${n}</small>` : ""}</button>`)
      .join("");
    el.addEventListener("click", (e) => {
      const btn = e.target.closest(`[data-${key}]`);
      if (!btn) return;
      state[key] = btn.dataset[key];
      state.shown = PAGE;
      el.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-selected", c === btn));
      render();
    });
  };
  chips($("#filters"), "type", [
    ["all", "ALL", VIDEOS.length],
    ...Object.keys(TYPES).filter((t) => counts[t]).map((t) => [t, TYPES[t].label, counts[t]]),
  ]);
  chips($("#years"), "year", [["all", "ALL YEARS"], ...years.map((y) => [y, y, VIDEOS.filter((v) => v.year === y).length])]);

  let qTimer;
  $("#search").addEventListener("input", (e) => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = e.target.value.trim().toLowerCase(); state.shown = PAGE; render(); }, 150);
  });

  /* ---------- panels ---------- */
  const isDefaultView = () => state.type === "all" && state.year === "all" && !state.q;

  function panelHTML(v) {
    const t = typeOf(v);
    const big = v.featured && isDefaultView();
    const media = v.id
      ? `<img src="https://i.ytimg.com/vi/${v.id}/${big ? "maxresdefault" : "hqdefault"}.jpg" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${v.id}/hqdefault.jpg'">`
      : `<div class="placeholder"><span>${esc(t.sfx)}</span></div>`;
    const meta = [fmtDate(v.date), v.note].filter(Boolean).map(esc).join(" · ");
    return `
      <article class="panel${big ? " panel--featured" : ""}" tabindex="0" data-index="${v.index}" aria-label="Play ${esc(v.title)}">
        <div class="panel__media">
          ${media}
          <span class="badge panel__badge">${esc(t.label)}</span>
          <span class="panel__sfx" aria-hidden="true">${esc(t.sfx)}</span>
          <span class="panel__play" aria-hidden="true"></span>
          <div class="panel__caption">
            <h3>${esc(v.title || "Untitled")}</h3>
            ${meta ? `<p>${meta}</p>` : ""}
          </div>
        </div>
      </article>`;
  }

  function render() {
    const words = state.q.split(/\s+/).filter(Boolean);
    const list = sorted.filter((v) =>
      (state.type === "all" || v.type === state.type) &&
      (state.year === "all" || v.year === state.year) &&
      words.every((w) => v.haystack.includes(w)));
    const page = list.slice(0, state.shown);
    $("#panels").innerHTML = page.map(panelHTML).join("");
    $("#empty").hidden = list.length > 0;
    $("#more").hidden = page.length >= list.length;
    $("#resultCount").textContent = list.length
      ? `SHOWING ${page.length} OF ${list.length} HIGHLIGHT${list.length === 1 ? "" : "S"}`
      : "";
    observePanels();
  }

  $("#more").addEventListener("click", () => {
    const from = state.shown;
    state.shown += PAGE;
    render();
    // keep the eye where the new panels start
    const first = $("#panels").children[from];
    if (first) first.focus({ preventScroll: true });
  });

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      setTimeout(() => el.classList.add("is-in"), +el.dataset.delay || 0);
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
      : `<div class="placeholder" style="position:relative;height:100%"><span>No video link yet</span></div>`;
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
