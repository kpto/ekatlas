from __future__ import annotations

import json
from pathlib import Path

import pytest

from kg_build_system.cli import main as kbs_main


def _project(tmp_path: Path) -> Path:
    root = tmp_path / "project"
    root.mkdir()
    return root


def test_top_level_help_names_the_groups(capsys) -> None:
    with pytest.raises(SystemExit) as stopped:
        kbs_main(["--help"])
    assert stopped.value.code == 0
    out = " ".join(capsys.readouterr().out.split())
    assert "iteration finding, proposal, revision, evaluation" in out


def test_each_noun_lists_its_verbs(capsys) -> None:
    expected = {
        "finding": {"add", "list", "accept", "reject", "close"},
        "proposal": {"create", "list", "accept", "reject", "close"},
        "revision": {"record", "list", "compare"},
        "evaluation": {"run"},
    }
    for noun, verbs in expected.items():
        with pytest.raises(SystemExit) as stopped:
            kbs_main([noun, "--help"])
        assert stopped.value.code == 0
        out = capsys.readouterr().out
        assert f"usage: kbs {noun}" in out
        for verb in verbs:
            assert verb in out


def test_the_old_notebook_surface_is_gone(capsys) -> None:
    with pytest.raises(SystemExit) as stopped:
        kbs_main(["notebook", "--help"])
    assert stopped.value.code == 2
    assert "invalid choice" in capsys.readouterr().err


def test_a_finding_is_added_and_listed(tmp_path: Path, capsys) -> None:
    root = _project(tmp_path)
    assert (
        kbs_main(
            [
                "finding", "add",
                "--project", str(root),
                "--observation", "One site is hot.",
                "--evidence", "row 42",
                "--decision", "inspect it",
            ]
        )
        == 0
    )
    capsys.readouterr()
    assert kbs_main(["finding", "list", "--project", str(root), "--json"]) == 0
    payload = json.loads(capsys.readouterr().out)
    assert payload["ok"] is True
    assert payload["errors"] == []
    assert payload["findings"][0]["observation"] == "One site is hot."


def test_a_proposal_is_created_listed_and_accepted(tmp_path: Path, capsys) -> None:
    root = _project(tmp_path)
    assert (
        kbs_main(
            [
                "proposal", "create",
                "--project", str(root),
                "--subject", "edge:associated_with",
                "--instruction", "Add a semantics frame.",
            ]
        )
        == 0
    )
    capsys.readouterr()
    assert kbs_main(["proposal", "list", "--project", str(root), "--json"]) == 0
    rows = json.loads(capsys.readouterr().out)["proposals"]
    assert rows and rows[0]["id"].startswith("P")
    assert (
        kbs_main(
            ["proposal", "accept", "--project", str(root), "--id", rows[0]["id"]]
        )
        == 0
    )
    capsys.readouterr()
    assert kbs_main(["proposal", "list", "--project", str(root), "--json"]) == 0
    assert json.loads(capsys.readouterr().out)["proposals"][0]["state"] == "accepted"


def test_a_missing_proposal_reports_an_error(tmp_path: Path, capsys) -> None:
    root = _project(tmp_path)
    assert (
        kbs_main(["proposal", "accept", "--project", str(root), "--id", "NOPE"])
        == 1
    )
    streams = capsys.readouterr()
    assert streams.out == ""
    assert "proposal NOPE not found" in streams.err


def test_revisions_and_evaluations_are_top_level_nouns(capsys) -> None:
    with pytest.raises(SystemExit) as stopped:
        kbs_main(["revision", "list", "--help"])
    assert stopped.value.code == 0
    out = capsys.readouterr().out
    assert "usage: kbs revision list" in out
    assert "--project PROJECT" in out
