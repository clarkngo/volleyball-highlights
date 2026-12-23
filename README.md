# 🏐 Volleyball Highlights

A manga / sports-anime styled highlight reel, built as a plain static site for **GitHub Pages** (no build step).

## Add or change a video

Open [`js/videos.js`](js/videos.js) and add an entry to `HIGHLIGHTS`:

```js
{
  url: "https://youtu.be/VIDEO_ID",   // any YouTube link format works
  title: "Cross-court Kill",
  type: "spike",                      // spike | block | serve | dig | set | rally
  date: "2026-12-20",
  note: "Short caption under the title.",
  featured: true,                     // optional: the big panel (use on one video)
},
```

Your name, jersey number, position and playlist link are in `PLAYER` at the top of the same file.

## Publish on GitHub Pages

1. Create a repo (for example `volleyball-highlights`) and push these files to `main`.
2. In the repo: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root**.
3. Your site appears at `https://<your-username>.github.io/volleyball-highlights/`.

## Preview locally

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.
