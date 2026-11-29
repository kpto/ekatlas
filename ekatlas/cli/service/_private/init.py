"""``ekatlas init``: copy the packaged project template into a new workspace."""
from __future__ import annotations

import argparse
import shutil
from importlib import resources
from importlib.metadata import PackageNotFoundError, distribution
import json
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
from urllib.request import url2pathname

from ekatlas.iteration import ledger_directory


def _source_template(name: str) -> Path | None:
    """The named template in a source checkout, if the CLI runs from one."""
    repository = Path(__file__).resolve().parents[4]
    candidate = repository / "templates" / name
    return candidate if candidate.is_dir() else None


def _template_root(name: str) -> Path:
    """The named template, from the checkout first, then the package."""
    source = _source_template(name)
    if source is not None:
        return source
    resource = resources.files("ekatlas").joinpath("templates", name)
    with resources.as_file(resource) as path:
        if not path.is_dir():
            raise ValueError(
                "the installed package has no project template; reinstall "
                f"ekatlas or copy templates/{name} from a checkout"
            )
        return Path(path)


def _rewrite_pyproject(target: Path) -> None:
    """Point the copied project at the framework that initialised it."""
    path = target / "pyproject.toml"
    text = path.read_text(encoding="utf-8")
    source = _source_template("project")
    if source is not None:
        repository = source.parent.parent
        text = text.replace(
            "# The template lives inside the framework checkout. `ekatlas init` rewrites this to\n"
            "# the framework location used by the project; if you copy the template by hand,\n"
            "# point this at your ekatlas checkout or remove it after installing the\n"
            "# package.",
            "# Written by ekatlas init: this project reads the framework from this checkout.",
        )
        text = text.replace(
            'ekatlas = { path = "../..", editable = true }',
            f'ekatlas = {{ path = {str(repository)!r}, editable = true }}',
        )
    else:
        # A wheel installation does not carry the repository layout. The
        # project depends on the installed distribution instead.
        lines: list[str] = []
        skipping = False
        for line in text.splitlines():
            if line.strip() == "[tool.uv.sources]":
                skipping = True
                continue
            if skipping:
                if line.startswith("[") and line.strip() != "[tool.uv.sources]":
                    skipping = False
                else:
                    continue
            lines.append(line)
        text = "\n".join(lines).rstrip() + "\n"
        try:
            metadata = distribution("ekatlas")
            direct = metadata.read_text("direct_url.json")
        except (PackageNotFoundError, FileNotFoundError):
            direct = None
        if direct:
            info = json.loads(direct)
            if isinstance(info, dict):
                url = info.get("url", "")
                vcs_info = info.get("vcs_info")
                if (
                    isinstance(vcs_info, dict)
                    and vcs_info.get("vcs") == "git"
                    and isinstance(url, str)
                    and url
                ):
                    requested = vcs_info.get("requested_revision")
                    commit_id = vcs_info.get("commit_id")
                    rev = (
                        requested
                        if isinstance(requested, str) and requested
                        else (
                            commit_id
                            if isinstance(commit_id, str) and commit_id
                            else ""
                        )
                    )
                    source_entry = (
                        f"ekatlas = {{ git = {url!r}, rev = {rev!r} }}"
                        if rev
                        else f"ekatlas = {{ git = {url!r} }}"
                    )
                    text = text.rstrip() + f"\n\n[tool.uv.sources]\n{source_entry}\n"
                elif isinstance(url, str) and url.startswith("file://"):
                    parsed = urlparse(url)
                    raw_path = (
                        f"//{parsed.netloc}{parsed.path}"
                        if parsed.netloc and parsed.netloc.lower() != "localhost"
                        else parsed.path
                    )
                    resolved = Path(url2pathname(raw_path))
                    if resolved.is_file() or resolved.is_dir():
                        text = text.rstrip() + (
                            "\n\n[tool.uv.sources]\n"
                            f"ekatlas = {{ path = {str(resolved)!r} }}\n"
                        )
    path.write_text(text, encoding="utf-8")


def run_init(arguments: argparse.Namespace) -> int:
    """Implement ``ekatlas init``."""
    target = arguments.path.resolve()
    if target.exists() and any(target.iterdir()) and not arguments.force:
        raise ValueError(
            f"{target} is not empty; choose an empty directory or pass --force"
        )
    template = _template_root("fixture" if arguments.fixture else "project")
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(
        template, target, dirs_exist_ok=True,
        ignore=shutil.ignore_patterns(
            ".venv", "build", "__pycache__", ".pytest_cache", "uv.lock",
        ),
    )
    _rewrite_pyproject(target)
    records = ledger_directory(target)
    records.mkdir(parents=True, exist_ok=True)
    print(f"Initialised an Easpel Knowledge Atlas project in {target}")
    print(f"Records: {records}")
    print(
        "Template: "
        + ("conformance example" if arguments.fixture else "empty project")
    )
    print("Next:")
    print(f"  cd {target}")
    print("  uv sync")
    print("  uv run pytest")
    print("  uv run ekatlas check --project project")
    return 0


def add_init_command(commands: Any) -> None:
    """Register ``init`` on the CLI registry."""
    parser = commands.add_parser(
        "init", help="copy the project template and create its records",
    )
    parser.add_argument(
        "path", nargs="?", type=Path, default=Path.cwd(),
        help="empty directory to initialise; defaults to the current directory",
    )
    parser.add_argument(
        "--fixture", action="store_true",
        help="copy the conformance example instead of the empty project",
    )
    parser.add_argument(
        "--force", action="store_true",
        help="copy into a non-empty directory, overwriting template files",
    )
    parser.set_defaults(command_handler=run_init)


__all__ = ["add_init_command", "run_init"]
