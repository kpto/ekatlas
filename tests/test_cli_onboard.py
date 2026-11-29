from __future__ import annotations

import json
from pathlib import Path

import pytest

from ekatlas.cli import main as ekatlas_main
from ekatlas.cli.service._private import init as init_module


class _FakeDistribution:
    def __init__(self, payload: dict[str, object]) -> None:
        self._payload = json.dumps(payload)

    def read_text(self, filename: str) -> str:
        if filename != "direct_url.json":
            raise FileNotFoundError(filename)
        return self._payload


def test_onboard_dry_run_is_non_destructive_and_requires_approval(
    tmp_path: Path, capsys: pytest.CaptureFixture[str],
) -> None:
    data_file = tmp_path / "isolates.csv"
    data_file.write_text("id,species\n1,E. coli\n", encoding="utf-8")

    exit_code = ekatlas_main(["onboard", str(tmp_path)])
    assert exit_code == 0

    output = capsys.readouterr().out
    assert "APPROVAL REQUIRED" in output
    assert "--apply" in output
    assert "isolates.csv" in output

    assert not (tmp_path / "graph").exists()
    assert not (tmp_path / "opencode.json").exists()
    assert sorted(p.name for p in tmp_path.iterdir()) == ["isolates.csv"]


def test_onboard_apply_scaffolds_merges_opencode_and_is_idempotent(
    tmp_path: Path, capsys: pytest.CaptureFixture[str],
) -> None:
    opencode_file = tmp_path / "opencode.json"
    opencode_file.write_text(
        json.dumps(
            {
                "$schema": "https://opencode.ai/config.json",
                "custom_setting": {"keep": True},
                "plugins": [{"package": "some-other-plugin"}],
                "permissions": [
                    {"action": "read", "resource": "secret/*", "effect": "deny"},
                ],
            }
        ),
        encoding="utf-8",
    )

    assert ekatlas_main(["onboard", str(tmp_path), "--apply", "--no-sync"]) == 0
    capsys.readouterr()

    project_dir = tmp_path / "graph"
    assert (project_dir / "project" / "manifest.py").is_file()
    assert (project_dir / "journal" / "events").is_dir()
    assert opencode_file.is_file()

    config = json.loads(opencode_file.read_text(encoding="utf-8"))
    assert config["custom_setting"] == {"keep": True}

    plugins = config["plugins"]
    assert {"package": "some-other-plugin"} in plugins
    ekatlas_plugins = [
        entry for entry in plugins
        if isinstance(entry, dict) and entry.get("package") != "some-other-plugin"
    ]
    assert len(ekatlas_plugins) == 1
    plugin_path = Path(ekatlas_plugins[0]["package"])
    assert (plugin_path / "package.json").is_file()

    expected_resources = [
        "graph/build/*",
        "graph/journal/events/*",
        "graph/exports/*",
        "graph/*graph.jsonl",
        "graph/*meta_graph.json",
    ]
    permissions = config["permissions"]
    assert {"action": "read", "resource": "secret/*", "effect": "deny"} in permissions
    for resource in expected_resources:
        assert {
            "action": "edit",
            "resource": resource,
            "effect": "deny",
        } in permissions

    # Re-running --apply preserves custom keys and avoids duplicate entries.
    assert ekatlas_main(["onboard", str(tmp_path), "--apply", "--no-sync"]) == 0
    capsys.readouterr()
    config_again = json.loads(opencode_file.read_text(encoding="utf-8"))
    assert config_again["custom_setting"] == {"keep": True}
    assert len(config_again["plugins"]) == len(plugins)
    assert len(config_again["permissions"]) == len(permissions)


def test_rewrite_pyproject_handles_git_and_file_direct_url(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch,
) -> None:
    template_pyproject = (
        Path(__file__).resolve().parents[1]
        / "templates"
        / "project"
        / "pyproject.toml"
    )
    monkeypatch.setattr(init_module, "_source_template", lambda _name: None)

    # 1. Git VCS with requested_revision
    target_git = tmp_path / "git_proj"
    target_git.mkdir()
    (target_git / "pyproject.toml").write_text(
        template_pyproject.read_text(encoding="utf-8"), encoding="utf-8",
    )
    monkeypatch.setattr(
        init_module,
        "distribution",
        lambda _name: _FakeDistribution(
            {
                "url": "https://github.com/kpto/ekatlas.git",
                "vcs_info": {
                    "vcs": "git",
                    "commit_id": "deadbeef1234",
                    "requested_revision": "main",
                },
            }
        ),
    )
    init_module._rewrite_pyproject(target_git)
    git_text = (target_git / "pyproject.toml").read_text(encoding="utf-8")
    assert "[tool.uv.sources]" in git_text
    assert (
        "ekatlas = { git = 'https://github.com/kpto/ekatlas.git', rev = 'main' }"
        in git_text
    )

    # 2. Git VCS falling back to commit_id when requested_revision is absent
    target_commit = tmp_path / "commit_proj"
    target_commit.mkdir()
    (target_commit / "pyproject.toml").write_text(
        template_pyproject.read_text(encoding="utf-8"), encoding="utf-8",
    )
    monkeypatch.setattr(
        init_module,
        "distribution",
        lambda _name: _FakeDistribution(
            {
                "url": "https://github.com/kpto/ekatlas.git",
                "vcs_info": {"vcs": "git", "commit_id": "deadbeef1234"},
            }
        ),
    )
    init_module._rewrite_pyproject(target_commit)
    commit_text = (target_commit / "pyproject.toml").read_text(encoding="utf-8")
    assert (
        "ekatlas = { git = 'https://github.com/kpto/ekatlas.git', rev = 'deadbeef1234' }"
        in commit_text
    )

    # 3. file:// directory URL (resolves properly on Windows and POSIX)
    local_dir = tmp_path / "local_pkg"
    local_dir.mkdir()
    target_file = tmp_path / "file_proj"
    target_file.mkdir()
    (target_file / "pyproject.toml").write_text(
        template_pyproject.read_text(encoding="utf-8"), encoding="utf-8",
    )
    monkeypatch.setattr(
        init_module,
        "distribution",
        lambda _name: _FakeDistribution({"url": local_dir.resolve().as_uri()}),
    )
    init_module._rewrite_pyproject(target_file)
    file_text = (target_file / "pyproject.toml").read_text(encoding="utf-8")
    assert f"ekatlas = {{ path = {str(local_dir.resolve())!r} }}" in file_text
