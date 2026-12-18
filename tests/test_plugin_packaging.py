import json
import re
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "examples"
PLUGIN = EXAMPLES / "wordpress-engineering-calculators-plugin" / "dxz-engineering-calculators"
SOURCE = EXAMPLES / "wordpress-engineering-tools.html"


class PluginPackagingTests(unittest.TestCase):
    def test_standalone_assets_match_packaged_assets(self):
        source = SOURCE.read_text(encoding="utf-8")
        pairs = (
            (r"<style>\n(.*?)\n</style>", PLUGIN / "assets/engineering-tools.css"),
            (r"<script>\n(.*?)\n</script>", PLUGIN / "assets/engineering-tools.js"),
            (r'<script type="application/ld\+json">\n(.*?)\n</script>', PLUGIN / "data/schema.json"),
        )
        for pattern, packaged in pairs:
            match = re.search(pattern, source, re.S)
            self.assertIsNotNone(match, packaged.name)
            self.assertEqual(match.group(1).strip(), packaged.read_text(encoding="utf-8").strip(), packaged.name)
        self.assertEqual(source.count('id="eng-photo-form"'), 1)
        self.assertEqual(source.count('id="eng-vd-form"'), 1)
        self.assertNotIn("<h1>", source.lower())

    def test_wordpress_integration_is_guarded_and_page_scoped(self):
        main = (PLUGIN / "dxz-engineering-calculators.php").read_text(encoding="utf-8")
        template = (PLUGIN / "templates/engineering-tools.php").read_text(encoding="utf-8")
        for php in (main, template):
            self.assertIn("if ( ! defined( 'ABSPATH' ) ) { exit; }", php)
        self.assertIn("return is_page( 6465 );", main)
        self.assertEqual(main.count("if ( ! dxz_eng_is_page() ) { return"), 2)
        self.assertEqual(main.count("dxz_eng_is_page()"), 3)  # definition plus two guards
        self.assertIn("templates/engineering-tools.php", main)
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
        breadcrumb = types["BreadcrumbList"]["itemListElement"]
        self.assertEqual(breadcrumb[-1]["item"], tool_url)
        self.assertGreaterEqual(len(types["FAQPage"]["mainEntity"]), 1)

    def test_release_zip_matches_source_tree(self):
        archive = EXAMPLES / "wordpress-engineering-calculators-plugin" / "dxz-engineering-calculators-1.0.0.zip"
        with zipfile.ZipFile(archive) as bundle:
            self.assertIsNone(bundle.testzip())
            names = sorted(n for n in bundle.namelist() if not n.endswith("/"))
            expected = sorted(f.relative_to(PLUGIN.parent).as_posix() for f in PLUGIN.rglob("*") if f.is_file())
            self.assertEqual(names, expected)
            for relative in names:
                self.assertEqual(bundle.read(relative), (PLUGIN.parent / relative).read_bytes(), relative)


if __name__ == "__main__":
    unittest.main()
