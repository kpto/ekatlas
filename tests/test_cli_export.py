from __future__ import annotations

import argparse
import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

from ekatlas.cli.service._private import export


def _arguments(**overrides: object) -> argparse.Namespace:
    values: dict[str, object] = {
        "project": ".",
        "snapshot": None,
        "output": None,
        "console": False,
        "base_path": "",
        "force": False,
        "json": False,
    }
    values.update(overrides)
    return argparse.Namespace(**values)


class ExportTests(unittest.TestCase):
    def setUp(self) -> None:
        self._temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self._temporary.cleanup)
        root = Path(self._temporary.name)
        self.project = root / "project"
        self.project.mkdir()
        (self.project / "build").mkdir()
        (self.project / "build" / "workflow_plan.json").write_text(
            json.dumps(
                {"components": [], "steps": [], "connections": [], "provenance": {}}
            ),
            encoding="utf-8",
        )

        self.viewer = root / "viewer"
        (self.viewer / "_next").mkdir(parents=True)
        (self.viewer / "tutorial").mkdir()
        (self.viewer / "index.html").write_text(
            '<script src="/_next/app.js"></script>'
            '<img src="/tutorial/shot.png" />',
            encoding="utf-8",
        )
        (self.viewer / "_next" / "app.js").write_text(
            'const base = "/_next/";', encoding="utf-8"
        )
        (self.viewer / "tutorial" / "shot.png").write_bytes(b"png")

        self.console = root / "console"
        (self.console / "_next").mkdir(parents=True)
        (self.console / "index.html").write_text(
            '<script src="/console/_next/app.js"></script>', encoding="utf-8"
        )
        (self.console / "_next" / "app.js").write_text(
            'const base = "/console/_next/";', encoding="utf-8"
        )

        self.output = root / "site"

    def _patch_assets(self) -> None:
        for name, value in (
            ("_viewer_assets", lambda: self.viewer),
            ("_console_assets", lambda: (self.console, self.viewer)),
        ):
            patcher = mock.patch.object(export, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)

    def test_a_viewer_bundle_carries_the_snapshot_and_a_nojekyll_marker(self) -> None:
        self._patch_assets()
        code = export.run_export(
            _arguments(project=str(self.project), output=str(self.output))
        )
        self.assertEqual(code, 0)
        self.assertTrue((self.output / "index.html").is_file())
        self.assertTrue((self.output / "_next" / "app.js").is_file())
        self.assertTrue((self.output / ".nojekyll").is_file())
        snapshot = json.loads((self.output / "snapshot.json").read_text())
        self.assertEqual(snapshot["format"], "kg-viewer-snapshot")

    def test_a_base_path_prefixes_every_site_url(self) -> None:
        self._patch_assets()
        code = export.run_export(
            _arguments(
                project=str(self.project),
                output=str(self.output),
                base_path="/repo",
            )
        )
        self.assertEqual(code, 0)
        index = (self.output / "index.html").read_text()
        self.assertIn('"/repo/_next/app.js"', index)
        self.assertIn('"/repo/tutorial/shot.png"', index)
        self.assertIn('/repo/_next/', (self.output / "_next" / "app.js").read_text())

    def test_the_console_bundle_writes_its_derived_responses(self) -> None:
        self._patch_assets()
        with mock.patch.multiple(
            export,
            relations_payload=lambda root: {"project": "p", "objects": []},
            config_payload=lambda root: {"project": "p"},
            revision_payload=lambda root, focus=None: {
                "project": "p",
                "nodes": [{"id": "B-1"}],
                "edges": [],
                "details": {"R-1": {"id": "R-1"}},
            },
        ):
            code = export.run_export(
                _arguments(
                    project=str(self.project),
                    output=str(self.output),
                    console=True,
                    base_path="/repo",
                )
            )
        self.assertEqual(code, 0)
        api = self.output / "console" / "api"
        self.assertTrue((api / "relations.json").is_file())
        self.assertTrue((api / "config.json").is_file())
        self.assertTrue((api / "revisions.json").is_file())
        self.assertTrue((api / "revisions" / "B-1.json").is_file())
        self.assertTrue((api / "revisions" / "R-1.json").is_file())
        console_index = (self.output / "console" / "index.html").read_text()
        self.assertIn('"/repo/console/_next/app.js"', console_index)

    def test_a_non_empty_output_needs_force(self) -> None:
        self._patch_assets()
        self.output.mkdir()
        (self.output / "keep.txt").write_text("x", encoding="utf-8")
        with redirect_stdout(io.StringIO()):
            code = export.run_export(
                _arguments(project=str(self.project), output=str(self.output))
            )
        self.assertEqual(code, 1)
        self.assertTrue((self.output / "keep.txt").is_file())

    def test_json_reports_the_bundle(self) -> None:
        self._patch_assets()
        buffer = io.StringIO()
        with redirect_stdout(buffer):
            code = export.run_export(
                _arguments(
                    project=str(self.project),
                    output=str(self.output),
                    base_path="/repo",
                    json=True,
                )
            )
        self.assertEqual(code, 0)
        result = json.loads(buffer.getvalue())
        self.assertEqual(result["output"], str(self.output.resolve()))
        self.assertEqual(result["basePath"], "/repo")
        self.assertFalse(result["console"])


if __name__ == "__main__":
    unittest.main()
