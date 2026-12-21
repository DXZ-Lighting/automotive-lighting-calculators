#!/usr/bin/env python3
"""Compose the six-tool widget page, plugin assets, release zip and WordPress content.

Canonical sources live in ``src/``:

* ``engineering-tools.css``  - styles for the widget (also used by the embed page)
* ``engineering-tools.js``   - UI code; reads inputs and calls ``window.DXZCalc``
* ``engine.js``              - pure calculation engine (no DOM, no network)
* ``schema.json``            - JSON-LD graph (WebApplication, BreadcrumbList, FAQPage)
* ``engineering-tools.body.html`` - markup between the opening ``#eng-tools`` div and
  the scripts.  ``<!--ENG-FAQ-->`` is replaced from schema.json.

Outputs:

* ``examples/wordpress-engineering-tools.html`` - self-contained preview page
* ``examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators/``
  assets, schema and ``data/dxz-engineering-tools.raw.html`` (page content used by
  the build script that touches WordPress)
* ``examples/wordpress-engineering-calculators-plugin/dxz-engineering-calculators-<version>.zip``

Run from anywhere: ``python scripts/build_widget.py`` (or ``--check`` to verify
without writing).
"""
from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
PLUGIN = ROOT / "examples" / "wordpress-engineering-calculators-plugin" / "dxz-engineering-calculators"
VERSION = "2.1.2"

TOOL_IDS = ("eng-photo-form", "eng-vd-form", "eng-amp-form", "eng-beam-form", "eng-bar-form", "eng-exc-form")


def read(name: str) -> str:
    return (SRC / name).read_text(encoding="utf-8").replace("\r\n", "\n")


def safe_script(text: str) -> str:
    """Prevent a literal closing script tag inside inline JavaScript."""
    return re.sub(r"</script", r"<\/script", text, flags=re.I)


def faq_html(schema: dict) -> str:
    nodes = {node["@type"]: node for node in schema["@graph"]}
    out = []
    for item in nodes["FAQPage"]["mainEntity"]:
        question = html.escape(item["name"], quote=False)
        answer = html.escape(item["acceptedAnswer"]["text"], quote=False)
        out.append(f"  <h3>{question}</h3>\n  <p>{answer}</p>")
    return "\n".join(out)


def build_standalone(css: str, body: str, engine: str, ui: str, schema_text: str) -> str:
    """Complete preview document (also served by GitHub Pages). WordPress uses the raw content."""
    title = "LED Lighting &amp; DC Power Calculators | DXZ Lighting"
    return (
        "<!doctype html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f"<title>{title}</title>\n"
        '<meta name="description" content="Six free DXZ Lighting engineering calculators: LED beam reach and illuminance, DC voltage drop, LED amp draw, beam spread, light bar power and excavator work lighting. Browser-only; formulas, assumptions and limits shown.">\n'
        "<style>\n" + css.strip("\n") + "\n</style>\n"
        "</head>\n"
        '<body style="margin:0;background:#0f1318;color:#f4f6f8;font-family:system-ui,-apple-system,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased">\n'
        '<div class="dxz-eng" id="eng-tools">\n'
        '<h1 class="eng-preview-title" style="padding-top:46px">LED Lighting &amp; DC Power Calculators</h1>\n'
        + body.strip("\n") + "\n"
        "<script>\n" + safe_script(engine.strip("\n")) + "\n</script>\n"
        "<script>\n" + safe_script(ui.strip("\n")) + "\n</script>\n"
        '<script type="application/ld+json">\n' + schema_text.strip("\n") + "\n</script>\n"
        "</div>\n"
        "</body>\n"
        "</html>\n"
    )


def build_raw_content(body: str) -> str:
    """WordPress page content: markup only. CSS/JS come from the plugin, schema from its template."""
    return (
        "<!-- wp:html -->\n"
        '<div class="dxz-eng" id="eng-tools">\n'
        + body.strip("\n") + "\n"
        "</div>\n"
        "<!-- /wp:html -->\n"
    )


def build_embed(css: str, engine: str, ui: str) -> str:
    """Self-contained single-tool page for iframe embedding; picks the tool from ?tool=."""
    return (
        "<!doctype html>\n"
        '<html lang="en">\n'
        "<head>\n"
        '  <meta charset="utf-8">\n'
        '  <meta name="viewport" content="width=device-width, initial-scale=1">\n'
        "<title>DXZ Lighting calculator (embed)</title>\n"
        '  <meta name="robots" content="index,follow">\n'
        '  <meta name="description" content="Choose one of six free DXZ Lighting engineering calculators to embed: LED voltage drop, amp draw, candela to lux, beam spread, light bar power or excavator lighting.">\n'
        "  <style>\n" + css.strip("\n") + "\n  </style>\n"
        "</head>\n"
        '<body style="margin:0;background:#0f1318">\n'
        '<div id="dxze"><p style="margin:0;padding:18px;color:#dce8f4;font-family:system-ui,sans-serif">Loading the DXZ calculator…</p></div>\n'
        "<script>\n" + safe_script(engine.rstrip("\n")) + "\n</script>\n"
        "<script>\n" + safe_script(ui.rstrip("\n")) + "\n</script>\n"
        "</body>\n"
        "</html>\n"
    )


def write_if_changed(path: Path, data: bytes) -> bool:
    if path.exists() and path.read_bytes() == data:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return True


def zip_plugin() -> Path:
    archive = PLUGIN.parent / f"dxz-engineering-calculators-{VERSION}.zip"
    files = sorted(f for f in PLUGIN.rglob("*") if f.is_file() and "__pycache__" not in f.parts)
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as bundle:
        for path in files:
            bundle.write(path, (Path(PLUGIN.name) / path.relative_to(PLUGIN)).as_posix())
    return archive


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--check", action="store_true", help="report differences without writing")
    args = parser.parse_args()

    css = read("engineering-tools.css")
    ui = read("engineering-tools.js")
    engine = read("engine.js")
    schema_text = read("schema.json")
    body_template = read("engineering-tools.body.html")
    schema = json.loads(schema_text)

    body = body_template.replace("<!--ENG-FAQ-->", faq_html(schema))
    if "<!--ENG-FAQ-->" in body_template:
        assert body.count("<h3>") >= len(schema["@graph"][-1]["mainEntity"]), "FAQ not expanded"

    standalone = build_standalone(css, body, engine, ui, schema_text)
    raw = build_raw_content(body)
    embed = build_embed(read("embed.css"), engine, read("embed.js"))

    outputs: dict[Path, bytes] = {
        ROOT / "examples" / "wordpress-engineering-tools.html": standalone.encode("utf-8"),
        ROOT / "examples" / "embed.html": embed.encode("utf-8"),
        PLUGIN / "assets" / "engineering-tools.css": (css.rstrip("\n") + "\n").encode("utf-8"),
        PLUGIN / "assets" / "engineering-tools.js": (ui.rstrip("\n") + "\n").encode("utf-8"),
        PLUGIN / "assets" / "engine.js": (engine.rstrip("\n") + "\n").encode("utf-8"),
        PLUGIN / "assets" / "measurement-database.css": (read("measurement-database.css").rstrip("\n") + "\n").encode("utf-8"),
        PLUGIN / "assets" / "measurement-database.js": (read("measurement-database.js").rstrip("\n") + "\n").encode("utf-8"),
        PLUGIN / "data" / "schema.json": (schema_text.rstrip("\n") + "\n").encode("utf-8"),
        PLUGIN / "data" / "dxz-engineering-tools.raw.html": raw.encode("utf-8"),
    }
    changed = []
    for path, data in outputs.items():
        if path.exists() and path.read_bytes() == data:
            continue
        changed.append(path.relative_to(ROOT).as_posix())
        if not args.check:
            write_if_changed(path, data)

    if args.check:
        if changed:
            print("out of date:\n  " + "\n  ".join(changed))
            return 1
        print("build outputs are up to date")
        return 0

    archive = zip_plugin()
    for old_zip in PLUGIN.parent.glob("dxz-engineering-calculators-*.zip"):
        if old_zip != archive:
            old_zip.unlink()
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    print("wrote", len(changed), "changed file(s); zip:", archive.name, archive.stat().st_size, "bytes", digest)
    for item in TOOL_IDS:
        assert f'id="{item}"' in standalone, item
    print("standalone:", (ROOT / "examples" / "wordpress-engineering-tools.html").stat().st_size, "bytes")
    print("raw content:", len(raw.encode("utf-8")), "bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
