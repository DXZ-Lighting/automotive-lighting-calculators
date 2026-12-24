import json
import re
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "examples"
PLUGIN = EXAMPLES / "wordpress-engineering-calculators-plugin" / "dxz-engineering-calculators"
SOURCE = EXAMPLES / "wordpress-engineering-tools.html"
ARCHIVE = EXAMPLES / "wordpress-engineering-calculators-plugin" / "dxz-engineering-calculators-2.1.3.zip"
TOOL_FORMS = (
    "eng-photo-form",
    "eng-vd-form",
    "eng-amp-form",
    "eng-beam-form",
    "eng-bar-form",
    "eng-exc-form",
)


class PluginPackagingTests(unittest.TestCase):
    def test_standalone_assets_match_packaged_assets(self):
        source = SOURCE.read_text(encoding="utf-8")
        style = re.search(r"<style>\n(.*?)\n</style>", source, re.S)
        self.assertIsNotNone(style)
        self.assertEqual(style.group(1).strip(), (PLUGIN / "assets/engineering-tools.css").read_text(encoding="utf-8").strip())
        scripts = re.findall(r"<script>\n(.*?)\n</script>", source, re.S)
        self.assertEqual(len(scripts), 2, "engine + UI script blocks")
        # A literal closing script tag in a comment is escaped as <\/script> in the inline copy.
        inline_engine = scripts[0].strip().replace("<\\/script", "</script")
        self.assertEqual(inline_engine, (PLUGIN / "assets/engine.js").read_text(encoding="utf-8").strip())
        self.assertIn("window.DXZCalc", scripts[0])
        self.assertEqual(scripts[1].strip(), (PLUGIN / "assets/engineering-tools.js").read_text(encoding="utf-8").strip())
        ld = re.search(r'<script type="application/ld\+json">\n(.*?)\n</script>', source, re.S)
        self.assertIsNotNone(ld)
        self.assertEqual(ld.group(1).strip(), (PLUGIN / "data/schema.json").read_text(encoding="utf-8").strip())

    def test_standalone_has_all_six_tools_once(self):
        source = SOURCE.read_text(encoding="utf-8")
        for form in TOOL_FORMS:
            self.assertEqual(source.count(f'id="{form}"'), 1, form)
        for section in ("eng-photo", "eng-vd", "eng-amp", "eng-beam", "eng-bar", "eng-exc"):
            self.assertEqual(source.count(f'id="{section}"'), 1, section)
        self.assertEqual(source.count("<h1"), 1)  # the standalone preview's own title only
        self.assertIn('<meta charset="utf-8">', source.lower())

    def test_page_content_matches_packaged_reference(self):
        raw = (PLUGIN / "data/dxz-engineering-tools.raw.html").read_text(encoding="utf-8")
        source = SOURCE.read_text(encoding="utf-8")
        self.assertTrue(raw.startswith("<!-- wp:html -->"))
        self.assertTrue(raw.rstrip().endswith("<!-- /wp:html -->"))
        self.assertIn('<div class="dxz-eng" id="eng-tools">', raw)
        for form in TOOL_FORMS:
            self.assertEqual(raw.count(f'id="{form}"'), 1, form)
        # The page body is the same markup as the standalone preview, minus styles and scripts.
        self.assertNotIn("<style", raw)
        self.assertNotIn("<script", raw)
        self.assertNotIn("<h1", raw.lower())
        body = source.split("</h1>\n", 1)[1].split("<script>", 1)[0].strip()
        # Both carry the same #eng-tools container; the preview adds one visible H1 before the
        # markup and closes the container after the scripts, while the WordPress content has
        # no H1 (the theme prints the page title) and no scripts or styles.
        self.assertTrue(body.startswith('<nav class="eng-crumb"'))
        self.assertEqual(
            raw.replace("<!-- wp:html -->", "").replace("<!-- /wp:html -->", "").strip(),
            '<div class="dxz-eng" id="eng-tools">\n' + body + "\n</div>",
        )

    def test_wordpress_integration_is_guarded_and_page_scoped(self):
        main = (PLUGIN / "dxz-engineering-calculators.php").read_text(encoding="utf-8")
        template = (PLUGIN / "templates/engineering-tools.php").read_text(encoding="utf-8")
        for php in (main, template):
            self.assertIn("if ( ! defined( 'ABSPATH' ) ) { exit; }", php)
        self.assertIn("return is_page( 6465 );", main)
        self.assertEqual(main.count("if ( ! dxz_eng_is_page() ) { return"), 2)
        self.assertEqual(main.count("dxz_eng_is_page()"), 3)  # definition plus two guards
        self.assertIn("templates/engineering-tools.php", main)
        self.assertIn("dxz-engineering-engine", main)
        self.assertIn("array( 'dxz-engineering-engine' )", main)
        self.assertIn("is_page( 'led-light-measurement-database' )", main)
        self.assertIn("data/dataset-schema.json", main)
        self.assertIn("add_shortcode( 'dxz_calculator'", main)
        self.assertIn("add_shortcode( 'dxz_lighting_calculator'", main)
        self.assertIn("assets/measurement-database.css", main)
        self.assertIn("assets/measurement-database.js", main)
        self.assertEqual(template.count("<h1"), 1)
        self.assertEqual(len(re.findall(r"the_title\s*\(", template)), 1)
        self.assertIn("do_blocks( get_the_content() )", template)
        for unsafe in ("eval(", "base64_decode(", "shell_exec(", "system("):
            self.assertNotIn(unsafe, template)

    def test_schema_uses_published_public_urls(self):
        schema = json.loads((PLUGIN / "data/schema.json").read_text(encoding="utf-8"))
        types = {item["@type"]: item for item in schema["@graph"]}
        self.assertEqual(set(types), {"WebApplication", "BreadcrumbList", "FAQPage"})
        tool_url = "https://dxzchina.com/resources/led-throw-distance-and-voltage-drop-calculator/"
        self.assertEqual(types["WebApplication"]["url"], tool_url)
        self.assertEqual(types["WebApplication"]["offers"]["price"], "0")
        features = " ".join(types["WebApplication"]["featureList"]).lower()
        for word in ("voltage drop", "amp draw", "candela", "beam spread", "light bar", "excavator"):
            self.assertIn(word, features, word)
        breadcrumb = types["BreadcrumbList"]["itemListElement"]
        self.assertEqual(breadcrumb[-1]["item"], tool_url)
        self.assertGreaterEqual(len(types["FAQPage"]["mainEntity"]), 5)
        for item in types["FAQPage"]["mainEntity"]:
            self.assertTrue(item["name"].strip())
            self.assertTrue(item["acceptedAnswer"]["text"].strip())

    def test_faq_markup_matches_schema(self):
        schema = json.loads((PLUGIN / "data/schema.json").read_text(encoding="utf-8"))
        faq = [n for n in schema["@graph"] if n["@type"] == "FAQPage"][0]["mainEntity"]
        source = SOURCE.read_text(encoding="utf-8")
        for item in faq:
            self.assertIn("<h3>" + item["name"] + "</h3>", source)
        self.assertEqual(source.count("<!--ENG-FAQ-->"), 0)

    def test_release_zip_matches_source_tree(self):
        with zipfile.ZipFile(ARCHIVE) as bundle:
            self.assertIsNone(bundle.testzip())
            names = sorted(n for n in bundle.namelist() if not n.endswith("/"))
            expected = sorted(
                f.relative_to(PLUGIN.parent).as_posix()
                for f in PLUGIN.rglob("*")
                if f.is_file() and "__pycache__" not in f.parts
            )
            self.assertEqual(names, expected)
            for relative in names:
                self.assertEqual(bundle.read(relative), (PLUGIN.parent / relative).read_bytes(), relative)
        self.assertIn("dxz-engineering-calculators/dxz-engineering-calculators.php", names)
        self.assertIn("dxz-engineering-calculators/templates/engineering-tools.php", names)
        self.assertIn("dxz-engineering-calculators/assets/engine.js", names)
        self.assertIn("dxz-engineering-calculators/assets/measurement-database.css", names)
        self.assertIn("dxz-engineering-calculators/assets/measurement-database.js", names)
        self.assertFalse(any("__pycache__" in n for n in names))
        for old_name in ("dxz-engineering-calculators-1.0.0.zip", "dxz-engineering-calculators-2.0.0.zip", "dxz-engineering-calculators-2.1.1.zip", "dxz-engineering-calculators-2.1.2.zip"):
            old = EXAMPLES / "wordpress-engineering-calculators-plugin" / old_name
            self.assertFalse(old.exists(), f"superseded {old_name} archive should be removed")


if __name__ == "__main__":
    unittest.main()
