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
