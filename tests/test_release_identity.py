"""Exercise the privacy boundary on real Git objects, including second parents."""
from contextlib import redirect_stdout
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from scripts.oss import test_oss_release as release
from scripts.oss import verify_hygiene as hygiene
from tools.release.git_identity import audit


class IdentityTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}
        self.env["GIT_CONFIG_GLOBAL"] = os.devnull
        for role in ("AUTHOR", "COMMITTER"):
            self.env[f"GIT_{role}_NAME"] = "Set0ri"
            self.env[f"GIT_{role}_EMAIL"] = "123+Example@users.noreply.github.com"
        self.git("init", "-q", "-b", "main")
        self.commit()
        self.private = "fixture" + "@" + "gmail.com"

    def git(self, *args, **env):
        return subprocess.run(["git", *args], cwd=self.root, env={**self.env, **env},
                              capture_output=True, check=True, text=True).stdout.strip()

    def commit(self, message="sample", **env):
        self.git("commit", "--allow-empty", "-qm", message, **env)

    def test_clean_and_unreadable(self):
        self.assertEqual(audit(self.root), ([], []))
        self.assertTrue(audit(self.root / "absent")[0])

    def test_raw_second_parent_despite_mailmap(self):
        self.git("switch", "-qc", "topic")
        self.commit(GIT_AUTHOR_EMAIL=self.private)
        self.git("switch", "-q", "main")
        self.git("merge", "--no-ff", "-qm", "merge", "topic")
        (self.root / ".mailmap").write_text(f"<{self.env['GIT_AUTHOR_EMAIL']}> <{self.private}>\n")
        issues, known = audit(self.root)
        self.assertEqual([code for code, _ in issues], ["PII-GIT-EMAIL"])
        self.assertEqual(known, [])
        self.assertNotIn(self.private, str(issues))

    def test_committer_and_message(self):
        self.commit(f"Change\n\nCo-authored-by: Example <{self.private}>",
                    GIT_COMMITTER_EMAIL="example@unlisted.invalid",
                    GIT_AUTHOR_NAME="Other|Set0ri")
        issues, _ = audit(self.root, {"Set0ri"})
        self.assertEqual({code for code, _ in issues},
                         {"PII-GIT-ACTOR", "PII-GIT-EMAIL", "PII-GIT-MESSAGE"})
        self.assertNotIn(self.private, str(issues))

    def test_text_and_json_withhold_the_address(self):
        self.commit(GIT_COMMITTER_EMAIL=self.private)
        (self.root / "example.txt").write_text(self.private)
        summary = hygiene.HygieneScanner(self.root, strict=True).scan()
        self.assertFalse(summary.is_clean)
        self.assertIn("PII-GIT-EMAIL", [v.rule_id for v in summary.violations])
        self.assertIn("PII-WEBMAIL", [v.rule_id for v in summary.violations])
        output = io.StringIO()
        with redirect_stdout(output):
            hygiene.print_text_report(summary, verbose=True)
        self.assertNotIn(self.private, output.getvalue())
        self.assertNotIn(self.private, json.dumps(summary.to_dict()))
        runner = release.ReleaseTestRunner(self.root, strict=True, json_output=True)
        runner.run_tier_1()
        runner.run_tier_2()
        self.assertFalse(runner.results[0].passed)
        self.assertNotIn(self.private, str([r.errors for r in runner.results]))

    def test_published_merge_is_still_reported(self):
        root = Path(__file__).resolve().parents[1]
        oid = "b28bb1ca701acd3c4de67cf019fdaa68fecfbee1"
        if subprocess.run(["git", "merge-base", "--is-ancestor", oid, "HEAD"],
                          cwd=root, capture_output=True).returncode != 0:
            self.skipTest("published merge unavailable in this checkout")
        self.assertIn(oid, audit(root)[1])
