"""Exercise launch routing without installing packages or opening a user profile."""
import unittest
from unittest.mock import patch

from tools.dev import dev


class DesktopLaunchTests(unittest.TestCase):
    def test_default_and_explicit_launches(self):
        main = dev.REPO_ROOT / "apps" / "desktop"
        cases = (
            ([], main, ["npm", "start"]),
            (["--target", "desktop"], main, ["npm", "start"]),
            (["--target", "v1"], main, ["npm", "start"]),
        )
        for args, directory, command in cases:
            with self.subTest(args=args), patch.object(dev, "resolve_executable", return_value="npm"), \
                    patch.object(dev, "run_step", return_value=0) as run:
                self.assertEqual(dev.main(["run", "--skip-install", *args]), 0)
                run.assert_called_once()
                self.assertEqual(run.call_args.args[0], command)
                self.assertEqual(run.call_args.kwargs["cwd"], directory)

    def test_install_all_installs_only_the_desktop_app(self):
        with patch.object(dev, "ensure_npm_installed", return_value=0) as install, \
                patch.object(dev, "ensure_host_bridge_built", return_value=0):
            self.assertEqual(dev.main(["install", "--target", "all"]), 0)
            self.assertCountEqual([call.args[0] for call in install.call_args_list],
                                  [dev.REPO_ROOT / "apps/desktop"])

    def test_retired_stacks_are_unavailable(self):
        with patch("sys.stderr"):
            for args in (["android", "--stack", "v1"], ["run", "--target", "v2"], ["install", "--target", "v2"],
                         ["screenshots", "--stack", "v2"], ["test", "--scope", "desktop2"]):
                with self.subTest(args=args), self.assertRaises(SystemExit) as error:
                    dev.build_parser().parse_args(args)
                self.assertEqual(error.exception.code, 2)
        for version in ("v2",):
            self.assertEqual(dev.build_parser().parse_args(["android", "--stack", version]).stack, version)

    def test_windows_menu_has_one_desktop_and_one_android(self):
        launcher = (dev.REPO_ROOT / "install-and-run.ps1").read_text(encoding="utf-8")
        self.assertEqual(launcher.count("Start-DesktopApp -AppDir"), 1)
        self.assertIn("Join-Path $RepoRoot 'apps/desktop'", launcher)
        self.assertNotIn("'v2'", launcher)
        self.assertIn("$SelectedMode -eq 'android-v2'", launcher)
        for mode in ("desktop", "android"):
            self.assertIn(f"Invoke-GhostMode -SelectedMode '{mode}'", launcher)
        self.assertFalse((dev.REPO_ROOT / "v2" / "Launch-GhostNShell-2.0.bat").exists())

    def test_setup_and_default_launch_use_the_same_dependency_lock(self):
        with patch.object(dev, "ensure_npm_installed", return_value=0) as install, \
                patch.object(dev, "resolve_executable", return_value="npm"), \
                patch.object(dev, "run_step", return_value=0):
            self.assertEqual(dev.main(["install", "--target", "desktop"]), 0)
            self.assertEqual(dev.main(["run"]), 0)
            self.assertEqual([call.args[0] for call in install.call_args_list],
                             [dev.REPO_ROOT / "apps/desktop"] * 2)
