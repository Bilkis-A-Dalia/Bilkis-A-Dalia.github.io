/* ==========================================================================
   Portfolio front-end
   Loads data/content.json (edited through /admin) and renders the site.
   ========================================================================== */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
  const arr = (v) => (Array.isArray(v) ? v : []);
  const EXT = `target="_blank" rel="noopener"`;
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const isPdf = (p) => /\.pdf(\?|#|$)/i.test(p || "");
  const paras = (t) => String(t || "").split(/\n\s*\n/).filter((x) => x.trim()).map((x) => `<p>${esc(x.trim()).replace(/\n/g, "<br>")}</p>`).join("");
  const GH_ICON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
  const repoKey = (url) => { const m = /github\.com\/([^/]+\/[^/#?]+)/i.exec(url || ""); return m ? m[1].replace(/\.git$/, "").toLowerCase() : ""; };
  const ghRepoMap = {};   // "owner/name" -> repo data, filled once GitHub loads
  function fillCardGitHub(root = document) {
    $$(".card__gh[data-repo]", root).forEach((el) => {
      const r = ghRepoMap[el.dataset.repo];
      el.innerHTML = `<a class="gh-link" href="https://github.com/${esc(el.dataset.repo)}" ${EXT}>${GH_ICON}${esc(el.dataset.repo.split("/")[1])}</a>` +
        (r ? `${r.language ? `<span>${esc(r.language)}</span>` : ""}<span>★ ${r.stargazers_count}</span><span>updated ${new Date(r.pushed_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>` : "");
    });
  }
  function stagger(container, sel) {
    $$(sel, container).forEach((el, i) => { el.classList.add("reveal"); el.style.setProperty("--i", i % 8); revealIO && revealIO.observe(el); });
  }
  let revealIO = null;
  const fmtMonth = (d) => {
    if (!has(d)) return "";
    const m = /^(\d{4})-(\d{2})/.exec(d);
    return m ? new Date(+m[1], +m[2] - 1).toLocaleDateString(undefined, { month: "short", year: "numeric" }) : d;
  };

  /* ---------- load content ---------- */
  async function loadContent() {
    const params = new URLSearchParams(location.search);
    if (params.has("preview")) {
      try {
        const draft = localStorage.getItem("portfolio-draft");
        if (draft) { $("#previewBar").hidden = false; return JSON.parse(draft); }
      } catch (e) {}
    }
    const res = await fetch("data/content.json", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }

  if ("IntersectionObserver" in window) {
    revealIO = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); revealIO.unobserve(en.target); } }), { threshold: 0.08 });
  }
  loadContent().then(render).catch((err) => {
    console.error(err);
    $("#main").innerHTML = `<section class="wrap section"><h2>Content couldn't load</h2>
      <p class="muted">If you opened <code>index.html</code> straight from your computer, browsers block it from reading
      <code>data/content.json</code>. Run <code>python -m http.server</code> in the folder and open
      <code>http://localhost:8000</code> instead. On GitHub Pages this works automatically.</p></section>`;
  });

  /* ======================================================================== */
  function render(D) {
    const P = D.profile || {}, S = D.social || {}, T = D.settings || {};
    const visible = Object.assign({ news: true, about: true, education: true, research: true, projects: true, activities: true, skills: true, contact: true }, T.sections || {});

    document.title = T.siteTitle || `${P.name} — Portfolio`;
    $("#brand").textContent = T.shortName || P.name;

    /* ---- section visibility (empty or switched off → hidden) ---- */
    const emptyCheck = {
      news: arr(D.news).length, education: arr(D.education).length,
      research: arr(D.experience).length + arr(D.publications).length + arr(D.teaching).length,
      projects: arr(D.projects).length || T.showRepos, activities: arr(D.activities).length,
      skills: arr(D.skills).length, about: has(P.about), contact: true
    };
    let n = 0;
    const navLinks = [];
    $$("main > section[data-title]").forEach((sec) => {
      const on = visible[sec.id] !== false && !!emptyCheck[sec.id];
      sec.hidden = !on;
      if (!on) return;
      n++;
      $(".section__title span", sec).textContent = String(n).padStart(2, "0");
      navLinks.push(`<a href="#${sec.id}">${esc(sec.dataset.title)}</a>`);
    });
    $("#nav").innerHTML = navLinks.join("");

    /* ---- hero ---- */
    $("#heroName").textContent = P.name || "";
    $("#heroRole").textContent = P.role || "";
    $("#heroTagline").textContent = P.tagline || "";
    if (has(P.status)) $("#heroStatus").textContent = P.status; else $("#heroStatus").remove();
    ["#cvTop", "#cvHero"].forEach((id) => { const a = $(id); if (has(P.cv)) a.href = P.cv; else a.remove(); });

    const photo = $("#heroPhoto");
    const initials = (P.name || "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("");
    photo.innerHTML = `<span class="initials" aria-hidden="true">${esc(initials)}</span>`;
    if (has(P.photo)) {
      const img = new Image();
      img.alt = `Photo of ${P.name}`;
      img.onload = () => { photo.innerHTML = ""; photo.appendChild(img); };
      img.src = P.photo;
    }

    const socialDefs = [["github", "github"], ["linkedin", "linkedin"], ["scholar", "google scholar"], ["orcid", "orcid"],
      ["researchgate", "researchgate"], ["facebook", "facebook"], ["x", "x"], ["behance", "behance"], ["website", "website"]];
    const socials = socialDefs.filter(([k]) => has(S[k])).map(([k, label]) => `<li><a href="${esc(S[k])}" ${EXT}>${label} ↗</a></li>`);
    if (has(P.email)) socials.push(`<li><a href="mailto:${esc(P.email)}">email ↗</a></li>`);
    $("#heroLinks").innerHTML = socials.join("");

    /* ---- stats (computed from your content) ---- */
    const certCount = arr(D.activities).filter((a) => has(a.certificate)).length;
    const stats = [
      [arr(D.publications).length, "publication"],
      [arr(D.projects).length, "project"],
      [arr(D.activities).filter((a) => a.type === "Volunteering").length, "leadership role"],
      [arr(D.activities).filter((a) => a.type !== "Volunteering").length, "workshop & training"],
      [certCount, "certificate"]
    ].filter(([v]) => v > 0);
    $("#stats").innerHTML = stats.map(([v, l]) => `<div><dt>${v}</dt><dd>${l}${v === 1 || l.includes("&") ? "" : "s"}</dd></div>`).join("");

    /* ---- news ---- */
    const news = arr(D.news).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const renderNews = (all) => {
      $("#newsList").innerHTML = (all ? news : news.slice(0, 4)).map((x) => `
        <li>
          <time class="mono">${esc(fmtMonth(x.date))}</time>
          <div><strong>${has(x.link) ? `<a href="${esc(x.link)}" ${EXT}>${esc(x.title)} ↗</a>` : esc(x.title)}</strong>
          ${has(x.text) ? `<p>${esc(x.text)}</p>` : ""}</div>
        </li>`).join("");
      $("#newsMore").hidden = all || news.length <= 4;
      stagger($("#newsList"), "li");
    };
    renderNews(false);
    $("#newsMore").onclick = () => renderNews(true);

    /* ---- about ---- */
    $("#aboutBody").innerHTML = paras(P.about);
    $("#interests").innerHTML = arr(P.interests).map((i) => `<li>${esc(i)}</li>`).join("");
    $("#languages").innerHTML = arr(D.languages).map((l) =>
      `<li><strong>${esc(l.name)}</strong> <span class="muted">· ${esc(l.level)}</span>
       ${has(l.note) ? `<span class="lang__note">${esc(l.note)}</span>` : ""}</li>`).join("");

    /* ---- education ---- */
    $("#educationList").innerHTML = arr(D.education).map((e) => `
      <li class="reveal">
        <div class="timeline__date">${esc(e.period)}</div>
        <div>
          <h3>${esc(e.degree)}</h3>
          <p class="org">${esc(e.institution)}${has(e.location) ? ` · ${esc(e.location)}` : ""}</p>
          ${has(e.result) ? `<p class="meta"><span class="badge">${esc(e.result)}</span></p>` : ""}
          ${has(e.details) ? `<p class="meta">${esc(e.details)}</p>` : ""}
        </div>
      </li>`).join("");

    /* ---- experience ---- */
    $("#experienceList").innerHTML = arr(D.experience).map((x) => `
      <li class="reveal">
        <div class="timeline__date">${esc(x.period)}</div>
        <div>
          <h3>${esc(x.title)}</h3>
          <p class="org">${esc(x.org)}</p>
          ${has(x.supervisor) ? `<p class="meta muted">Supervisor: ${esc(x.supervisor)}</p>` : ""}
          ${arr(x.points).length ? `<ul>${x.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
        </div>
      </li>`).join("");

    /* ---- publications ---- */
    const pubs = arr(D.publications);
    if (pubs.length) {
      const counters = {};
      $("#pubList").innerHTML = pubs.map((p) => {
        const letter = (p.type || "Journal")[0].toUpperCase();
        counters[letter] = (counters[letter] || 0) + 1;
        const links = [
          has(p.doi) && `<a href="${esc(/^http/.test(p.doi) ? p.doi : "https://doi.org/" + p.doi)}" ${EXT}>doi ↗</a>`,
          has(p.pdf) && `<a href="${esc(p.pdf)}" ${EXT}>pdf ↗</a>`,
          has(p.code) && `<a href="${esc(p.code)}" ${EXT}>code ↗</a>`
        ].filter(Boolean).join("");
        const authors = esc(p.authors).replace(/(B\.\s?A\.\s?Dalia|Bilkis Akter Dalia)/, "<u>$1</u>");
        return `<li class="reveal" id="pub-${slug(p.title)}" data-label="[${letter}${counters[letter]}]">
          <div>${authors}, “<span class="title">${esc(p.title)}</span>,” <span class="venue">${esc(p.venue)}</span>${has(p.year) ? `, ${esc(p.year)}` : ""}.</div>
          <div class="actions">${has(p.status) ? `<span class="badge">${esc(p.status)}</span>` : ""}${links}</div></li>`;
      }).join("");
    } else $("#pubBlock").remove();

    const teach = arr(D.teaching);
    if (teach.length) {
      $("#teachingList").innerHTML = teach.map((t) => `
        <li><div class="timeline__date">${esc(t.period)}</div>
        <div><h3>${esc(t.role)} — ${esc(t.course)}</h3><p class="org" style="margin:0">${esc(t.org)}</p></div></li>`).join("");
    } else $("#teachBlock").remove();

    /* ---- filters ---- */
    function buildFilters(box, items, key, onChange) {
      const counts = items.reduce((m, it) => ((m[it[key]] = (m[it[key]] || 0) + 1), m), {});
      const cats = ["All", ...Object.keys(counts)];
      if (cats.length <= 2) { box.hidden = true; onChange("All"); return; }
      box.innerHTML = cats.map((c, i) => `<button role="tab" aria-selected="${i === 0}" data-cat="${esc(c)}">${esc(c)}<span class="count">${c === "All" ? items.length : counts[c]}</span></button>`).join("");
      box.onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        $$("button", box).forEach((x) => x.setAttribute("aria-selected", x === b));
        onChange(b.dataset.cat);
      };
      onChange("All");
    }

    /* ---- projects ---- */
    const projects = arr(D.projects).slice().sort((a, b) => (b.featured === true) - (a.featured === true));
    const renderProjects = (cat) => {
      const shown = cat === "All" ? projects : projects.filter((p) => p.category === cat);
      $("#projectList").innerHTML = shown.map((p) => {
        const cover = p.image || arr(p.gallery)[0];
        return `<article class="card" data-project="${projects.indexOf(p)}" tabindex="0" role="button" aria-label="Open ${esc(p.title)}">
          ${has(cover) ? `<img class="card__img" src="${esc(cover)}" alt="" loading="lazy">` : ""}
          <div class="card__body">
            <div class="card__top"><span>${esc(p.category)}${p.featured ? " · featured" : ""}</span><span>${esc(p.year)}</span></div>
            <h3>${has(p.repo) ? `<a href="${esc(p.repo)}" ${EXT} title="Open on GitHub">${esc(p.title)} ↗</a>` : esc(p.title)}</h3>
            ${repoKey(p.repo) ? `<div class="card__gh" data-repo="${esc(repoKey(p.repo))}"></div>` : ""}
            <p>${esc(p.summary || (has(p.repo) ? "Source code and documentation on GitHub." : ""))}</p>
            ${arr(p.tags).length ? `<ul class="chips">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
            <div class="card__links"><span class="more">details →</span>
              ${has(p.repo) ? `<a href="${esc(p.repo)}" ${EXT}>code ↗</a>` : ""}
              ${has(p.link) ? `<a href="${esc(p.link)}" ${EXT}>live ↗</a>` : ""}</div>
          </div></article>`;
      }).join("");
      fillCardGitHub($("#projectList"));
      stagger($("#projectList"), ".card");
    };
    if (projects.length) buildFilters($("#projectFilters"), projects, "category", renderProjects);

    const sheet = $("#projectSheet");
    function openProject(p) {
      const gal = arr(p.gallery);
      $("#projectSheetBody").innerHTML = `
        <p class="mono small muted">${esc(p.category)} · ${esc(p.year)}</p>
        <h2>${has(p.repo) ? `<a href="${esc(p.repo)}" ${EXT}>${esc(p.title)} ↗</a>` : esc(p.title)}</h2>
        <div class="sheet__links">
          ${has(p.repo) ? `<a class="btn btn--small" href="${esc(p.repo)}" ${EXT}>View code ↗</a>` : ""}
          ${has(p.link) ? `<a class="btn btn--small btn--ghost" href="${esc(p.link)}" ${EXT}>Live / paper ↗</a>` : ""}
        </div>
        ${has(p.image) ? `<img class="sheet__cover" src="${esc(p.image)}" alt="">` : ""}
        <div class="prose">${paras(p.details) || `<p>${esc(p.summary)}</p>`}</div>
        ${arr(p.tags).length ? `<h3 class="mono label">Built with</h3><ul class="chips">${p.tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
        ${gal.length ? `<h3 class="mono label">Gallery</h3><div class="thumbs">${gal.map((g, i) => `<button data-g="${i}"><img src="${esc(g)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}`;
      $$(".thumbs button", sheet).forEach((b) => (b.onclick = () => openViewer(gal, +b.dataset.g, p.title)));
      sheet.showModal();
      history.replaceState(null, "", "#project-" + slug(p.title));
    }
    $("#projectList").addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const c = e.target.closest(".card"); if (c) openProject(projects[+c.dataset.project]);
    });
    $("#projectList").addEventListener("keydown", (e) => {
      const c = e.target.closest(".card"); if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openProject(projects[+c.dataset.project]); }
    });
    sheet.addEventListener("close", () => { if (location.hash.startsWith("#project-")) history.replaceState(null, "", "#projects"); });
    sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) sheet.close(); });

    /* ---- GitHub (live) ---- */
    if (T.showRepos !== false && has(T.githubUser)) loadGitHub(T);

    /* ---- activities ---- */
    const acts = arr(D.activities);
    let actCat = "All";
    const renderActivities = () => {
      const q = $("#activitySearch").value.trim().toLowerCase();
      const shown = acts.filter((a) => (actCat === "All" || a.type === actCat) &&
        (!q || [a.title, a.org, a.description, a.type, a.period].join(" ").toLowerCase().includes(q)));
      $("#activityEmpty").hidden = shown.length > 0;
      $("#activityList").innerHTML = shown.map((a) => {
        const i = acts.indexOf(a), photos = arr(a.photos);
        return `<li class="activity" id="act-${i}">
          <span class="activity__type">${esc(a.type)}</span>
          <div>
            <h3>${has(a.link) ? `<a href="${esc(a.link)}" ${EXT}>${esc(a.title)} ↗</a>` : esc(a.title)}</h3>
            <div class="org">${esc(a.org)}</div>
            ${has(a.description) ? `<p class="desc">${esc(a.description)}</p>` : ""}
            ${photos.length ? `<div class="mini-thumbs">${photos.slice(0, 4).map((ph, k) => `<button data-photos="${i}" data-k="${k}"><img src="${esc(ph)}" alt="" loading="lazy"></button>`).join("")}${photos.length > 4 ? `<button class="more-n" data-photos="${i}" data-k="4">+${photos.length - 4}</button>` : ""}</div>` : ""}
          </div>
          <div class="activity__right">
            ${has(a.period) ? `<span class="activity__date">${esc(a.period)}</span>` : ""}
            ${has(a.certificate) ? `<button class="cert-btn" data-cert="${i}">certificate</button>` : ""}
          </div></li>`;
      }).join("");
      stagger($("#activityList"), ".activity");
    };
    if (acts.length) {
      buildFilters($("#activityFilters"), acts, "type", (c) => { actCat = c; renderActivities(); });
      $("#activitySearch").addEventListener("input", renderActivities);
      $("#activityList").addEventListener("click", (e) => {
        const c = e.target.closest("[data-cert]");
        if (c) { const a = acts[+c.dataset.cert]; openViewer([a.certificate], 0, `${a.title} — ${a.org}`); return; }
        const ph = e.target.closest("[data-photos]");
        if (ph) { const a = acts[+ph.dataset.photos]; openViewer(a.photos, +ph.dataset.k, a.title); }
      });
    }

    /* ---- skills ---- */
    $("#skillList").innerHTML = arr(D.skills).map((g) => `
      <div class="reveal"><h3>${esc(g.group)}</h3><ul class="chips">${arr(g.items).map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("");

    /* ---- contact ---- */
    const short = (u) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    $("#contactList").innerHTML = [
      has(P.email) && ["email", `<a href="mailto:${esc(P.email)}">${esc(P.email)}</a>`],
      has(P.phone) && ["phone", `<a href="tel:${esc(P.phone.replace(/\s/g, ""))}">${esc(P.phone)}</a>`],
      has(P.location) && ["location", esc(P.location)],
      has(S.linkedin) && ["linkedin", `<a href="${esc(S.linkedin)}" ${EXT}>${esc(short(S.linkedin))}</a>`],
      has(S.github) && ["github", `<a href="${esc(S.github)}" ${EXT}>${esc(short(S.github))}</a>`],
      has(S.scholar) && ["scholar", `<a href="${esc(S.scholar)}" ${EXT}>Google Scholar profile</a>`],
      has(P.cv) && ["cv", `<a href="${esc(P.cv)}" download>download pdf ↓</a>`]
    ].filter(Boolean).map(([k, v]) => `<li><span class="k">${k}</span><span>${v}</span></li>`).join("");

    if (T.showReferences !== false && arr(D.references).length) {
      $("#refList").innerHTML = D.references.map((r) => `<li><strong>${esc(r.name)}</strong><span>${esc(r.title)}</span>
        ${has(r.email) ? `<a class="mono small" href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : ""}</li>`).join("");
    } else $("#refBlock").remove();

    setupContactForm(P, T);

    $("#footerText").textContent = `© ${new Date().getFullYear()} ${P.name}${has(D._updated) ? " · updated " + new Date(D._updated).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : ""}`;

    setupPalette(D, projects, openProject);
    setupChrome();
    setupTyped(arr(P.interests));
    stagger(document, ".skills > div");

    // deep links (#project-slug)
    const h = location.hash;
    if (h.startsWith("#project-")) { const p = projects.find((x) => "project-" + slug(x.title) === h.slice(1)); if (p) openProject(p); }
    else if (h) { const t = document.getElementById(h.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  }

  /* ======================================================================== */
  /* Media viewer (certificates, galleries)                                   */
  const viewer = $("#viewer");
  let vItems = [], vIdx = 0, vTitle = "";
  function showViewerItem() {
    const src = vItems[vIdx];
    $("#viewerTitle").textContent = vTitle;
    $("#viewerOpen").href = src;
    $("#viewerCount").textContent = vItems.length > 1 ? `${vIdx + 1} / ${vItems.length}` : "";
    $("#viewerBody").innerHTML = isPdf(src) ? `<iframe src="${esc(src)}" title="Document"></iframe>` : `<img src="${esc(src)}" alt="">`;
    $("#viewerPrev").hidden = $("#viewerNext").hidden = vItems.length < 2;
  }
  function openViewer(items, idx, title) {
    vItems = arr(items).filter(has); if (!vItems.length) return;
    vIdx = Math.min(idx || 0, vItems.length - 1); vTitle = title || "";
    showViewerItem();
    if (typeof viewer.showModal === "function") viewer.showModal(); else window.open(vItems[vIdx], "_blank", "noopener");
  }
  const step = (d) => { vIdx = (vIdx + d + vItems.length) % vItems.length; showViewerItem(); };
  $("#viewerPrev").onclick = () => step(-1);
  $("#viewerNext").onclick = () => step(1);
  $("#viewerClose").onclick = () => viewer.close();
  viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });

  /* ======================================================================== */
  /* GitHub                                                                   */
  function cachedJSON(url, key) {
    try {
      const c = JSON.parse(sessionStorage.getItem(key) || "null");
      if (c && Date.now() - c.t < 3600e3) return Promise.resolve(c.data);
    } catch (e) {}
    return fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((data) => {
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), data })); } catch (e) {}
      return data;
    });
  }
  function loadGitHub(T) {
    const u = T.githubUser;
    $("#githubBlock").hidden = false;
    $("#ghProfile").href = `https://github.com/${u}`;
    Promise.all([
      cachedJSON(`https://api.github.com/users/${encodeURIComponent(u)}`, `gh-user-${u}`),
      cachedJSON(`https://api.github.com/users/${encodeURIComponent(u)}/repos?per_page=100&sort=pushed`, `gh-repos-${u}`)
    ]).then(([user, repos]) => {
      const hide = new Set(arr(T.hideRepos).map((h) => h.toLowerCase()));
      const own = repos.filter((r) => !r.fork && !hide.has(r.name.toLowerCase()));
      // language breakdown
      const langs = {};
      own.forEach((r) => { if (r.language) langs[r.language] = (langs[r.language] || 0) + 1; });
      const total = Object.values(langs).reduce((a, b) => a + b, 0) || 1;
      const top = Object.entries(langs).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const tones = ["var(--accent)", "#5b7a99", "#7d8f5a", "#a8875a", "#8a6f9e", "#6b675f"];
      const stars = own.reduce((s, r) => s + r.stargazers_count, 0);
      $("#ghSummary").innerHTML = `
        <div class="gh-nums mono small">
          <span><b>${user.public_repos}</b> public repos</span>
          <span><b>${user.followers}</b> followers</span>
          <span><b>${stars}</b> stars</span>
          <span>on GitHub since ${new Date(user.created_at).getFullYear()}</span>
        </div>
        ${top.length ? `<div class="langbar" role="img" aria-label="Languages used across repositories">${top.map(([l, c], i) => `<span style="flex:${c};background:${tones[i]}" title="${esc(l)}"></span>`).join("")}</div>
        <ul class="langlegend mono small">${top.map(([l, c], i) => `<li><i style="background:${tones[i]}"></i>${esc(l)} ${Math.round((c / total) * 100)}%</li>`).join("")}</ul>` : ""}`;

      own.forEach((r) => (ghRepoMap[r.full_name.toLowerCase()] = r));
      fillCardGitHub();

      const list = own.filter((r) => !r.archived)
        .sort((a, b) => (b.stargazers_count - a.stargazers_count) || (new Date(b.pushed_at) - new Date(a.pushed_at)));
      const per = T.maxRepos || 6;
      let lang = "All", limit = per;
      const draw = () => {
        const q = $("#repoSearch").value.trim().toLowerCase();
        const match = list.filter((r) => (lang === "All" || r.language === lang) &&
          (!q || (r.name + " " + (r.description || "") + " " + arr(r.topics).join(" ")).toLowerCase().includes(q)));
        const shown = match.slice(0, limit);
        $("#repoList").innerHTML = shown.length ? shown.map((r) => `
          <a class="repo" href="${esc(r.html_url)}" ${EXT}>
            <strong>${esc(r.name.replace(/[_-]+/g, " "))}</strong>
            <p>${esc(r.description || "View the code on GitHub")}</p>
            <div class="meta">${r.language ? `<span><span class="lang-dot"></span>${esc(r.language)}</span>` : ""}
              <span>★ ${r.stargazers_count}</span>
              <span>${new Date(r.pushed_at).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span></div>
          </a>`).join("") : `<p class="muted">No repositories match.</p>`;
        const more = $("#reposMore");
        more.hidden = match.length <= limit;
        more.textContent = `Show all ${match.length} repositories ↓`;
        stagger($("#repoList"), ".repo");
      };
      const repoLangs = [...new Set(list.map((r) => r.language).filter(Boolean))];
      const counts = list.reduce((m, r) => (r.language && (m[r.language] = (m[r.language] || 0) + 1), m), {});
      repoLangs.sort((a, b) => counts[b] - counts[a]);
      $("#repoFilters").innerHTML = ["All", ...repoLangs.slice(0, 7)].map((l, i) =>
        `<button role="tab" aria-selected="${i === 0}" data-l="${esc(l)}">${esc(l)}<span class="count">${l === "All" ? list.length : counts[l]}</span></button>`).join("");
      $("#repoFilters").onclick = (e) => {
        const b = e.target.closest("button"); if (!b) return;
        $$("#repoFilters button").forEach((x) => x.setAttribute("aria-selected", x === b));
        lang = b.dataset.l; limit = per; draw();
      };
      $("#repoSearch").oninput = () => { limit = per; draw(); };
      $("#reposMore").onclick = () => { limit = Infinity; draw(); };
      draw();
    }).catch(() => {
      $("#repoList").innerHTML = `<p class="muted">Couldn't reach GitHub right now. <a href="https://github.com/${esc(u)}" ${EXT}>See repositories on GitHub ↗</a></p>`;
    });
  }

  /* ======================================================================== */
  /* Contact form                                                             */
  function setupContactForm(P, T) {
    const form = $("#contactForm"), status = $("#formStatus");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      status.className = "form__status mono small";
      if (!form.checkValidity()) { status.textContent = "Please add your name, a valid email and a message."; status.classList.add("err"); return; }
      const data = new FormData(form);
      if (data.get("_gotcha")) return;
      if (!has(T.formEndpoint)) {
        const subject = data.get("subject") || `Message from ${data.get("name")}`;
        const body = `${data.get("message")}\n\n— ${data.get("name")} (${data.get("email")})`;
        location.href = `mailto:${P.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        status.textContent = "Opening your email app…";
        return;
      }
      const btn = $("button", form);
      btn.disabled = true; status.textContent = "Sending…";
      try {
        const res = await fetch(T.formEndpoint, { method: "POST", body: data, headers: { Accept: "application/json" } });
        if (!res.ok) throw new Error();
        form.reset(); status.textContent = "Thanks! Your message was sent."; status.classList.add("ok");
      } catch (err) {
        status.innerHTML = `Couldn't send. Please email <a href="mailto:${esc(P.email)}">${esc(P.email)}</a>.`; status.classList.add("err");
      } finally { btn.disabled = false; }
    });
  }

  /* ======================================================================== */
  /* Command palette (Ctrl/⌘ + K)                                             */
  function setupPalette(D, projects, openProject) {
    const dlg = $("#palette"), input = $("#paletteInput"), list = $("#paletteList");
    const items = [];
    $$("main > section[data-title]:not([hidden])").forEach((s) => items.push({ kind: "section", label: s.dataset.title, go: () => s.scrollIntoView() }));
    projects.forEach((p) => items.push({ kind: "project", label: p.title, hint: arr(p.tags).join(" "), go: () => openProject(p) }));
    arr(D.publications).forEach((p) => items.push({ kind: "publication", label: p.title, hint: p.venue, go: () => document.getElementById("pub-" + slug(p.title))?.scrollIntoView({ block: "center" }) }));
    arr(D.activities).forEach((a, i) => items.push({ kind: a.type.toLowerCase(), label: a.title, hint: a.org, go: () => {
      $("#activitySearch").value = ""; $("#activitySearch").dispatchEvent(new Event("input"));
      const b = $('#activityFilters button[data-cat="All"]'); if (b) b.click();
      document.getElementById("act-" + i)?.scrollIntoView({ block: "center" });
    } }));
    if (has(D.profile?.cv)) items.push({ kind: "file", label: "Download CV", go: () => { location.href = D.profile.cv; } });

    let results = [], sel = 0;
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      results = (q ? items.filter((it) => (it.label + " " + (it.hint || "") + " " + it.kind).toLowerCase().includes(q)) : items).slice(0, 12);
      sel = Math.min(sel, Math.max(results.length - 1, 0));
      list.innerHTML = results.length ? results.map((r, i) => `<li role="option" aria-selected="${i === sel}" data-i="${i}"><span>${esc(r.label)}</span><small class="mono">${esc(r.kind)}</small></li>`).join("")
        : `<li class="empty">No results</li>`;
    };
    const run = (i) => { const r = results[i]; if (!r) return; dlg.close(); setTimeout(r.go, 30); };
    const open = () => { input.value = ""; sel = 0; draw(); dlg.showModal(); input.focus(); };
    $("#paletteBtn").onclick = open;
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); dlg.open ? dlg.close() : open(); }
      if (e.key === "/" && !/input|textarea/i.test(document.activeElement.tagName) && !document.querySelector("dialog[open]")) { e.preventDefault(); open(); }
    });
    input.addEventListener("input", () => { sel = 0; draw(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, results.length - 1); draw(); }
      if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); draw(); }
      if (e.key === "Enter") { e.preventDefault(); run(sel); }
    });
    list.addEventListener("click", (e) => { const li = e.target.closest("[data-i]"); if (li) run(+li.dataset.i); });
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }

  /* ======================================================================== */
  /* Typing line under the tagline                                            */
  function setupTyped(words) {
    const el = $("#typed");
    if (!words.length) { el.remove(); return; }
    const prefix = "currently exploring: ";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = prefix + words.join(", "); return; }
    let w = 0, c = 0, del = false;
    const tick = () => {
      const word = words[w];
      c += del ? -1 : 1;
      el.innerHTML = esc(prefix + word.slice(0, c)) + '<span class="caret"></span>';
      let wait = del ? 35 : 75;
      if (!del && c === word.length) { del = true; wait = 1600; }
      else if (del && c === 0) { del = false; w = (w + 1) % words.length; wait = 300; }
      setTimeout(tick, wait);
    };
    tick();
  }

  /* ======================================================================== */
  /* Theme, menu, scroll-spy, reveal                                          */
  function setupChrome() {
    $("#themeToggle").onclick = () => {
      const root = document.documentElement;
      const cur = root.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      const next = cur === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
    };
    const nav = $("#nav"), menuBtn = $("#menuBtn");
    menuBtn.onclick = () => { const o = nav.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", o); };
    nav.addEventListener("click", (e) => { if (e.target.tagName === "A") { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", false); } });

    const bar = $("#progress");
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty("--p", h > 0 ? Math.min(scrollY / h, 1) : 0);
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();

    if (!("IntersectionObserver" in window)) { $$(".reveal").forEach((el) => el.classList.add("in")); return; }
    // count-up stats
    const nums = $$("#stats dt");
    const countIO = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      countIO.unobserve(en.target);
      const el = en.target, end = +el.textContent, t0 = performance.now(), dur = 1100;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const tick = (t) => { const k = Math.min((t - t0) / dur, 1); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
      el.textContent = "0"; requestAnimationFrame(tick);
    }), { threshold: .6 });
    nums.forEach((n) => countIO.observe(n));
    const seenIO = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("seen"); seenIO.unobserve(en.target); } }), { threshold: .15 });
    $$("main > section.section").forEach((s) => seenIO.observe(s));
    const links = $$("a", nav);
    const spy = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (en.isIntersecting) links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === `#${en.target.id}`));
    }), { rootMargin: "-45% 0px -50% 0px" });
    $$("main > section[id]:not([hidden])").forEach((s) => spy.observe(s));
    $$(".reveal").forEach((el) => revealIO.observe(el));
  }
})();
