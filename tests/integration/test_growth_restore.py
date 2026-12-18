"""The Android and iOS build steps may hydrate the same checkout in parallel."""
import hashlib
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Barrier

from tools.catalog.restore_growth import install_clip


class GrowthRestoreTests(unittest.TestCase):
    def test_parallel_growth_restore(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        tmp_path = Path(folder.name)
        data = b"verified drawing" * 65536
        expected = hashlib.sha256(data).hexdigest()
        target = tmp_path / "adolescent" / "cheer.webp"
        ready = Barrier(4)

        def restore():
            ready.wait(timeout=10)
            install_clip(target, data, expected)
            assert target.read_bytes() == data

        with ThreadPoolExecutor(max_workers=4) as pool:
            jobs = [pool.submit(restore) for _ in range(4)]
            for job in jobs:
                job.result()
        assert list(target.parent.iterdir()) == [target]

    def test_growth_restore_preserves_unexpected_contents(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        tmp_path = Path(folder.name)
        target = tmp_path / "idle.gif"
        target.write_bytes(b"existing work")
        expected = hashlib.sha256(b"verified").hexdigest()
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            install_clip(target, b"verified", expected)
        with self.assertRaisesRegex(ValueError, "checksum"):
            install_clip(tmp_path / "walk.webp", b"incorrect", expected)
        assert target.read_bytes() == b"existing work"
        assert list(tmp_path.iterdir()) == [target]
