<div align="center">

# 🎸 Concerts Archieve

**A personal archive of every concert I've been to since 2011: artists, cities and venues.**

[![CI](https://github.com/iamlykke/my-blog/actions/workflows/ci.yml/badge.svg)](https://github.com/iamlykke/my-blog/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-map-199900?logo=leaflet&logoColor=white)

</div>

---

## ✨ Features

- 📅 **Concert timeline.** Upcoming shows are listed separately; past shows are grouped by year.
- 🎶 **Setlists and notes.** Setlists and encores expand right inside the concert row, and any show can carry a personal note or a link to an external setlist.
- 🗺️ **Map.** Every city with a concert on an interactive Leaflet map at `/map`.
- 🧱 **Swiss style.** Minimal typography on a strict grid.

## 🛠 Tech stack

| Layer     | Technologies                                  |
| --------- | --------------------------------------------- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling   | Tailwind CSS 4, daisyUI                       |
| Map       | Leaflet + react-leaflet                       |
| Data      | JSON and TypeScript modules, no database      |
| Analytics | Vercel Analytics                              |

## 🚀 Getting started

Requires Node.js 20 or newer.

```bash
git clone https://github.com/iamlykke/my-blog.git
cd my-blog
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000). No environment variables are needed locally.

### Scripts

| Command         | Description                      |
| --------------- | -------------------------------- |
| `npm run dev`   | Start the dev server with hot reload |
| `npm run build` | Build for production             |
| `npm run start` | Serve the production build       |
| `npm run lint`  | Run ESLint                       |

## 📝 Adding a concert

Everything is edited in the admin at `/admin`: shows, setlists, notes.

- **Production:** sign in with GitHub (only the IDs in `ADMIN_GITHUB_ID`). Every save is a commit to `master` with `content/concerts.json` / `content/setlists.json`, Vercel redeploys in about a minute. Run `git pull` before working locally.
- **Locally:** `npm run dev` → [localhost:3000/admin](http://localhost:3000/admin), no login, saves straight to the files. `/admin?login` previews the sign-in screen.
- Paste a setlist.fm link and press **Загрузить треки** to pull the setlist (needs `SETLISTFM_API_KEY`).
- **Bulk fill:** `npm run setlists:find` searches setlist.fm for every past show without a setlist (`--year=2025`, `--dry`). It never overwrites existing data; review `git diff` and commit.
- **New city on the map.** Add its coordinates to [`lib/cityCoords.ts`](lib/cityCoords.ts): `"London": [51.5074, -0.1278],`

Environment variables are listed in [`.env.example`](.env.example).

## 📁 Project structure

```
├── app/
│   ├── page.tsx            # Home: the concert archive
│   ├── map/page.tsx        # Concert map
│   └── admin/page.tsx      # Admin (GitHub sign-in in production)
├── components/             # UI components
├── content/concerts.json   # Concert data
├── content/setlists.json   # Setlists and notes, keyed "DD.MM.YYYY|Artist"
├── lib/
│   ├── concerts.ts         # Sorting and grouping
│   ├── cityCoords.ts       # City coordinates
│   ├── setlists.ts         # Setlist lookup
│   ├── auth.ts             # GitHub sign-in session for /admin
│   └── adminStore.ts       # Admin storage: files locally, GitHub commits in production
├── types/                  # TypeScript types
└── public/images/          # Concert photos
```

## ☁️ Deployment

The site is built for [Vercel](https://vercel.com): import the repository and deploy, no extra configuration is required.

GitHub Actions runs lint and a production build on every push and pull request to `master`.

---

<div align="center">
<sub>Made with 🤘</sub>
</div>
