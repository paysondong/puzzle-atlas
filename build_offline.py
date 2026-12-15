"""Bundle the game, art, fonts and licenses as dist/Puzzle-Atlas.html."""

import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "dist" / "Puzzle-Atlas.html"
CSS_MEDIA = {
    "newsreader.woff2": "font/woff2",
    "dmsans.woff2": "font/woff2",
    "contours.svg": "image/svg+xml",
    "grain.png": "image/png",
}


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def data_url(name, media_type):
    contents = base64.b64encode((ROOT / name).read_bytes()).decode("ascii")
    return f"data:{media_type};base64,{contents}"


def replace_once(document, marker, replacement):
    if document.count(marker) != 1:
        raise ValueError(f"Expected exactly one occurrence of {marker!r}")
    return document.replace(marker, replacement)


def main():
    page = read("index.html")
    styles = read("style.css")
    game = read("game.js")
    for filename, media_type in CSS_MEDIA.items():
        styles = replace_once(
            styles, f"url({filename})", f"url({data_url(filename, media_type)})"
        )
    page = replace_once(
        page, '<link rel="stylesheet" href="style.css" />', f"<style>{styles}</style>"
    )

    # Only bundle the scenes declared in the game. Ignore other photos on disk.
    gallery = game.split("const trips = [", 1)[1].split("];", 1)[0]
    names = re.findall(r'\bid:\s*"([A-Za-z0-9_-]+)"', gallery)
    if not names or len(names) != len(set(names)):
        raise ValueError("Expected unique scene IDs in the trips array")
    scenes = {name: data_url(name + ".webp", "image/webp") for name in names}
    licenses = read("LICENSE") + "\n" + read("font-licenses.txt")
    if "</script" in (game + licenses).lower():
        raise ValueError("Cannot embed a closing script tag")

    scripts = (
        f'<script type="application/json" id="scene-images">{json.dumps(scenes)}</script>\n'
        f'<script type="text/plain" id="licenses">{licenses}</script>\n'
        f"<script>{game}</script>"
    )
    page = replace_once(page, '<script src="game.js"></script>', scripts)
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(page, encoding="utf-8")
    print(f"Wrote {OUTPUT.name} with {len(scenes)} scenes to dist/")


if __name__ == "__main__":
    main()
