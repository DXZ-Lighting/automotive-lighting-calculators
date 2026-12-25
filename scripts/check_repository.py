#!/usr/bin/env python3
"""Validate repository structure, local links, CSV shapes, and citation metadata."""

from __future__ import annotations

import argparse
import csv
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = ("README.md", "LICENSE", "CITATION.cff", "CHANGELOG.md")
REQUIRED_DIRS = ("data", "docs", "examples", "tests")
REQUIRED_HEADINGS = (
    "What does this repository answer?",
    "How is throw distance calculated?",
    "How is DC voltage drop calculated?",
    "What test cases are included?",
)


def fail(errors, message):
    errors.append(message)


def check_structure(errors):
    for name in REQUIRED_FILES:
        if not (ROOT / name).is_file():
            fail(errors, f"missing required file: {name}")
    for name in REQUIRED_DIRS:
        if not (ROOT / name).is_dir():
            fail(errors, f"missing required directory: {name}/")
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    if not re.search(r"^Last updated: \d{4}-\d{2}-\d{2}\.$", readme, re.M):
        fail(errors, "README.md lacks a machine-readable Last updated date")
    for heading in REQUIRED_HEADINGS:
        if not re.search(r"^#{2,3} " + re.escape(heading) + r"\s*$", readme, re.M):
            fail(errors, f"README.md lacks required heading: {heading}")
    citation = (ROOT / "CITATION.cff").read_text(encoding="utf-8")
    for key in ("cff-version:", "title:", "authors:", "version:", "date-released:", "url:"):
        if not re.search(r"^" + re.escape(key) + r"\s+\S", citation, re.M):
            fail(errors, f"CITATION.cff lacks required key: {key}")
    if not (ROOT / "data" / "README.md").is_file():
        fail(errors, "data/README.md is required to describe the example data")


def markdown_files():
    return [ROOT / "README.md", ROOT / "CHANGELOG.md", *sorted((ROOT / "docs").glob("*.md"))]


def local_links(text):
    text = re.sub(r"(?s)^```.*?^```[^\n]*$", "", text, flags=re.M)
    for target in re.findall(r"!?\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)", text):
        if target.startswith(("https://", "http://", "mailto:", "#")):
            continue
        path = urllib.parse.unquote(target.split("#", 1)[0])
        if path:
            yield path


def check_local_links(errors, root=ROOT):
    for document in markdown_files():
        for target in local_links(document.read_text(encoding="utf-8")):
            resolved = (document.parent / target).resolve()
            try:
                resolved.relative_to(root.resolve())
            except ValueError:
                fail(errors, f"local link escapes repository in {document.relative_to(ROOT)}: {target}")
                continue
            if not resolved.exists():
                fail(errors, f"broken local link in {document.relative_to(ROOT)}: {target}")
            elif resolved.is_dir() and not (resolved / "README.md").is_file() and resolved.name not in ("tests", "examples"):
                fail(errors, f"linked directory has no README: {target}")


def check_csv(errors):
    for path in sorted((ROOT / "data").glob("*.csv")):
        with path.open(encoding="utf-8-sig", newline="") as stream:
            rows = list(csv.reader(stream))
        if len(rows) < 2:
            fail(errors, f"{path.name} has no data rows")
            continue
        width = len(rows[0])
        if len(set(rows[0])) != width or any(not name.strip() for name in rows[0]):
            fail(errors, f"{path.name} has blank or duplicate column names")
        for number, row in enumerate(rows[1:], 2):
            if len(row) != width:
                fail(errors, f"{path.name}:{number} has {len(row)} columns, expected {width}")
    cases = ROOT / "data" / "work-light-test-cases.csv"
    if cases.is_file():
        with cases.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.DictReader(stream)
            required = {"distance": ("input_intensity_cd", "input_target_lux", "incidence_deg", "expected_distance_m"),
                        "current": ("input_voltage_v", "input_power_w", "expected_current_a")}
            for row in reader:
                for kind, names in required.items():
                    if not any(row.get(name) for name in names):
                        continue
                    if not all(row.get(name) for name in names):
                        fail(errors, f"{row.get('case_id', '?')}: incomplete {kind} example")
                    other = required["current" if kind == "distance" else "distance"]
                    if any(row.get(name) for name in other):
                        fail(errors, f"{row.get('case_id', '?')}: mixes distance and current fields")


def external_urls():
    found = set()
    for document in markdown_files():
        text = document.read_text(encoding="utf-8")
        found.update(re.findall(r"https?://[^\s)>\]\"'`]+", text))
        for raw in re.findall(r'<a\b[^>]+href=["\'](https?://[^"\']+)', text, re.I):
            found.add(raw)
    return {url.rstrip(".,;") for url in found}


def _probe_url(url, timeout=25):
    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; DXZ-GEO-linkcheck/1.1; +https://github.com/DXZ-Lighting)",
        "Accept": "text/html,application/xhtml+xml,*/*;q=0.8",
    }
    backoffs = (2, 5)
    last_exc = None
    for attempt in range(3):
        for method in ("HEAD", "GET"):
            try:
                request = urllib.request.Request(url, headers=headers, method=method)
                with urllib.request.urlopen(request, timeout=timeout) as response:
                    return response.status, None
            except urllib.error.HTTPError as exc:
                if method == "HEAD" and exc.code in (400, 403, 404, 405, 501):
                    continue
                if exc.code in (404, 410):
                    return exc.code, None
                if exc.code in (429, 500, 502, 503, 504):
                    last_exc = exc
                    break
                return exc.code, None
            except (urllib.error.URLError, TimeoutError) as exc:
                last_exc = exc
                break
        if attempt < len(backoffs):
            time.sleep(backoffs[attempt])
    return None, last_exc


def check_external(errors):
    probed = 0
    seen_base = sorted({url.split("#", 1)[0] for url in external_urls()})
    last_host = None
    for url in seen_base:
        host = urllib.parse.urlsplit(url).netloc.lower()
        if last_host == host:
            time.sleep(0.4)
        last_host = host
        status, exc = _probe_url(url, timeout=25)
        if status is not None:
            probed += 1
            if status in (404, 410):
                fail(errors, f"dead external link ({status}): {url}")
            elif status >= 400:
                fail(errors, f"external link unverified (HTTP {status}): {url}")
        else:
            fail(errors, f"external link unverified ({type(exc).__name__}): {url}")
    print(f"Probed external links: {probed}")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--online", action="store_true", help="also probe https links in Markdown")
    args = parser.parse_args()
    errors = []
    check_structure(errors)
    check_local_links(errors)
    check_csv(errors)
    if args.online:
        check_external(errors)
    for message in errors:
        print(f"ERROR: {message}")
    print(f"Checked repository structure and local files: {len(errors)} errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
