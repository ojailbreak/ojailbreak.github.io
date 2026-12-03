"""Prepare the public files for the configured GitHub Pages URL."""

import os
import re
import shutil
import sys
from html import escape
from pathlib import Path
from urllib.parse import urlsplit
from xml.sax.saxutils import escape as xml_escape


def build(output: Path) -> None:
    base = urlsplit(os.environ["PAGES_BASE_URL"].strip())
    if base.scheme != "https" or not base.hostname or base.query or base.fragment:
        raise SystemExit("PAGES_BASE_URL must be a public HTTPS address.")
    homepage = base.geturl().rstrip("/") + "/"
    root = Path(__file__).resolve().parent.parent
    metadata = [
        f'<link rel="canonical" href="{escape(homepage)}">',
        f'<meta property="og:url" content="{escape(homepage)}">',
    ]
    verification = os.environ.get("GOOGLE_SITE_VERIFICATION", "").strip()
    if verification:
        if not re.fullmatch(r"[A-Za-z0-9_-]+", verification):
            raise SystemExit("Use only the content value from Google's verification meta tag.")
        metadata.append(f'<meta name="google-site-verification" content="{verification}">')

    page = (root / "index.html").read_text(encoding="utf-8")
    marker = "<!-- Pages metadata -->"
    if page.count(marker) != 1:
        raise SystemExit("Expected one Pages metadata marker in index.html.")
    output.mkdir(parents=True, exist_ok=False)
    (output / "index.html").write_text(
        page.replace(marker, "\n  ".join(metadata)), encoding="utf-8", newline="\n"
    )
    shutil.copytree(root / "assets", output / "assets")
    shutil.copyfile(root / "ojailbreak-installer.exe", output / "ojailbreak-installer.exe")
    verification_file = "googleb60abffd68576550.html"
    shutil.copyfile(root / verification_file, output / verification_file)
    (output / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        f'  <url><loc>{xml_escape(homepage)}</loc></url>\n'
        '</urlset>\n',
        encoding="utf-8",
        newline="\n",
    )
    if base.path in ("", "/"):
        (output / "robots.txt").write_text(
            f"User-agent: *\nAllow: /\nSitemap: {homepage}sitemap.xml\n",
            encoding="utf-8",
            newline="\n",
        )


if __name__ == "__main__":
    build(Path(sys.argv[1]))
