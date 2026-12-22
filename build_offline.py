#!/usr/bin/env python3
"""Builds a 100% standalone PLAY_OFFLINE.html that works forever by double-clicking (no server needed)."""
from pathlib import Path

base = Path(__file__).resolve().parent
pub = base / "public"

html = (pub / "index.html").read_text(encoding="utf-8")
css = (pub / "style.css").read_text(encoding="utf-8")
data_js = (pub / "js" / "data.js").read_text(encoding="utf-8")
audio_js = (pub / "js" / "audio.js").read_text(encoding="utf-8")
sprites_js = (pub / "js" / "sprites.js").read_text(encoding="utf-8")
game_js = (pub / "js" / "game.js").read_text(encoding="utf-8")

# Inline CSS
html = html.replace('<link rel="stylesheet" href="/style.css" />', f"<style>\n{css}\n</style>")

# Remove absolute manifest/icon links that fail on file://
html = html.replace('<link rel="manifest" href="/manifest.json" />', "")
html = html.replace('<link rel="apple-touch-icon" href="/icon-192.png" />', "")
html = html.replace('<link rel="icon" href="/icon-192.png" />', "")

# Inline JS modules in exact load order
scripts_block = (
    "<script>\n" + data_js + "\n</script>\n"
    "<script>\n" + audio_js + "\n</script>\n"
    "<script>\n" + sprites_js + "\n</script>\n"
    "<script>\n" + game_js + "\n</script>"
)
old_scripts = (
    '  <script src="/js/data.js"></script>\n'
    '  <script src="/js/audio.js"></script>\n'
    '  <script src="/js/sprites.js"></script>\n'
    '  <script src="/js/game.js"></script>'
)
assert old_scripts in html, "Could not find script tags block!"
html = html.replace(old_scripts, scripts_block)

out = base / "PLAY_OFFLINE.html"
out.write_text(html, encoding="utf-8")
print(f"Built {out} ({out.stat().st_size:,} bytes)")
