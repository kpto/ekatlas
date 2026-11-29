"""``ekatlas onboard``: approval-gated workspace onboarding for Ekatlas."""
from __future__ import annotations

import argparse
from importlib import resources
import json
from pathlib import Path
import subprocess
from typing import Any

from .init import run_init


def _clean_project_dir(value: str) -> str:
    cleaned = value.strip().strip("/\\")
    if not cleaned or cleaned in {".", ".."} or "/" in cleaned or "\\" in cleaned:
        raise ValueError(
            f"--project-dir must be a single subdirectory name, got {value!r}"
        )
    return cleaned


def _existing_workspace_files(workspace_root: Path) -> list[str]:
    if not workspace_root.is_dir():
        return []
    return sorted(
        entry.name
        for entry in workspace_root.iterdir()
        if not entry.name.startswith(".") and entry.is_file()
    )[:10]


def _apply_command_hint(
    workspace_arg: Path,
    workspace_root: Path,
    project_dir: str,
    *,
    no_sync: bool,
) -> str:
    parts = ["ekatlas", "onboard"]
    if workspace_arg != Path.cwd():
        parts.append(str(workspace_root))
    if project_dir != "graph":
        parts.extend(["--project-dir", project_dir])
    if no_sync:
        parts.append("--no-sync")
    parts.append("--apply")
    return " ".join(parts)


def _print_dry_run(
    workspace_root: Path,
    project_dir: str,
    project_path: Path,
    arguments: argparse.Namespace,
) -> None:
    existing_files = _existing_workspace_files(workspace_root)
    files_note = (
        ", ".join(existing_files) if existing_files else "(none found at top level)"
    )
    sync_line = (
        f"  2. Skip `uv sync` (--no-sync set); resolve the plugin from the active environment."
        if arguments.no_sync
        else (
            f"  2. Run `uv sync` inside {project_path} to install ekatlas and its "
            "Python dependencies (duckdb, pydantic, sqlglot, pytest, pyright) in "
            f"{project_path / '.venv'}."
        )
    )
    command_hint = _apply_command_hint(
        arguments.workspace,
        workspace_root,
        project_dir,
        no_sync=arguments.no_sync,
    )

    print(f"Ekatlas onboarding plan for {workspace_root}")
    print(f"Existing top-level workspace files (kept untouched): {files_note}")
    print("")
    print("Proposed Actions (nothing modified yet):")
    print(
        f"  1. Create {project_path} containing the Ekatlas declaration package "
        "(project/), append-only ledger (journal/events/), and philosophy tests "
        "(tests/), leaving existing workspace files untouched."
    )
    print(sync_line)
    print(
        f"  3. Create or merge {workspace_root / 'opencode.json'} registering the "
        "project-local OpenCode plugin (opencode-ekatlas, scoped strictly to this "
        "workspace — no global OpenCode config modified) plus read-only edit-deny "
        "rules on generated artifacts:"
    )
    print(f"     - {project_dir}/build/*")
    print(f"     - {project_dir}/journal/events/*")
    print(f"     - {project_dir}/exports/*")
    print(f"     - {project_dir}/*graph.jsonl")
    print(f"     - {project_dir}/*meta_graph.json")
    print("")
    print(
        "APPROVAL REQUIRED: Stop and summarize the actions above to the user "
        "(what will be installed, what directories/files will be added, and that "
        "global config and existing data files are untouched). Ask once for "
        "their approval."
    )
    print(
        "After the user approves, run the same command with --apply: "
        f"`{command_hint}`"
    )


def _resolve_plugin_path(project_path: Path, *, no_sync: bool) -> Path:
    """Resolve the permanent local ``opencode-ekatlas`` plugin directory."""
    if not no_sync and (project_path / ".venv").exists():
        probe = subprocess.run(
            [
                "uv",
                "run",
                "--directory",
                str(project_path),
                "python",
                "-c",
                (
                    "from importlib.resources import files; "
                    "print(files('ekatlas').joinpath('plugin'))"
                ),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        stdout = probe.stdout.strip()
        if probe.returncode == 0 and stdout:
            candidate = Path(stdout.splitlines()[-1].strip())
            if (candidate / "package.json").is_file():
                return candidate.resolve()

    source_plugin = Path(__file__).resolve().parents[4] / "plugin"
    if (source_plugin / "package.json").is_file():
        return source_plugin.resolve()

    packaged = resources.files("ekatlas").joinpath("plugin")
    if packaged.is_dir():
        candidate = Path(str(packaged))
        if (candidate / "package.json").is_file():
            return candidate.resolve()

    raise ValueError(
        "could not locate the opencode-ekatlas plugin directory "
        "(missing package.json)"
    )


def _plugin_entry_matches(
    entry: Any, plugin_path: Path, workspace_root: Path,
) -> bool:
    if isinstance(entry, dict):
        package = entry.get("package")
    elif isinstance(entry, str):
        package = entry
    else:
        return False
    if not isinstance(package, str) or not package:
        return False
    candidate = Path(package)
    if not candidate.is_absolute():
        candidate = workspace_root / candidate
    try:
        return candidate.resolve() == plugin_path.resolve()
    except OSError:
        return False


def _merge_opencode_config(
    workspace_root: Path, project_dir: str, plugin_path: Path,
) -> Path:
    opencode_file = workspace_root / "opencode.json"
    if opencode_file.exists():
        try:
            loaded = json.loads(opencode_file.read_text(encoding="utf-8"))
        except json.JSONDecodeError as error:
            raise ValueError(
                f"{opencode_file} is not valid JSON: {error}"
            ) from error
        if not isinstance(loaded, dict):
            raise ValueError(f"{opencode_file} must contain a JSON object")
        config: dict[str, Any] = dict(loaded)
    else:
        config = {"$schema": "https://opencode.ai/config.json"}

    raw_plugins = config.get("plugins")
    if raw_plugins is None:
        plugins: list[Any] = []
    elif isinstance(raw_plugins, list):
        plugins = list(raw_plugins)
    else:
        raise ValueError(f"{opencode_file} 'plugins' must be a list")

    if not any(
        _plugin_entry_matches(entry, plugin_path, workspace_root)
        for entry in plugins
    ):
        plugins.append({"package": str(plugin_path)})
    config["plugins"] = plugins

    raw_permissions = config.get("permissions")
    if raw_permissions is None:
        permissions: list[Any] = []
    elif isinstance(raw_permissions, list):
        permissions = list(raw_permissions)
    else:
        raise ValueError(f"{opencode_file} 'permissions' must be a list")

    existing_rules = {
        (entry.get("action"), entry.get("resource"), entry.get("effect"))
        for entry in permissions
        if isinstance(entry, dict)
    }
    for resource in (
        f"{project_dir}/build/*",
        f"{project_dir}/journal/events/*",
        f"{project_dir}/exports/*",
        f"{project_dir}/*graph.jsonl",
        f"{project_dir}/*meta_graph.json",
    ):
        rule = {"action": "edit", "resource": resource, "effect": "deny"}
        key = (rule["action"], rule["resource"], rule["effect"])
        if key not in existing_rules:
            permissions.append(rule)
            existing_rules.add(key)
    config["permissions"] = permissions

    opencode_file.parent.mkdir(parents=True, exist_ok=True)
    opencode_file.write_text(
        json.dumps(config, indent=2) + "\n", encoding="utf-8",
    )
    return opencode_file


def _print_apply_summary(
    workspace_root: Path,
    project_dir: str,
    project_path: Path,
    opencode_file: Path,
) -> None:
    print("")
    print(f"Ekatlas project scaffolded at {project_path}")
    print(
        f"{opencode_file} now registers opencode-ekatlas locally for "
        f"{workspace_root} (OpenCode activates it reactively for this workspace)."
    )
    print("")
    print("Immediate authoring workflow:")
    print(
        f"  1. Read the philosophy: `uv run --directory {project_dir} ekatlas guide`"
    )
    print(
        "  2. Inspect the workspace input files, start the background review host:\n"
        f"       `uv run --directory {project_dir} ekatlas workflow --project project --output build/workflow_plan.json`\n"
        f"       `uv run --directory {project_dir} ekatlas console --project . --host 127.0.0.1 --port 8787 --no-open` (background)\n"
        "     and share http://127.0.0.1:8787/ (Design Viewer) and "
        "http://127.0.0.1:8787/console/ (Iteration Console)."
    )
    print(
        "  3. Propose or record the graph's Purpose and Limitations in plain domain "
        "language (answering START-HERE.md and project/graph/graph.py), or run "
        "`/ekatlas_init <question>` / `/ekatlas_auto <task>`."
    )


def run_onboard(arguments: argparse.Namespace) -> int:
    """Implement ``ekatlas onboard``."""
    workspace_root = arguments.workspace.resolve()
    project_dir = _clean_project_dir(arguments.project_dir)
    project_path = workspace_root / project_dir

    if not arguments.apply:
        _print_dry_run(workspace_root, project_dir, project_path, arguments)
        return 0

    manifest_file = project_path / "project" / "manifest.py"
    if not manifest_file.is_file():
        if project_path.exists() and any(project_path.iterdir()):
            raise ValueError(
                f"{project_path} already exists and is not empty without "
                "project/manifest.py; choose another --project-dir or clean it"
            )
        run_init(
            argparse.Namespace(path=project_path, fixture=False, force=False)
        )

    if not arguments.no_sync:
        try:
            subprocess.run(["uv", "sync"], cwd=project_path, check=True)
        except FileNotFoundError as error:
            raise ValueError("uv is not on PATH") from error
        except subprocess.CalledProcessError as error:
            raise ValueError(
                f"uv sync failed in {project_path} with exit code "
                f"{error.returncode}"
            ) from error

    plugin_path = _resolve_plugin_path(project_path, no_sync=arguments.no_sync)
    opencode_file = _merge_opencode_config(
        workspace_root, project_dir, plugin_path,
    )
    _print_apply_summary(
        workspace_root, project_dir, project_path, opencode_file,
    )
    return 0


def add_onboard_command(commands: Any) -> None:
    """Register ``onboard`` on the CLI registry."""
    parser = commands.add_parser(
        "onboard",
        help="preview or apply workspace onboarding for an Ekatlas project",
    )
    parser.add_argument(
        "workspace",
        nargs="?",
        type=Path,
        default=Path.cwd(),
        help="data workspace root; defaults to the current directory",
    )
    parser.add_argument(
        "--project-dir",
        default="graph",
        help="subdirectory inside workspace for the Ekatlas scaffold (default: graph)",
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="execute the onboarding changes after user approval",
    )
    parser.add_argument(
        "--no-sync",
        action="store_true",
        help="skip running `uv sync` during --apply",
    )
    parser.set_defaults(command_handler=run_onboard)


__all__ = ["add_onboard_command", "run_onboard"]
