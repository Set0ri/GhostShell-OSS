"""Both release commands must reject the first byte over either limit."""
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from tools.release import test_oss_release as release
from tools.release import verify_hygiene as hygiene


class ReleaseSizeTests(unittest.TestCase):
    def test_file_and_repository_boundaries(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for extra in (0, 1):
                with self.subTest(extra_bytes=extra):
                    with (root / "fixture.bin").open("wb") as fixture:
                        fixture.truncate(10 * 1024**2 + extra)
                    store = 2500 * 1024**2 + extra
                    with patch.object(hygiene, "compute_git_object_store_bytes", return_value=store):
                        scanner = hygiene.HygieneScanner(root, strict=True)
                        scanner.scan()
                    self.assertEqual({v.rule_id for v in scanner.violations},
                                     {"SIZE-SINGLE", "SIZE-REPO"} if extra else set())
                    runner = release.ReleaseTestRunner(root, strict=True, json_output=True)
                    runner._ensure_scanned()
                    runner.git_pack_bytes = 105 * 1024**2 + extra
                    runner.run_tier_2()
                    checks = {r.test_id: r.passed for r in runner.results}
                    self.assertEqual(checks["T2-HYG-09"], extra == 0)
                    self.assertEqual(checks["T2-HYG-10"], extra == 0)
