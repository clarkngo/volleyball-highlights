#!/usr/bin/env python3
"""Pull every video from the YouTube playlist and regenerate js/videos.js.

Usage:  python3 scripts/sync_playlist.py
No API key or extra packages needed.
"""
import json, re, sys, urllib.request
from pathlib import Path

PLAYLIST_ID = "PLK4sJSsw4V-ecLFSjZknAW9WqOPIDjfNN"
FEATURED_ID = "AydqGRKkHNM"
OUT = Path(__file__).resolve().parent.parent / "js" / "videos.js"
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9"}

PLAYER = {
    "name": "CLARK",
    "number": "10",
    "position": "Outside · Setter · Middle",
    "team": "2023 — 2026",
    "tagline": "Every jump. Every set. Every point that mattered.",
    "youtubeChannel": f"https://www.youtube.com/playlist?list={PLAYLIST_ID}",
}

def http(url, data=None):
    req = urllib.request.Request(url, data=data, headers={**UA, **({"Content-Type": "application/json"} if data else {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8")

def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values(): yield from walk(v)
    elif isinstance(o, list):
        for v in o: yield from walk(v)

def text(t):
    if not t: return ""
    if "simpleText" in t: return t["simpleText"]
    return "".join(r.get("text", "") for r in t.get("runs", []))

def video_of(item):
    """Return (id, title) for a playlist item in either old or new YouTube layout."""
    if "playlistVideoRenderer" in item:
        r = item["playlistVideoRenderer"]
        if r.get("videoId") and r.get("isPlayable", True):
            return r["videoId"], text(r.get("title"))
    if "lockupViewModel" in item:
        l = item["lockupViewModel"]
        if l.get("contentType") == "LOCKUP_CONTENT_TYPE_VIDEO" and l.get("contentId"):
            title = l.get("metadata", {}).get("lockupMetadataViewModel", {}).get("title", {}).get("content", "")
            return l["contentId"], title
    return None

def token_of(item):
    for k in ("continuationItemRenderer", "continuationItemViewModel"):
        if k in item:
            for x in walk(item[k]):
                if isinstance(x.get("continuationCommand"), dict) and "token" in x["continuationCommand"]:
                    return x["continuationCommand"]["token"]
    return None

def extract(data):
    """Find the list that holds the playlist's videos; return its videos and next-page token."""
    vids, token = [], None
    lists = [v for d in walk(data) for v in d.values() if isinstance(v, list)]
    for lst in lists:
        found = [video_of(i) for i in lst if isinstance(i, dict)]
        found = [f for f in found if f]
        if found:
            vids += found
            token = next((t for t in (token_of(i) for i in lst if isinstance(i, dict)) if t), token)
    return vids, token

def fetch_all():
    html = http(f"https://www.youtube.com/playlist?list={PLAYLIST_ID}&hl=en")
    initial = json.loads(re.search(r"var ytInitialData = (\{.*?\});</script>", html, re.S).group(1))
    key = re.search(r'"INNERTUBE_API_KEY":"([^"]+)"', html).group(1)
    ver = re.search(r'"INNERTUBE_CLIENT_VERSION":"([^"]+)"', html).group(1)
    vids, token = extract(initial)
    while token:
        body = json.dumps({"context": {"client": {"clientName": "WEB", "clientVersion": ver, "hl": "en"}},
                           "continuation": token}).encode()
        more, token = extract(json.loads(http(f"https://www.youtube.com/youtubei/v1/browse?key={key}", body)))
        vids += more
    seen, out = set(), []
    for v in vids:
        if v[0] not in seen:
            seen.add(v[0]); out.append(v)
    return out

MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
DATE_RE = re.compile(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{3,4})\b", re.I)

def parse_date(title):
    m = DATE_RE.search(title)
    if not m: return "", title
    mon, day, yr = MONTHS[m.group(1)[:3].lower()], int(m.group(2)), m.group(3)
    if len(yr) == 3: yr = "202" + yr[-1]          # typo like "204" -> 2024
    return f"{yr}-{mon:02d}-{day:02d}", title[:m.start()] + title[m.end():]

# order matters: first match wins
TYPE_RULES = [
    ("serve", r"\bace|serve(?!\s*receive)"),
    ("team",  r"\bteam\b|\brun\b|recap|tournament|scrimmage|\bhs\b|rall(y|ies)|classic|grass|sand\b"),
    ("block", r"block"),
    ("set",   r"\bsett(er|ing)|\bsets?\b"),
    ("dig",   r"\bdig|pass|defen[cs]e|receive|reception|libero|cover|pancake"),
    ("spike", r"attack|kill|hit|spike|outside|opposite|right side|pipe|shoot|line shot|back row|middle"),
]

GENERIC = {"game day", "evening session", "morning session", "reverse coed 4s"}

def classify(title, short):
    t = title.lower()
    for kind, pat in TYPE_RULES:
        if re.search(pat, t): return kind
    # nothing volleyball-specific left: a teammate's reel if it names someone, else a game
    return "game" if short.lower() in GENERIC else "crew"

def clean_title(t):
    t = re.sub(r"\[.*?\]", "", t)
    t = re.sub(r"\bHD\s*\d{3,4}p\b", "", t, flags=re.I)
    t = re.sub(r"\bClark Volleyball (Highlights|Moments|Soundtrack)\b", "", t, flags=re.I)
    t = re.sub(r"\bVolleyball Highlights\b", "", t, flags=re.I)
    t = re.sub(r"\s+Highlights\b", "", t, flags=re.I)
    t = re.sub(r"^(Evening|Morning)$", r"\1 Session", t.strip())
    t = re.sub(r"\s*[-–—@]\s*$|^\s*[-–—]\s*", "", t.strip())
    t = re.sub(r"\s{2,}", " ", t).strip(" -–—")
    return t or "Game Day"

def main():
    vids = fetch_all()
    if not vids:
        sys.exit("No videos found — YouTube page layout may have changed.")
    rows = []
    for vid, title in vids:
        date, rest = parse_date(title)
        short = clean_title(rest)
        kind = classify(title, short)
        rows.append({
            "url": f"https://youtu.be/{vid}",
            "title": short,
            "type": kind,
            "date": date,
            "note": "Teammate highlight reel" if kind == "crew" else "",
            **({"featured": True} if vid == FEATURED_ID else {}),
        })
    js = ("/* =========================================================\n"
          "   AUTO-GENERATED by scripts/sync_playlist.py — do not edit by hand.\n"
          "   To refresh after uploading new videos:  python3 scripts/sync_playlist.py\n"
          "   (To change your name/number/position, edit PLAYER in that script.)\n"
          "   ========================================================= */\n\n"
          f"window.PLAYER = {json.dumps(PLAYER, ensure_ascii=False, indent=2)};\n\n"
          f"window.HIGHLIGHTS = {json.dumps(rows, ensure_ascii=False, indent=2)};\n")
    OUT.write_text(js, encoding="utf-8")
    counts = {}
    for r in rows: counts[r["type"]] = counts.get(r["type"], 0) + 1
    print(f"{len(rows)} videos -> {OUT.name}  {counts}")

if __name__ == "__main__":
    main()
