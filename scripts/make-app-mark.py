"""Renders the app mark (a Playfair Display "S" in cream) and the web icons made from it.

Writes:
  assets/images/app-mark.png    1024px transparent source mark
  public/icons/*.png            icon-192, icon-512, maskable-512, apple-touch-icon (via pwa.py's make_icons)
  assets/images/favicon.png     48px favicon (web.favicon in app.json)

"Selah" is a placeholder name, so rerun this after a rename: python scripts/make-app-mark.py
Needs Pillow and the modern-website skill's pwa.py (for the icon sizes and safe zones).
"""
import importlib.util
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
NIGHT = "#0B120F"
CREAM = (244, 239, 230, 255)
LETTER = "S"
FONT = ROOT / "node_modules/@expo-google-fonts/playfair-display/600SemiBold/PlayfairDisplay_600SemiBold.ttf"
PWA_PY = Path(os.environ.get("PWA_PY", Path.home() / ".claude/skills/modern-website/scripts/pwa.py"))


def render_mark(size: int = 1024, glyph_height: float = 0.74) -> Image.Image:
    """The letter centered on its ink box (not the font's line box), so it sits optically centered."""
    font = ImageFont.truetype(str(FONT), size=size)
    l, t, r, b = font.getbbox(LETTER)
    scale = glyph_height * size / (b - t)
    font = ImageFont.truetype(str(FONT), size=round(size * scale))
    l, t, r, b = font.getbbox(LETTER)
    im = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(im).text(((size - (r - l)) / 2 - l, (size - (b - t)) / 2 - t), LETTER, font=font, fill=CREAM)
    return im


def main() -> None:
    mark = render_mark()
    mark_path = ROOT / "assets/images/app-mark.png"
    mark.save(mark_path, optimize=True)

    if not PWA_PY.exists():
        sys.exit(f"pwa.py not found at {PWA_PY}; set PWA_PY to its path.")
    spec = importlib.util.spec_from_file_location("pwa", PWA_PY)
    pwa = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(pwa)
    icons = ROOT / "public/icons"
    for old in icons.glob("*.png"):
        old.unlink()  # make_icons skips files that exist
    pwa.make_icons(mark_path, icons, NIGHT)

    fav = Image.new("RGBA", (48, 48), NIGHT)
    small = mark.resize((44, 44), Image.LANCZOS)
    fav.alpha_composite(small, (2, 2))
    fav.convert("RGB").save(ROOT / "assets/images/favicon.png", optimize=True)
    print("Wrote", mark_path.relative_to(ROOT), "public/icons/*.png and assets/images/favicon.png")


if __name__ == "__main__":
    main()
