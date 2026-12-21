"""Contract tests for the self-contained embeddable single-tool calculator page."""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EMBED_HTML = ROOT / "examples" / "embed.html"
EMBED_JS = ROOT / "src" / "embed.js"
EMBED_CSS = ROOT / "src" / "embed.css"
ENGINE_JS = ROOT / "src" / "engine.js"
OFFICIAL = "https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/"

SIX_TOOLS = {
    "voltage-drop": "LED Voltage Drop",
    "amp-draw": "LED Amp Draw",
    "candela-lux": "Candela to Lux",
    "beam-spread": "LED Beam Spread",
    "light-bar-power": "LED Light Bar Power",
    "excavator": "Excavator Lighting",
}


def unescape_script(text):
    return text.replace("<\\/script", "</script")


class EmbedPageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = EMBED_HTML.read_text(encoding="utf-8")
        cls.js = EMBED_JS.read_text(encoding="utf-8")

    def test_is_a_complete_utf8_document(self):
        self.assertTrue(self.html.startswith("<!doctype html>\n<html lang=\"en\">"))
        self.assertIn('<meta charset="utf-8">', self.html.lower())
        self.assertIn('name="viewport"', self.html)
        self.assertLess(self.html.index('charset="utf-8"'), 1024, "charset must be declared in the first 1024 bytes")
        self.assertEqual(self.html.count("<h1"), 0)
        self.assertEqual(self.html.count("<script"), 3)  # two inline blocks + one ld+json
        self.assertEqual(self.html.count("<script"), len(re.findall(r"<script", self.html)))
        self.assertIn("</html>", self.html.rstrip())

    def test_engine_and_ui_are_inlined_from_src(self):
        scripts = re.findall(r"<script>\n(.*?)\n</script>", self.html, re.S)
        self.assertEqual(len(scripts), 2)
        engine = ENGINE_JS.read_text(encoding="utf-8").replace("\r\n", "\n")
        js = self.js.replace("\r\n", "\n")
        self.assertEqual(unescape_script(scripts[0]).strip(), engine.strip())
        self.assertEqual(unescape_script(scripts[1]).strip(), js.strip())
        self.assertIn("window.DXZCalc", self.html)
        for name in ("voltageDrop", "ampDraw", "distanceForLux", "luxAtDistance", "beamSpread", "beamAngleFromWidth", "lightBarPower", "excavatorLighting"):
            self.assertIn(name, self.js, name)

    def test_css_is_inlined_and_scoped(self):
        css = EMBED_CSS.read_text(encoding="utf-8")
        self.assertIn(css.strip("\n"), self.html)
        for selector in (".dxze", ".dxze-switch", ".dxze-card", ".dxze-grid", ".dxze-result", ".dxze-foot"):
            self.assertIn(selector, css)
        self.assertIn("@media", css)
        self.assertIn("[hidden]", css)

    def test_no_external_assets_or_network_calls(self):
        # Only links to the official page are allowed; nothing is loaded from another origin.
        markup = re.sub(r"(?s)<script[^>]*>.*?</script>", "", self.html)
        self.assertNotIn("<link", markup.lower())
        self.assertNotIn("src=", markup)
        self.assertNotIn("<img", markup.lower())
        self.assertNotIn("@import", self.html)
        self.assertNotIn("url(", self.html.split("<script>")[0])
        # The only src= left anywhere is inside a JSDoc comment in the inlined engine.
        for line in self.html.splitlines():
            if "src=" in line:
                self.assertIn("<\/script>", line)
        for token in ("fetch(", "XMLHttpRequest", "sendBeacon", "WebSocket", "importScripts", "eval("):
            self.assertNotIn(token, self.js, token)
        urls = set(re.findall(r"https?://[^\s\"'<>]+", self.html))
        self.assertEqual(urls, {OFFICIAL})

    def test_all_six_tool_keys_and_labels_are_present(self):
        for key, label in SIX_TOOLS.items():
            self.assertIn(f"'{key}': {{", self.js, key)
            self.assertIn(f"'{label}'", self.js, label)
        # every tool defines a compute function and calls the shared engine
        self.assertEqual(self.js.count("compute: function (v)"), 6)
        self.assertIn("window.DXZCalc", self.js)
        self.assertIn("Object.keys(TOOLS).forEach", self.js)

    def test_tool_parameter_and_fallback(self):
        self.assertIn("params.get('tool')", self.js)
        self.assertIn("ALIASES[requested] || 'voltage-drop'", self.js)
        self.assertIn("document.title = tool.name + ' calculator (embed) | DXZ Lighting'", self.js)
        self.assertIn("aria-current", self.js)
        self.assertIn("href: href,", self.js)
        self.assertIn("params.get('theme')", self.js)

    def test_attribution_is_voluntary_and_links_to_official_page(self):
        self.assertIn(OFFICIAL, self.js)
        self.assertIn("DXZ Lighting — free lighting & DC power calculators", self.js)
        self.assertIn("utm_source=embed", self.js)
        self.assertIn("target: '_top'", self.js)
        self.assertIn("not sent or stored", self.js)
        # Attribution text must not be phrased as a licence condition.
        self.assertNotIn("Powered by DXZ Lighting", self.js)

    def test_host_resize_message_and_noscript(self):
        self.assertIn("type: 'dxz-embed-height'", self.js)
        self.assertIn("window.parent.postMessage", self.js)
        self.assertIn("el('noscript')", self.js)
        self.assertIn("needs JavaScript", self.js)

    def test_readme_and_docs_reference_the_embed(self):
        readme = (ROOT / "README.md").read_text(encoding="utf-8")
        docs = (ROOT / "docs" / "04-embedding-and-wordpress-plugin.md").read_text(encoding="utf-8")
        self.assertIn("examples/embed.html", readme)
        self.assertIn("examples/embed.html", docs)
        self.assertIn("?tool=voltage-drop", docs)
        self.assertIn("theme=light", docs)
        for key in SIX_TOOLS:
            self.assertIn(f"`{key}`", docs, key)
        self.assertIn("iframe", docs.lower())


if __name__ == "__main__":
    unittest.main()
