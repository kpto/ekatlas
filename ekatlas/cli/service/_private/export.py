"""Write the design viewer and iteration console as a hostable static site.

Both frontends are Next static exports; this module stamps a project's snapshot
and, with ``--console``, the console's derived ledger responses beside them. It
then rewrites the site's root-absolute URLs for the path it is served under, so
the same bundle works at ``/`` (a local server) or at ``/repo/`` (a GitHub Pages
project site).

Example:
    ```console
    ekatlas export --project demo --console --base-path /repo --output dist
    ```
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Any
from urllib.parse import quote

from .console import _assets as _console_assets
from .console import config_payload, relations_payload, revision_payload
from .view import SNAPSHOT_CANDIDATES, _assets as _viewer_assets
from .view import _snapshot as _read_snapshot

_EMPTY_SNAPSHOT = b'{"format":"kg-viewer-snapshot","version":1}'
#: Files the site's URL rewrite reads. Data files (`.json`) are skipped.
_TEXT_SUFFIXES = {".html", ".js", ".css", ".txt", ".svg", ".map"}


def _resolve_snapshot(root: Path, selected: Path | None) -> bytes:
    """The project's snapshot, normalised as the viewer serves it."""
    path = selected
    if path is None:
        path = next(
            (
                root / candidate
                for candidate in SNAPSHOT_CANDIDATES
                if (root / candidate).is_file()
            ),
            None,
        )
    if path is None:
        return _EMPTY_SNAPSHOT
    data, _kind = _read_snapshot(path, root.name)
    return data


def _write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, sort_keys=True, indent=2, default=str) + "\n",
        encoding="utf-8",
    )


def _write_console_api(output: Path, root: Path) -> int:
    """Write the console's derived responses, including one view per object."""
    api = output / "console" / "api"
    _write_json(api / "relations.json", relations_payload(root))
    config = config_payload(root)
    # A published site must not expose the checkout's absolute ledger path.
    data_dir = config.get("dataDir")
    if isinstance(data_dir, str):
        try:
            config["dataDir"] = str(Path(data_dir).relative_to(root))
        except ValueError:
            config.pop("dataDir", None)
    _write_json(api / "config.json", config)
    lineage = revision_payload(root)
    _write_json(api / "revisions.json", lineage)

    identifiers: set[str] = set()
    for node in lineage.get("nodes", []):
        if isinstance(node, dict) and node.get("id") is not None:
            identifiers.add(str(node["id"]))
    details = lineage.get("details") or {}
    for detail in details.values() if isinstance(details, dict) else ():
        if isinstance(detail, dict) and detail.get("id") is not None:
            identifiers.add(str(detail["id"]))

    for identifier in sorted(identifiers):
        filename = quote(identifier, safe="!'()*")
        _write_json(
            api / "revisions" / f"{filename}.json",
            revision_payload(root, identifier),
        )
    return len(identifiers)


def _normalize_base(value: str) -> str:
    """The site's URL prefix: ``""`` for the root, else ``/path`` without a slash."""
    if value.strip().lower() == "auto":
        repository = os.environ.get("GITHUB_REPOSITORY", "")
        repo = repository.rsplit("/", 1)[-1]
        return f"/{repo}" if repo else ""
    base = value.strip()
    if base in {"", "/"}:
        return ""
    return (base if base.startswith("/") else f"/{base}").rstrip("/")


def _prefix_tree(tree: Path, base: str, prefixes: tuple[str, ...]) -> None:
    """Prepend ``base`` to each root-absolute prefix in the tree's text files."""
    if not base:
        return
    for path in tree.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in _TEXT_SUFFIXES:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        updated = text
        for prefix in prefixes:
            updated = updated.replace(prefix, f"{base}{prefix}")
        if updated != text:
            path.write_text(updated, encoding="utf-8")


def _prepare_output(output: Path, force: bool) -> bool:
    """Create an empty output directory, replacing one only when forced."""
    if output.exists() and any(output.iterdir()):
        if not force:
            print(
                f"error: {output} is not empty; pass --force to replace it",
                file=sys.stderr,
            )
            return False
        shutil.rmtree(output)
    output.mkdir(parents=True, exist_ok=True)
    return True


def run_export(arguments: argparse.Namespace) -> int:
    root = Path(arguments.project).resolve()
    if not root.is_dir():
        print(f"error: project directory does not exist: {root}", file=sys.stderr)
        return 1

    output = (
        Path(arguments.output) if arguments.output else root / "exports" / "site"
    ).resolve()
    if not _prepare_output(output, arguments.force):
        return 1

    try:
        snapshot = _resolve_snapshot(root, arguments.snapshot)
    except ValueError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1

    console_assets: Path | None = None
    if arguments.console:
        console_assets, viewer_assets = _console_assets()
    else:
        viewer_assets = _viewer_assets()

    base = _normalize_base(arguments.base_path)

    shutil.copytree(viewer_assets, output, dirs_exist_ok=True)
    (output / "snapshot.json").write_bytes(snapshot)
    _prefix_tree(output, base, ("/_next/", "/tutorial/"))

    focus_views = 0
    if console_assets is not None:
        shutil.copytree(console_assets, output / "console", dirs_exist_ok=True)
        _prefix_tree(output / "console", base, ("/console/_next/",))
        focus_views = _write_console_api(output, root)

    (output / ".nojekyll").touch()

    result = {
        "output": str(output),
        "viewer": str(viewer_assets),
        "console": console_assets is not None,
        "snapshotBytes": len(snapshot),
        "focusViews": focus_views,
        "basePath": base,
    }
    if arguments.json:
        print(json.dumps(result, sort_keys=True))
    else:
        print(f"Wrote {output}")
        print(f"  snapshot: {len(snapshot)} bytes")
        if console_assets is not None:
            print(f"  console: {focus_views} revision views")
        if base:
            print(f"  serve under: {base}/")
        print(
            "Serve it over HTTP — GitHub Pages, or "
            "`python -m http.server --directory <output>`."
        )
    return 0


def add_export_command(commands: argparse._SubParsersAction[Any]) -> None:
    parser = commands.add_parser(
        "export",
        help="write the design viewer and console as a static site",
    )
    parser.add_argument("--project", default=".", help="project directory")
    parser.add_argument(
        "--snapshot",
        type=Path,
        default=None,
        help="workflow plan, blueprint or viewer snapshot; defaults to the "
        "project's build/workflow_plan.json",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=None,
        help="output directory; defaults to <project>/exports/site",
    )
    parser.add_argument(
        "--console",
        action="store_true",
        help="also write the iteration console and its ledger data",
    )
    parser.add_argument(
        "--base-path",
        default="",
        help="URL path prefix the site is served under, for example /my-repo; "
        "'auto' reads GITHUB_REPOSITORY",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="replace a non-empty output directory",
    )
    parser.add_argument(
        "--json", action="store_true", help="print a JSON result",
    )
    parser.set_defaults(command_handler=run_export)


__all__ = ["add_export_command"]
