/* ==========================================================================
   Portfolio admin
   A small git-based CMS: reads and writes data/content.json and uploads
   files to assets/uploads/ through the GitHub Contents API.
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
  const arr = (v) => (Array.isArray(v) ? v : []);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const slug = (s) => String(s || "file").toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "file";
  const isPdf = (p) => /\.pdf(\?|#|$)/i.test(p || "");
  const localPreviews = {};   // freshly uploaded files: show them before GitHub Pages has rebuilt
  const siteUrl = (p) => localPreviews[p] || (/^(https?:|data:|blob:)/.test(p) ? p : "../" + p);   // admin lives in /admin/

  function toast(msg, kind = "") {
    const t = document.createElement("div");
    t.className = "toast " + kind;
    t.textContent = msg;
    $("#toasts").appendChild(t);
    setTimeout(() => t.classList.add("out"), kind === "err" ? 7000 : 3200);
    setTimeout(() => t.remove(), kind === "err" ? 7600 : 3800);
    return t;
  }

  /* ==========================================================================
     SCHEMA — describes every editable section and its fields.
     To add a new field to the site, add it here and render it in main.js.
     ========================================================================== */
  const ACTIVITY_TYPES = ["Volunteering", "Workshop", "Seminar", "Training", "Conference", "Competition", "Award", "Course"];
  const SCHEMA = [
    { key: "profile", label: "Profile", kind: "object", fields: [
      { k: "name", label: "Full name" },
      { k: "role", label: "Title / role", help: "Shown under your name" },
      { k: "tagline", label: "Tagline" },
      { k: "status", label: "Status line", help: "Small line above your name, e.g. current position" },
      { k: "photo", label: "Profile photo", type: "image", folder: "profile", help: "Portrait (4:5) works best" },
      { k: "cv", label: "CV (PDF)", type: "file", accept: "application/pdf", folder: "cv", keepName: true, help: "Uploading a new one replaces the download link everywhere" },
      { k: "about", label: "About me", type: "textarea", rows: 9, help: "Leave an empty line between paragraphs" },
      { k: "interests", label: "Research interests", type: "tags" },
      { k: "location", label: "Location", half: true },
      { k: "email", label: "Email", type: "email", half: true },
      { k: "phone", label: "Phone", help: "Leave empty to keep it private", half: true }
    ] },
    { key: "social", label: "Social links", kind: "object", fields: [
      { k: "github", label: "GitHub", type: "url" }, { k: "linkedin", label: "LinkedIn", type: "url" },
      { k: "scholar", label: "Google Scholar", type: "url" }, { k: "orcid", label: "ORCID", type: "url" },
      { k: "researchgate", label: "ResearchGate", type: "url" }, { k: "facebook", label: "Facebook", type: "url" },
      { k: "x", label: "X / Twitter", type: "url" }, { k: "behance", label: "Behance", type: "url" }, { k: "website", label: "Other website", type: "url" }
    ] },
    { key: "news", label: "Updates", kind: "list", noun: "update",
      title: (x) => x.title, sub: (x) => x.date, sort: "date",
      blank: () => ({ date: new Date().toISOString().slice(0, 7), title: "", text: "", link: "" }),
      fields: [
        { k: "date", label: "Month", type: "month", half: true },
        { k: "link", label: "Link (optional)", type: "url", half: true },
        { k: "title", label: "Headline", required: true },
        { k: "text", label: "Details", type: "textarea", rows: 3 }
      ] },
    { key: "activities", label: "Activities & certificates", kind: "list", noun: "activity",
      title: (x) => x.title, sub: (x) => [x.type, x.org, x.period].filter(Boolean).join(" · "),
      badge: (x) => [has(x.certificate) && "certificate", arr(x.photos).length && arr(x.photos).length + " photos"].filter(Boolean),
      group: "type",
      blank: () => ({ type: "Workshop", title: "", org: "", period: "", description: "", certificate: "", photos: [], link: "" }),
      fields: [
        { k: "type", label: "Type", type: "combo", options: ACTIVITY_TYPES, half: true, help: "Pick one or type a new type" },
        { k: "period", label: "Date / period", half: true, placeholder: "Mar 2026  or  Aug 2025 – Sep 2026" },
        { k: "title", label: "Title / role", required: true },
        { k: "org", label: "Organizer / organisation" },
        { k: "description", label: "Short description", type: "textarea", rows: 3 },
        { k: "certificate", label: "Certificate", type: "file", accept: "image/*,application/pdf", folder: "certificates" },
        { k: "photos", label: "Event photos", type: "images", folder: "events" },
        { k: "link", label: "Event link (optional)", type: "url" }
      ] },
    { key: "projects", label: "Projects", kind: "list", noun: "project",
      title: (x) => x.title, sub: (x) => [x.category, x.year].filter(Boolean).join(" · "),
      badge: (x) => [x.featured && "featured", has(x.repo) && "github"].filter(Boolean),
      blank: () => ({ title: "", category: "Research", year: String(new Date().getFullYear()), summary: "", details: "", tags: [], repo: "", link: "", image: "", gallery: [], featured: false }),
      fields: [
        { k: "title", label: "Project title", required: true },
        { k: "category", label: "Category", type: "combo", options: ["Research", "ML", "IoT", "Web", "Embedded", "Networking"], half: true },
        { k: "year", label: "Year", half: true },
        { k: "summary", label: "Card summary", type: "textarea", rows: 3, help: "2–3 sentences shown on the card" },
        { k: "details", label: "Full description", type: "textarea", rows: 8, help: "Shown when someone opens the project. Empty line = new paragraph." },
        { k: "tags", label: "Technologies", type: "tags" },
        { k: "repo", label: "GitHub repository", type: "repo", half: true, help: "Pick from your repos or paste a link. The project title will open it." },
        { k: "link", label: "Live demo / paper", type: "url", half: true },
        { k: "image", label: "Cover image", type: "image", folder: "projects" },
        { k: "gallery", label: "Gallery (screenshots, hardware, results)", type: "images", folder: "projects" },
        { k: "featured", label: "Featured (shown first)", type: "checkbox" }
      ] },
    { key: "publications", label: "Publications", kind: "list", noun: "publication",
      title: (x) => x.title, sub: (x) => [x.venue, x.year].filter(Boolean).join(" · "), badge: (x) => [x.status],
      blank: () => ({ authors: "B. A. Dalia et al.", title: "", venue: "", year: String(new Date().getFullYear()), status: "Under review", type: "Journal", doi: "", pdf: "", code: "" }),
      fields: [
        { k: "title", label: "Title", required: true },
        { k: "authors", label: "Authors" },
        { k: "venue", label: "Journal / conference" },
        { k: "type", label: "Type", type: "select", options: ["Journal", "Conference", "Preprint", "Book chapter", "Thesis"], half: true },
        { k: "status", label: "Status", type: "select", options: ["Published", "Accepted", "Under review", "In preparation"], half: true },
        { k: "year", label: "Year", half: true },
        { k: "doi", label: "DOI or URL", half: true },
        { k: "pdf", label: "PDF", type: "file", accept: "application/pdf", folder: "papers" },
        { k: "code", label: "Code repository", type: "url" }
      ] },
    { key: "experience", label: "Research & work", kind: "list", noun: "position",
      title: (x) => x.title, sub: (x) => [x.org, x.period].filter(Boolean).join(" · "),
      blank: () => ({ title: "", org: "", period: "", supervisor: "", points: [] }),
      fields: [
        { k: "title", label: "Position", required: true, half: true },
        { k: "period", label: "Period", half: true },
        { k: "org", label: "Lab / organisation" },
        { k: "supervisor", label: "Supervisor" },
        { k: "points", label: "What you did", type: "lines", rows: 6, help: "One point per line" }
      ] },
    { key: "education", label: "Education", kind: "list", noun: "degree",
      title: (x) => x.degree, sub: (x) => [x.institution, x.period].filter(Boolean).join(" · "),
      blank: () => ({ degree: "", institution: "", location: "", period: "", result: "", details: "" }),
      fields: [
        { k: "degree", label: "Degree", required: true },
        { k: "institution", label: "Institution" },
        { k: "location", label: "Location", half: true }, { k: "period", label: "Period", half: true },
        { k: "result", label: "Result (CGPA / GPA)" },
        { k: "details", label: "Details (thesis, honours…)", type: "textarea", rows: 3 }
      ] },
    { key: "teaching", label: "Teaching", kind: "list", noun: "course",
      title: (x) => x.course, sub: (x) => [x.role, x.period].filter(Boolean).join(" · "),
      blank: () => ({ role: "Teaching Assistant", course: "", org: "", period: "" }),
      fields: [
        { k: "course", label: "Course", required: true },
        { k: "role", label: "Role", half: true }, { k: "period", label: "Period", half: true },
        { k: "org", label: "Department / university" }
      ] },
    { key: "skills", label: "Skills", kind: "list", noun: "skill group",
      title: (x) => x.group, sub: (x) => arr(x.items).join(", "),
      blank: () => ({ group: "", items: [] }),
      fields: [{ k: "group", label: "Group name", required: true }, { k: "items", label: "Skills", type: "tags" }] },
    { key: "languages", label: "Languages & tests", kind: "list", noun: "language",
      title: (x) => x.name, sub: (x) => x.level,
      blank: () => ({ name: "", level: "", note: "" }),
      fields: [{ k: "name", label: "Language", required: true, half: true }, { k: "level", label: "Level", half: true }, { k: "note", label: "Test scores / notes" }] },
    { key: "references", label: "References", kind: "list", noun: "reference",
      title: (x) => x.name, sub: (x) => x.title,
      blank: () => ({ name: "", title: "", email: "" }),
      fields: [{ k: "name", label: "Name", required: true }, { k: "title", label: "Position" }, { k: "email", label: "Email", type: "email" }] },
    { key: "settings", label: "Site settings", kind: "object", fields: [
      { k: "sections", label: "Sections shown on the site", type: "sections" },
      { k: "siteTitle", label: "Browser tab title", half: true },
      { k: "shortName", label: "Top-left name", half: true },
      { k: "githubUser", label: "GitHub username for repositories", half: true },
      { k: "maxRepos", label: "How many repositories to show", type: "number", half: true },
      { k: "showRepos", label: "Show GitHub repositories", type: "checkbox" },
      { k: "hideRepos", label: "Hide these repositories", type: "tags" },
      { k: "formEndpoint", label: "Contact form endpoint (Formspree)", type: "url", help: "Leave empty and the form opens the visitor's email app" },
      { k: "showReferences", label: "Show references on the contact section", type: "checkbox" }
    ] }
  ];
  const SECTION_NAMES = { news: "Updates", about: "About", education: "Education", research: "Research & experience", projects: "Projects", activities: "Activities & certificates", skills: "Skills", contact: "Contact" };

  /* ==========================================================================
     Storage / GitHub backend
     ========================================================================== */
  const CFG_KEY = "portfolio-admin";
  let cfg = null;          // { owner, repo, branch, token } or { offline:true }
  let content = null;      // the working copy
  let sha = null;          // sha of data/content.json on GitHub
  let dirty = false;

  const store = {
    load() { try { return JSON.parse(localStorage.getItem(CFG_KEY) || sessionStorage.getItem(CFG_KEY) || "null"); } catch (e) { return null; } },
    save(c, remember) { const s = JSON.stringify(c); (remember ? localStorage : sessionStorage).setItem(CFG_KEY, s); },
    clear() { localStorage.removeItem(CFG_KEY); sessionStorage.removeItem(CFG_KEY); }
  };

  async function gh(path, opts = {}) {
    const res = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}${path}`, {
      ...opts,
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${cfg.token}`, "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) }
    });
    if (!res.ok) {
      let msg = res.status + "";
      try { msg = (await res.json()).message || msg; } catch (e) {}
      const err = new Error(msg); err.status = res.status; throw err;
    }
    return res.status === 204 ? null : res.json();
  }
  const b64FromBytes = (bytes) => {
    let s = ""; const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  };
  const b64FromText = (t) => b64FromBytes(new TextEncoder().encode(t));
  const textFromB64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, "")), (c) => c.charCodeAt(0)));

  async function getSha(path) {
    try { return (await gh(`/contents/${path}?ref=${encodeURIComponent(cfg.branch)}`)).sha; }
    catch (e) { if (e.status === 404) return null; throw e; }
  }
  async function putFile(path, base64, message) {
    const existing = await getSha(path);
    return gh(`/contents/${path}`, { method: "PUT", body: JSON.stringify({ message, content: base64, branch: cfg.branch, ...(existing ? { sha: existing } : {}) }) });
  }

  async function loadFromGitHub() {
    const f = await gh(`/contents/data/content.json?ref=${encodeURIComponent(cfg.branch)}`);
    sha = f.sha;
    return JSON.parse(textFromB64(f.content));
  }
  async function loadLocal() {
    const r = await fetch("../data/content.json", { cache: "no-store" });
    if (!r.ok) throw new Error("Could not read ../data/content.json (" + r.status + ")");
    return r.json();
  }

  /* ---------- drafts (survive refresh, power Preview) ---------- */
  const DRAFT = "portfolio-draft";
  function markDirty() {
    dirty = true;
    $("#dirtyPill").hidden = false;
    try { localStorage.setItem(DRAFT, JSON.stringify(content)); localStorage.setItem(DRAFT + "-base", sha || "offline"); } catch (e) {}
    refreshNavCounts();
  }
  function markClean() {
    dirty = false;
    $("#dirtyPill").hidden = true;
    try { localStorage.removeItem(DRAFT); localStorage.removeItem(DRAFT + "-base"); } catch (e) {}
  }
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  /* ==========================================================================
     File uploads (images are resized in the browser before upload)
     ========================================================================== */
  function readAsBytes(file) { return file.arrayBuffer().then((b) => new Uint8Array(b)); }
  async function shrinkImage(file, maxSide = 1800, quality = 0.85) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return { bytes: await readAsBytes(file), ext: file.name.split(".").pop().toLowerCase() };
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 900e3) return { bytes: await readAsBytes(file), ext: file.name.split(".").pop().toLowerCase() };
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", quality));
    return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: "jpg" };
  }
  async function uploadFile(file, field) {
    if (cfg.offline) { toast("Uploading needs GitHub. Put the file in assets/uploads/ and type its path instead.", "err"); return null; }
    if (file.size > 20e6) { toast(`${file.name} is over 20 MB. Please compress it first.`, "err"); return null; }
    const t = toast(`Uploading ${file.name}…`);
    try {
      const { bytes, ext } = file.type.startsWith("image/") ? await shrinkImage(file) : { bytes: await readAsBytes(file), ext: file.name.split(".").pop().toLowerCase() };
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const name = field.keepName ? file.name.replace(/[^\w.\-]+/g, "_") : `${stamp}-${slug(file.name)}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const path = field.folder === "cv" ? `assets/cv/${name}` : field.folder === "profile" ? `assets/img/profile-${stamp}.${ext}` : `assets/uploads/${field.folder || "misc"}/${name}`;
      await putFile(path, b64FromBytes(bytes), `Upload ${path} via admin`);
      localPreviews[path] = URL.createObjectURL(new Blob([bytes], { type: ext === "pdf" ? "application/pdf" : file.type || "application/octet-stream" }));
      t.remove(); toast(`Uploaded ${file.name}`, "ok");
      return path;
    } catch (e) {
      t.remove(); toast(`Upload failed: ${e.message}`, "err"); return null;
    }
  }

  /* ==========================================================================
     Form rendering
     ========================================================================== */
  function fieldId() { return "f" + Math.random().toString(36).slice(2, 9); }

  function renderFields(box, fields, obj) {
    box.innerHTML = "";
    const grid = document.createElement("div");
    grid.className = "fields";
    box.appendChild(grid);
    fields.forEach((f) => grid.appendChild(renderField(f, obj)));
  }

  function renderField(f, obj) {
    const wrap = document.createElement("div");
    wrap.className = "field" + (f.half ? " half" : "") + (["images", "sections"].includes(f.type) ? " full" : "");
    const id = fieldId();
    const label = `<label for="${id}">${esc(f.label)}${f.required ? ' <span class="req">*</span>' : ""}</label>`;
    const help = f.help ? `<span class="help">${esc(f.help)}</span>` : "";
    const val = obj[f.k];
    const set = (v) => { obj[f.k] = v; wrap.dispatchEvent(new CustomEvent("change-field", { bubbles: true })); };

    switch (f.type) {
      case "textarea":
      case "lines": {
        const v = f.type === "lines" ? arr(val).join("\n") : val || "";
        wrap.innerHTML = `${label}<textarea id="${id}" rows="${f.rows || 4}">${esc(v)}</textarea>${help}`;
        $("textarea", wrap).oninput = (e) => set(f.type === "lines" ? e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) : e.target.value);
        break;
      }
      case "tags": {
        wrap.innerHTML = `${label}<div class="tags" id="${id}"></div><span class="help">${esc(f.help || "Press Enter or comma to add")}</span>`;
        const box = $(".tags", wrap);
        let items = arr(val).slice();
        const draw = () => {
          box.innerHTML = items.map((t, i) => `<span class="tag">${esc(t)}<button type="button" data-i="${i}" aria-label="Remove ${esc(t)}">×</button></span>`).join("") + `<input placeholder="add…">`;
          const inp = $("input", box);
          inp.onkeydown = (e) => {
            if ((e.key === "Enter" || e.key === ",") && inp.value.trim()) { e.preventDefault(); items.push(inp.value.trim().replace(/,$/, "")); set(items.slice()); draw(); $("input", box).focus(); }
            else if (e.key === "Backspace" && !inp.value && items.length) { items.pop(); set(items.slice()); draw(); $("input", box).focus(); }
          };
          inp.onblur = () => { if (inp.value.trim()) { items.push(inp.value.trim()); set(items.slice()); draw(); } };
          inp.onpaste = (e) => {
            const txt = (e.clipboardData || window.clipboardData).getData("text");
            if (txt.includes(",")) { e.preventDefault(); items.push(...txt.split(",").map((s) => s.trim()).filter(Boolean)); set(items.slice()); draw(); }
          };
        };
        box.onclick = (e) => { const b = e.target.closest("button[data-i]"); if (b) { items.splice(+b.dataset.i, 1); set(items.slice()); draw(); } else $("input", box).focus(); };
        draw();
        break;
      }
      case "select": {
        wrap.innerHTML = `${label}<select id="${id}">${f.options.map((o) => `<option ${o === val ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>${help}`;
        $("select", wrap).onchange = (e) => set(e.target.value);
        break;
      }
      case "combo": {
        const sec = currentSection && currentSection.kind === "list" ? arr(content[currentSection.key]).map((x) => x[f.k]) : [];
        const opts = [...new Set([...(f.options || []), ...sec].filter(Boolean))];
        wrap.innerHTML = `${label}<input id="${id}" list="${id}-l" value="${esc(val || "")}"><datalist id="${id}-l">${opts.map((o) => `<option value="${esc(o)}">`).join("")}</datalist>${help}`;
        $("input", wrap).oninput = (e) => set(e.target.value.trim());
        break;
      }
      case "repo": {
        wrap.innerHTML = `${label}<input id="${id}" type="url" list="${id}-l" value="${esc(val || "")}" placeholder="https://github.com/…"><datalist id="${id}-l"></datalist>${help}`;
        $("input", wrap).oninput = (e) => set(e.target.value.trim());
        myRepos().then((repos) => { $("datalist", wrap).innerHTML = repos.map((r) => `<option value="${esc(r.html_url)}">${esc(r.name)}</option>`).join(""); }).catch(() => {});
        break;
      }
      case "checkbox": {
        wrap.className += " check-field";
        wrap.innerHTML = `<label class="check"><input type="checkbox" id="${id}" ${val ? "checked" : ""}> ${esc(f.label)}</label>${help}`;
        $("input", wrap).onchange = (e) => set(e.target.checked);
        break;
      }
      case "number": {
        wrap.innerHTML = `${label}<input id="${id}" type="number" min="0" value="${esc(val ?? "")}">${help}`;
        $("input", wrap).oninput = (e) => set(e.target.value === "" ? "" : Number(e.target.value));
        break;
      }
      case "sections": {
        const cur = Object.assign({}, val || {});
        wrap.innerHTML = `${label}<div class="section-toggles">${Object.entries(SECTION_NAMES).map(([k, n]) =>
          `<label class="check"><input type="checkbox" data-k="${k}" ${cur[k] !== false ? "checked" : ""}> ${esc(n)}</label>`).join("")}</div>
          <span class="help">Empty sections are hidden automatically.</span>`;
        wrap.onchange = (e) => { if (e.target.dataset.k) { cur[e.target.dataset.k] = e.target.checked; set(Object.assign({}, cur)); } };
        break;
      }
      case "file":
      case "image": {
        const draw = () => {
          const v = obj[f.k];
          const preview = !has(v) ? `<div class="file__empty">No file</div>`
            : isPdf(v) ? `<a class="file__pdf" href="${esc(siteUrl(v))}" target="_blank" rel="noopener">PDF ↗</a>`
            : `<img src="${esc(siteUrl(v))}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'file__empty',textContent:'not found yet'}))">`;
          wrap.innerHTML = `${label}
            <div class="file">
              <div class="file__preview">${preview}</div>
              <div class="file__side">
                <input id="${id}" class="mono small" value="${esc(v || "")}" placeholder="assets/uploads/…">
                <div class="file__btns">
                  <label class="btn btn--ghost btn--small">Upload…<input type="file" hidden accept="${esc(f.accept || "image/*")}"></label>
                  ${has(v) ? `<button type="button" class="btn btn--ghost btn--small" data-clear>Remove</button>` : ""}
                </div>
                ${help}
              </div>
            </div>`;
          $(`#${id}`, wrap).onchange = (e) => { set(e.target.value.trim()); draw(); };
          $('input[type="file"]', wrap).onchange = async (e) => {
            const file = e.target.files[0]; if (!file) return;
            const path = await uploadFile(file, f);
            if (path) { set(path); draw(); }
          };
          const c = $("[data-clear]", wrap); if (c) c.onclick = () => { set(""); draw(); };
        };
        draw();
        break;
      }
      case "images": {
        let list = arr(val).slice();
        const draw = () => {
          wrap.innerHTML = `${label}
            <div class="gallery">
              ${list.map((p, i) => `<figure draggable="true" data-i="${i}">
                  <img src="${esc(siteUrl(p))}" alt="">
                  <div class="gallery__tools">
                    <button type="button" data-move="-1" data-i="${i}" title="Move left">‹</button>
                    <button type="button" data-move="1" data-i="${i}" title="Move right">›</button>
                    <button type="button" data-del="${i}" title="Remove">×</button>
                  </div></figure>`).join("")}
              <label class="gallery__add">+ Add photos<input type="file" hidden multiple accept="image/*"></label>
            </div>
            <span class="help">Drag to reorder. Images are resized automatically before upload.</span>`;
          $('input[type="file"]', wrap).onchange = async (e) => {
            for (const file of e.target.files) {
              const p = await uploadFile(file, f);
              if (p) { list.push(p); set(list.slice()); }
            }
            draw();
          };
          wrap.querySelector(".gallery").onclick = (e) => {
            const d = e.target.closest("[data-del]"), m = e.target.closest("[data-move]");
            if (d) { list.splice(+d.dataset.del, 1); set(list.slice()); draw(); }
            if (m) {
              const i = +m.dataset.i, j = i + +m.dataset.move;
              if (j >= 0 && j < list.length) { [list[i], list[j]] = [list[j], list[i]]; set(list.slice()); draw(); }
            }
          };
          let dragFrom = null;
          $$("figure", wrap).forEach((fig) => {
            fig.ondragstart = () => { dragFrom = +fig.dataset.i; fig.classList.add("dragging"); };
            fig.ondragend = () => fig.classList.remove("dragging");
            fig.ondragover = (e) => e.preventDefault();
            fig.ondrop = (e) => {
              e.preventDefault(); const to = +fig.dataset.i;
              if (dragFrom === null || dragFrom === to) return;
              const [it] = list.splice(dragFrom, 1); list.splice(to, 0, it); set(list.slice()); draw();
            };
          });
        };
        draw();
        break;
      }
      default: {
        wrap.innerHTML = `${label}<input id="${id}" type="${f.type || "text"}" value="${esc(val || "")}" placeholder="${esc(f.placeholder || "")}">${help}`;
        $("input", wrap).oninput = (e) => set(e.target.value);
      }
    }
    return wrap;
  }

  /* ==========================================================================
     Views
     ========================================================================== */
  let currentSection = null;

  function buildNav() {
    $("#sideNav").innerHTML = `<a href="#dashboard" data-view="dashboard">Dashboard</a>` +
      SCHEMA.map((s) => `<a href="#${s.key}" data-view="${s.key}">${esc(s.label)}${s.kind === "list" ? `<span class="count" data-count="${s.key}"></span>` : ""}</a>`).join("");
    refreshNavCounts();
  }
  function refreshNavCounts() {
    $$("[data-count]").forEach((el) => (el.textContent = arr(content[el.dataset.count]).length));
  }

  function route() {
    const key = location.hash.slice(1) || "dashboard";
    $$("#sideNav a").forEach((a) => a.classList.toggle("active", a.dataset.view === key));
    document.body.classList.remove("side-open");
    const sec = SCHEMA.find((s) => s.key === key);
    if (!sec) return renderDashboard();
    currentSection = sec;
    $("#viewTitle").textContent = sec.label;
    sec.kind === "object" ? renderObjectView(sec) : renderListView(sec);
    $("#view").scrollTop = 0;
  }

  function renderDashboard() {
    currentSection = null;
    $("#viewTitle").textContent = "Dashboard";
    const certs = arr(content.activities).filter((a) => has(a.certificate)).length;
    const missing = arr(content.activities).filter((a) => !has(a.certificate) && a.type !== "Volunteering").length;
    const noRepo = arr(content.projects).filter((p) => !has(p.repo)).length;
    $("#view").innerHTML = `
      <div class="dash">
        <div class="quick">
          <button class="quick__btn" data-add="activities" data-type="Seminar"><b>+ Seminar</b><span>with certificate</span></button>
          <button class="quick__btn" data-add="activities" data-type="Workshop"><b>+ Workshop</b><span>or training</span></button>
          <button class="quick__btn" data-add="activities" data-type="Volunteering"><b>+ Volunteering</b><span>role or event</span></button>
          <button class="quick__btn" data-add="projects"><b>+ Project</b><span>linked to GitHub</span></button>
          <button class="quick__btn" data-import="1"><b>⇣ Import</b><span>projects from GitHub</span></button>
          <button class="quick__btn" data-add="publications"><b>+ Publication</b><span>paper or preprint</span></button>
          <button class="quick__btn" data-add="news"><b>+ Update</b><span>news on the home page</span></button>
        </div>
        <div class="dash__grid">
          ${SCHEMA.filter((s) => s.kind === "list").map((s) => `<a class="dash__stat" href="#${s.key}"><b>${arr(content[s.key]).length}</b><span>${esc(s.label)}</span></a>`).join("")}
        </div>
        <div class="todo">
          <h3>Worth doing next</h3>
          <ul>
            ${missing ? `<li><a href="#activities">${missing} workshops/trainings have no certificate uploaded yet</a></li>` : ""}
            ${noRepo ? `<li><a href="#projects">${noRepo} projects have no GitHub link yet</a></li>` : ""}
            ${!has(content.settings?.formEndpoint) ? `<li><a href="#settings">Connect the contact form to Formspree so messages reach your inbox</a></li>` : ""}
            ${!has(content.social?.scholar) ? `<li><a href="#social">Add your Google Scholar or ORCID profile</a></li>` : ""}
            <li class="muted">${certs} certificate${certs === 1 ? "" : "s"} online right now</li>
          </ul>
        </div>
        <p class="muted small mono">${cfg.offline ? "Offline mode: changes are kept in this browser until you download content.json."
          : `Connected to ${esc(cfg.owner)}/${esc(cfg.repo)} (${esc(cfg.branch)}). Saving commits to GitHub, and the site rebuilds in about a minute.`}</p>
      </div>`;
    const imp = $("[data-import]");
    if (imp) imp.onclick = () => { history.pushState(null, "", "#projects"); route(); importFromGitHub(SCHEMA.find((s) => s.key === "projects")); };
    $$("[data-add]").forEach((b) => (b.onclick = () => {
      history.pushState(null, "", "#" + b.dataset.add);
      route();
      openEditor(SCHEMA.find((s) => s.key === b.dataset.add), -1, b.dataset.type ? { type: b.dataset.type } : null);
    }));
  }

  function renderObjectView(sec) {
    content[sec.key] = content[sec.key] || {};
    $("#view").innerHTML = `<div class="panel"><div id="objForm"></div></div>`;
    renderFields($("#objForm"), sec.fields, content[sec.key]);
    $("#objForm").addEventListener("change-field", markDirty);
  }

  function renderListView(sec) {
    const items = (content[sec.key] = arr(content[sec.key]));
    const q = (renderListView.q || {})[sec.key] || "";
    const shown = items.map((x, i) => ({ x, i })).filter(({ x }) => !q || JSON.stringify(x).toLowerCase().includes(q.toLowerCase()));
    $("#view").innerHTML = `
      <div class="list-head">
        <button class="btn" id="addBtn">+ Add ${esc(sec.noun)}</button>
        ${sec.key === "projects" ? `<button class="btn btn--ghost" id="importBtn">Import from GitHub</button>` : ""}
        ${items.length > 5 ? `<input class="search" id="listSearch" type="search" placeholder="Filter…" value="${esc(q)}">` : ""}
        ${sec.sort ? `<button class="btn btn--ghost btn--small" id="sortBtn">Sort by date</button>` : ""}
      </div>
      ${items.length ? `<ol class="items" id="items">
        ${shown.map(({ x, i }) => `
          <li class="item" draggable="${!q}" data-i="${i}">
            <span class="grip" title="Drag to reorder">⋮⋮</span>
            <button class="item__main" data-edit="${i}">
              <strong>${esc(sec.title(x) || "(untitled)")}</strong>
              <span>${esc(sec.sub ? sec.sub(x) || "" : "")}</span>
            </button>
            <span class="item__badges">${(sec.badge ? sec.badge(x) : []).filter(Boolean).map((b) => `<span class="badge">${esc(b)}</span>`).join("")}</span>
            <span class="item__tools">
              <button data-move="-1" data-i="${i}" title="Move up">↑</button>
              <button data-move="1" data-i="${i}" title="Move down">↓</button>
              <button data-dup="${i}" title="Duplicate">⧉</button>
              <button data-del="${i}" title="Delete" class="danger">✕</button>
            </span>
          </li>`).join("")}
      </ol>` : `<div class="empty">Nothing here yet. Add your first ${esc(sec.noun)}.</div>`}
      <p class="muted small">The order here is the order on your site.</p>`;

    $("#addBtn").onclick = () => openEditor(sec, -1);
    const ib = $("#importBtn"); if (ib) ib.onclick = () => importFromGitHub(sec);
    const s = $("#listSearch");
    if (s) s.oninput = () => { renderListView.q = Object.assign(renderListView.q || {}, { [sec.key]: s.value }); renderListView(sec); const n = $("#listSearch"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
    const sb = $("#sortBtn");
    if (sb) sb.onclick = () => { items.sort((a, b) => String(b[sec.sort]).localeCompare(String(a[sec.sort]))); markDirty(); renderListView(sec); };

    const list = $("#items");
    if (!list) return;
    list.onclick = (e) => {
      const ed = e.target.closest("[data-edit]"), mv = e.target.closest("[data-move]"), du = e.target.closest("[data-dup]"), de = e.target.closest("[data-del]");
      if (ed) openEditor(sec, +ed.dataset.edit);
      if (mv) { const i = +mv.dataset.i, j = i + +mv.dataset.move; if (j >= 0 && j < items.length) { [items[i], items[j]] = [items[j], items[i]]; markDirty(); renderListView(sec); } }
      if (du) { const i = +du.dataset.dup; const c = clone(items[i]); items.splice(i + 1, 0, c); markDirty(); renderListView(sec); toast("Duplicated"); }
      if (de) {
        const i = +de.dataset.del;
        if (confirm(`Delete “${sec.title(items[i]) || "this item"}”? You can still undo by not saving.`)) {
          const [removed] = items.splice(i, 1); markDirty(); renderListView(sec);
          const t = toast("Deleted. "); const u = document.createElement("button"); u.textContent = "Undo"; u.className = "link";
          u.onclick = () => { items.splice(i, 0, removed); markDirty(); renderListView(sec); t.remove(); }; t.appendChild(u);
        }
      }
    };
    let from = null;
    $$(".item", list).forEach((li) => {
      li.ondragstart = (e) => { from = +li.dataset.i; li.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; };
      li.ondragend = () => li.classList.remove("dragging");
      li.ondragover = (e) => { e.preventDefault(); li.classList.add("over"); };
      li.ondragleave = () => li.classList.remove("over");
      li.ondrop = (e) => {
        e.preventDefault(); li.classList.remove("over");
        const to = +li.dataset.i; if (from === null || from === to) return;
        const [it] = items.splice(from, 1); items.splice(to, 0, it); markDirty(); renderListView(sec);
      };
    });
  }

  /* ---------- GitHub repositories (public) ---------- */
  let reposPromise = null;
  function myRepos() {
    const user = (content.settings && content.settings.githubUser) || cfg.owner;
    if (!user) return Promise.resolve([]);
    reposPromise = reposPromise || fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((list) => list.filter((r) => !r.fork));
    return reposPromise;
  }
  const repoKey = (url) => { const m = /github\.com\/([^/]+\/[^/#?]+)/i.exec(url || ""); return m ? m[1].replace(/\.git$/, "").toLowerCase() : ""; };
  const prettify = (name) => name.replace(/[_-]+/g, " ").replace(/\b([a-z])/g, (m) => m.toUpperCase()).trim();
  const guessCategory = (r) => {
    const t = (r.name + " " + (r.description || "") + " " + arr(r.topics).join(" ")).toLowerCase();
    if (/(ml|machine|learning|model|predict|deep|neural|data)/.test(t) || r.language === "Jupyter Notebook") return "ML";
    if (/(iot|esp32|arduino|sensor|embedded)/.test(t)) return "IoT";
    if (["HTML", "JavaScript", "CSS", "TypeScript"].includes(r.language) || /(django|web|site|shop|blog|portal|system|management)/.test(t)) return "Web";
    return "Programming";
  };

  async function importFromGitHub(sec) {
    const dlg = $("#editor");
    $("#editorTitle").textContent = "Import projects from GitHub";
    $("#editorOk").textContent = "Import selected";
    $("#editorBody").innerHTML = `<p class="muted">Loading your repositories…</p>`;
    dlg.showModal();
    let repos;
    try { repos = await myRepos(); } catch (e) { $("#editorBody").innerHTML = `<p class="status err">Couldn't load repositories (${esc(e.message)}). Check the GitHub username in Site settings.</p>`; return; }
    const linked = new Set(arr(content.projects).map((p) => repoKey(p.repo)).filter(Boolean));
    const avail = repos.filter((r) => !linked.has(r.full_name.toLowerCase()));
    $("#editorBody").innerHTML = avail.length ? `
      <div class="import-head">
        <input class="search" id="impSearch" type="search" placeholder="Filter repositories…">
        <label class="check"><input type="checkbox" id="impAll"> select all</label>
      </div>
      <ul class="import-list" id="impList">${avail.map((r, i) => `
        <li data-q="${esc((r.name + " " + (r.description || "") + " " + (r.language || "")).toLowerCase())}">
          <label class="check"><input type="checkbox" value="${i}">
            <span><strong>${esc(r.name)}</strong> <span class="muted small">${esc(r.language || "")} · ${new Date(r.pushed_at).getFullYear()}</span>
            <span class="help">${esc(r.description || "No description on GitHub")}</span></span></label>
        </li>`).join("")}</ul>
      <p class="help">Each repo becomes a project card linked to GitHub. You can edit the title, summary and photos afterwards.</p>`
      : `<div class="empty">All your repositories are already linked to projects.</div>`;
    const search = $("#impSearch");
    if (search) search.oninput = () => $$("#impList li").forEach((li) => (li.hidden = !li.dataset.q.includes(search.value.toLowerCase())));
    const all = $("#impAll");
    if (all) all.onchange = () => $$("#impList li:not([hidden]) input").forEach((c) => (c.checked = all.checked));
    $("#editorForm").onsubmit = (e) => {
      if (!e.submitter || e.submitter.value !== "ok" || !avail.length) return;
      const picked = $$("#impList input:checked").map((c) => avail[+c.value]);
      if (!picked.length) { e.preventDefault(); toast("Tick at least one repository", "err"); return; }
      const items = (content[sec.key] = arr(content[sec.key]));
      picked.reverse().forEach((r) => items.unshift({
        title: prettify(r.name), category: guessCategory(r), year: String(new Date(r.created_at).getFullYear()),
        summary: r.description || "", details: "", tags: [r.language, ...arr(r.topics)].filter(Boolean),
        repo: r.html_url, link: r.homepage || "", image: "", gallery: [], featured: false
      }));
      markDirty(); renderListView(sec);
      toast(`Imported ${picked.length} project${picked.length > 1 ? "s" : ""}. Add summaries, then Save & publish.`, "ok");
    };
  }

  /* ---------- item editor dialog ---------- */
  function openEditor(sec, index, preset) {
    const items = (content[sec.key] = arr(content[sec.key]));
    const isNew = index < 0;
    const working = isNew ? Object.assign(sec.blank(), preset || {}) : clone(items[index]);
    $("#editorTitle").textContent = (isNew ? "Add " : "Edit ") + sec.noun;
    $("#editorOk").textContent = isNew ? "Add" : "Done";
    renderFields($("#editorBody"), sec.fields, working);
    const dlg = $("#editor");
    dlg.returnValue = "";
    dlg.showModal();
    const first = $("input:not([type=file]), textarea, select", dlg);
    if (first) setTimeout(() => first.focus(), 30);

    $("#editorForm").onsubmit = (e) => {
      const submitter = e.submitter;
      if (submitter && submitter.value === "ok") {
        const missing = sec.fields.filter((f) => f.required && !has(working[f.k]));
        if (missing.length) { e.preventDefault(); toast(`Please fill in: ${missing.map((m) => m.label).join(", ")}`, "err"); return; }
        if (isNew) items.unshift(working); else items[index] = working;
        markDirty();
        renderListView(sec);
        toast(isNew ? `Added. Press “Save & publish” to put it online.` : "Updated");
      }
    };
  }

  /* ==========================================================================
     Save / preview / download
     ========================================================================== */
  async function save() {
    if (cfg.offline) { download(); return; }
    if (!dirty) { toast("Nothing to save"); return; }
    const btn = $("#saveBtn");
    btn.disabled = true; btn.textContent = "Saving…";
    try {
      content._updated = new Date().toISOString();
      const json = JSON.stringify(content, null, 2) + "\n";
      const res = await gh(`/contents/data/content.json`, {
        method: "PUT",
        body: JSON.stringify({ message: "Update portfolio content via admin", content: b64FromText(json), sha, branch: cfg.branch })
      });
      sha = res.content.sha;
      markClean();
      toast("Saved. Your site updates in about a minute.", "ok");
    } catch (e) {
      if (e.status === 409 || e.status === 422) toast("The file changed on GitHub since you opened it. Download content.json to keep your work, then reload.", "err");
      else toast("Save failed: " + e.message, "err");
    } finally { btn.disabled = false; btn.textContent = cfg.offline ? "Download" : "Save & publish"; }
  }
  function download() {
    content._updated = new Date().toISOString();
    const blob = new Blob([JSON.stringify(content, null, 2) + "\n"], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "content.json" });
    document.body.appendChild(a); a.click(); a.remove();
    toast("Downloaded. Replace data/content.json with this file.");
  }
  function preview() {
    try { localStorage.setItem(DRAFT, JSON.stringify(content)); } catch (e) {}
    window.open("../index.html?preview=1", "_blank", "noopener");
  }

  /* ==========================================================================
     Start-up
     ========================================================================== */
  async function start(c) {
    cfg = c;
    $("#connectView").hidden = true;
    $("#appView").hidden = false;
    $("#repoLabel").textContent = cfg.offline ? "offline mode" : `${cfg.owner}/${cfg.repo}`;
    $("#saveBtn").textContent = cfg.offline ? "Download" : "Save & publish";
    $("#downloadBtn").hidden = !!cfg.offline;
    $("#view").innerHTML = `<p class="muted">Loading content…</p>`;
    try {
      content = cfg.offline ? await loadLocal() : await loadFromGitHub();
    } catch (e) {
      toast("Couldn't load content: " + e.message, "err");
      $("#view").innerHTML = `<div class="empty">Couldn't load <code>data/content.json</code>: ${esc(e.message)}</div>`;
      return;
    }
    // restore an unsaved draft from a previous visit
    try {
      const d = localStorage.getItem(DRAFT), base = localStorage.getItem(DRAFT + "-base");
      if (d && base === (sha || "offline") && confirm("You have unsaved changes from last time. Restore them?")) { content = JSON.parse(d); markDirty(); }
    } catch (e) {}
    buildNav();
    route();
  }

  function guessRepo() {
    const h = location.hostname;
    if (h.endsWith(".github.io")) {
      const owner = h.split(".")[0];
      const seg = location.pathname.split("/").filter(Boolean)[0];
      return { owner, repo: seg && seg !== "admin" ? seg : h };
    }
    return { owner: "", repo: "" };
  }

  document.addEventListener("DOMContentLoaded", () => {
    const g = guessRepo(), f = $("#connectForm");
    f.owner.value = g.owner; f.repo.value = g.repo;

    f.onsubmit = async (e) => {
      e.preventDefault();
      const st = $("#connectStatus");
      const c = { owner: f.owner.value.trim(), repo: f.repo.value.trim(), branch: f.branch.value.trim() || "main", token: f.token.value.trim() };
      cfg = c; st.textContent = "Checking access…"; st.className = "status mono small";
      try {
        const r = await gh("");
        if (!r.permissions || !r.permissions.push) throw new Error("This token can read but not write. Give it Contents: Read and write.");
        store.save(c, f.remember.checked);
        f.token.value = "";
        start(c);
      } catch (err) {
        st.textContent = err.status === 401 ? "That token was rejected. Check it and try again." : err.status === 404 ? "Repository not found, or the token has no access to it." : err.message;
        st.classList.add("err");
      }
    };
    $("#offlineBtn").onclick = () => start({ offline: true });

    $("#saveBtn").onclick = save;
    $("#downloadBtn").onclick = download;
    $("#previewBtn").onclick = preview;
    $("#signOut").onclick = () => { if (dirty && !confirm("You have unsaved changes. Sign out anyway?")) return; store.clear(); dirty = false; location.hash = ""; location.reload(); };
    $("#sideToggle").onclick = () => document.body.classList.toggle("side-open");
    $("#themeBtn").onclick = () => {
      const r = document.documentElement, cur = r.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      const n = cur === "dark" ? "light" : "dark"; r.setAttribute("data-theme", n); try { localStorage.setItem("theme", n); } catch (e) {}
    };
    window.addEventListener("hashchange", () => content && route());
    document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && content) { e.preventDefault(); save(); } });

    const saved = store.load();
    if (saved && saved.token) start(saved);
  });
})();
