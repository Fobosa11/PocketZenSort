#!/usr/bin/env python3
"""Pocket Zen Sort — собирает автономный однофайловый HTML.

Three.js, стили, темы, генератор и игра встраиваются в один файл, без CDN.
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist")


def read(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def safe_js(js):
    # Не позволяем браузеру закрыть тег <script> раньше времени.
    return js.replace("</script", "<\\/script")


def main():
    html = read(os.path.join(SRC, "index.html"))
    css = read(os.path.join(SRC, "styles.css"))
    three = safe_js(read(os.path.join(ROOT, "vendor", "three.min.js")))
    themes = safe_js(read(os.path.join(SRC, "themes.js")))
    logic = safe_js(read(os.path.join(SRC, "levelgen.js")))
    game = safe_js(read(os.path.join(SRC, "game.js")))

    markers = {
        '<link rel="stylesheet" href="styles.css">': "<style>\n" + css + "\n</style>",
        '<script src="../vendor/three.min.js"></script>': "<script>\n" + three + "\n</script>",
        '<script src="themes.js"></script>': "<script>\n" + themes + "\n</script>",
        '<script src="levelgen.js"></script>': "<script>\n" + logic + "\n</script>",
        '<script src="game.js"></script>': "<script>\n" + game + "\n</script>",
    }
    for marker, replacement in markers.items():
        if marker not in html:
            sys.exit("Не найден маркер: " + marker)
        html = html.replace(marker, replacement)

    os.makedirs(DIST, exist_ok=True)
    out = os.path.join(DIST, "PocketZenSort.html")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(html)
    print("OK", out, round(os.path.getsize(out) / 1024, 1), "KB")


if __name__ == "__main__":
    main()
