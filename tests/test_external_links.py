import unittest
from unittest.mock import Mock, patch

from scripts import check_repository as checker


class ExternalLinksTest(unittest.TestCase):
    def test_markdown_code_and_link_syntax(self):
        document = Mock()
        document.read_text.return_value = (
            "`https://example.org/path/`, [source](https://example.org/a?x=1&y=2) "
            "and `https://example.org/path/`."
        )
        with patch.object(checker, "markdown_files", return_value=[document]):
            self.assertEqual(checker.external_urls(), {
                "https://example.org/path/", "https://example.org/a?x=1&y=2",
            })

    def test_unverified_is_reported_separately_from_dead(self):
        url = "https://example.org/"
        for error, label in (
            (TimeoutError(), "unverified"),
            (checker.urllib.error.HTTPError(url, 403, "blocked", {}, None), "unverified"),
            (checker.urllib.error.HTTPError(url, 404, "missing", {}, None), "dead"),
        ):
            errors = []
            with self.subTest(label=label), patch.object(checker, "external_urls", return_value={url}), patch.object(
                checker.urllib.request, "urlopen", side_effect=error
            ):
                checker.check_external(errors)
                self.assertEqual(len(errors), 1)
                self.assertIn(label, errors[0])
