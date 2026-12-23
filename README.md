# 🏐 Volleyball Highlights

A manga / sports-anime styled highlight reel, built as a plain static site for **GitHub Pages** (no build step).

## Add new videos

Every video in the [YouTube playlist](https://www.youtube.com/playlist?list=PLK4sJSsw4V-ecLFSjZknAW9WqOPIDjfNN) shows up on the site. After uploading new ones to that playlist, refresh the list:

```bash
python3 scripts/sync_playlist.py
git commit -am "Sync playlist" && git push
```

The script needs no API key or extra packages. It reads the playlist, sorts each video into a category from its title (spike, block, set, dig, ace, team, crew, game) and rewrites [`js/videos.js`](js/videos.js).

Name, jersey number, position and the featured video are set at the top of [`scripts/sync_playlist.py`](scripts/sync_playlist.py).

## Publish on GitHub Pages

1. Create a repo (for example `volleyball-highlights`) and push these files to `main`.
2. In the repo: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root**.
3. Your site appears at `https://<your-username>.github.io/volleyball-highlights/`.

## Preview locally

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.
