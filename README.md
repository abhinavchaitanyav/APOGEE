# APOGEE — Personal Productivity Workspace

A fully static, mission-control-themed productivity dashboard. No backend, no build step — just three files (`index.html`, `style.css`, `app.js`) and a CDN script for charts. All data lives in the browser's `localStorage`.

## Features

- **Dashboard** — animated orbit-ring completion gauge, live stat cards, upcoming-deadline feed, goal progress, an 84-day activity heatmap
- **Task list** — full CRUD, project/priority/status filters, search, four sort modes
- **Kanban board** — drag-and-drop cards across Backlog → In Progress → Review → Done
- **Goals** — progress rings, categories, target dates
- **Calendar** — month view with tasks plotted per day, click a day to schedule
- **Analytics** — Chart.js line/doughnut/bar charts plus auto-generated insights
- **Pomodoro timer** — focus/short-break/long-break modes, session tracker, chime
- **Persistence** — everything survives a refresh via `localStorage`
- **Fully responsive** — collapses to a bottom tab bar under 820px
- **Motion** — boot sequence, starfield background, view transitions, hover/drag states (all respect `prefers-reduced-motion`)

## Run it locally

No install needed. Either:

- Double-click `index.html`, or
- From this folder: `python3 -m http.server 8000` then open `http://localhost:8000`

## Deploy for free (pick one)

### Netlify (fastest — drag & drop)
1. Go to [app.netlify.com/drop](https://app.netlify.com/drop)
2. Drag this whole folder onto the page
3. You get a live URL immediately (add a custom subdomain in **Site settings**)

### Vercel
1. Go to [vercel.com/new](https://vercel.com/new) → **Deploy without Git** (or push this folder to a GitHub repo and import it)
2. Framework preset: **Other** — no build command needed
3. Deploy

### GitHub Pages
1. Create a new GitHub repo and push these three files to it
2. Repo → **Settings → Pages** → Source: `main` branch, `/ (root)`
3. Your site publishes at `https://<username>.github.io/<repo>/`

### GitHub Pages via CLI
```bash
git init
git add .
git commit -m "Deploy APOGEE workspace"
git branch -M main
git remote add origin https://github.com/<username>/<repo>.git
git push -u origin main
# then enable Pages in the repo settings as above
```

## Notes

- Data is stored per-browser (`localStorage`), so it won't sync across devices — that's expected for a static, backend-free app.
- To reset to the sample data, clear the site's local storage (DevTools → Application → Local Storage → delete `apogee_workspace_v1`) and refresh.
- Charts are loaded from a CDN (`cdn.jsdelivr.net/npm/chart.js`), so the deployed page needs internet access; everything else works fully offline.
