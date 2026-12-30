# Bilkis Akter Dalia — Portfolio

A static portfolio site with its own admin panel. Built with plain HTML, CSS and JavaScript: no framework, no build step, and no paid hosting. It runs on GitHub Pages.

```
index.html            public site
admin/                admin panel (your "adding system"), at  yoursite/admin/
data/content.json     all content (the admin panel edits this for you)
assets/js/main.js     renders the site: GitHub stats, search, galleries, viewer
assets/css/style.css  light + dark theme
assets/img/           profile photo
assets/cv/            CV PDF
assets/uploads/       certificates, event photos and project images uploaded from the admin
```

## 1. Put the site online (one time, ~10 minutes)

1. On GitHub, create a **public** repository named exactly **`Bilkis-A-Dalia.github.io`**.
2. Upload everything inside this folder (drag and drop on GitHub's "Add file → Upload files" works).
3. In the repo go to **Settings → Pages**. Set Source: *Deploy from a branch*, Branch: `main`, folder `/ (root)`, then press **Save**.
4. After a minute the site is live at **https://bilkis-a-dalia.github.io**. Put that link on your CV.

## 2. Create your admin key (one time)

1. Open https://github.com/settings/personal-access-tokens/new
2. Name: `portfolio admin`. Expiration: up to 1 year.
3. Repository access: **Only select repositories** → `Bilkis-A-Dalia.github.io`
4. Permissions → Repository permissions → **Contents: Read and write**
5. Press **Generate token** and copy it.

The token is the key to your site. Don't share it or put it in any file. If it's ever leaked, delete it on GitHub and create a new one.

## 3. Add things

Go to **https://bilkis-a-dalia.github.io/admin/**, paste the token and press Connect. Your username and repository fill in automatically.

- **Import from GitHub** (Projects page or Dashboard): tick your repositories and each becomes a project card. The project title links to the repo and shows its language, stars and last update live.
- **Dashboard:** one-click buttons for + Seminar, + Workshop, + Volunteering, + Project, + Publication and + Update, plus a to-do list (e.g. "6 workshops have no certificate yet").
- **Every section** (activities, projects, publications, education, research, teaching, skills, languages, references, updates): add, edit, duplicate, delete with undo, and reorder by dragging.
- **Uploads:** certificates (image or PDF), event photo galleries, project covers and screenshots, a new profile photo, a new CV. Large photos are resized in the browser before upload.
- **Preview** shows your unsaved changes on the real site before you publish.
- **Save & publish** (or Ctrl+S) commits to GitHub. The live site updates in about a minute.
- **Site settings:** show or hide sections, the GitHub repos shown, the contact form, and references.
- Unsaved work survives a page refresh, and the panel warns before you leave with unsaved changes.

New activity types (e.g. "Hackathon") get their own filter button on the site automatically.

## Contact form → your inbox

Create a free form at https://formspree.io, then paste its endpoint into **Admin → Site settings → Contact form endpoint**. Until you do that, the form opens the visitor's email app.

## Public site features

- Live GitHub profile: repository count, followers and a language breakdown bar, plus your latest repos (cached for 1 hour)
- Project detail pages with galleries, and shareable links (`#project-…`)
- Certificate and photo viewer with ← → keys
- Search everything with **Ctrl+K** or **/**
- Activity filters and search, a news feed, auto-computed stats, dark mode, mobile layout, print-friendly

## Working offline

To preview locally, run `python -m http.server` in this folder and open http://localhost:8000. Browsers block the site from loading its content when you double-click `index.html` directly. The admin panel also has an **offline editor**: edit, press *Download content.json*, then replace `data/content.json` with that file.
