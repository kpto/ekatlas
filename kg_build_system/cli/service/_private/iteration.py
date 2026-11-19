"""The iteration command surface: findings, proposals, revisions, evaluations.

Groups are nouns; their subcommands are verbs. Each command writes or reads the
project's records and returns one result; human output is key/value text and
``--json`` prints the same result as JSON.

Example:
    ```python
    from kg_build_system.cli.service._private.iteration import (
        add_iteration_commands,
    )
    ```
"""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Callable
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from kg_build_system.notebook import ledger, project_commands
from kg_build_system.notebook import revisions as revisions_service
from kg_build_system.notebook.config import Project, load_project


def _text(value: Any) -> str:
    if value is None:
        return ""
    if value is True:
        return "yes"
    if value is False:
        return "no"
    return str(value)


def _first_line(value: Any) -> str:
    return next(
        (line.strip() for line in str(value or "").splitlines() if line.strip()), ""
    )


def _compact(value: Any) -> str:
    if isinstance(value, dict):
        return ", ".join(f"{key}={_compact(item)}" for key, item in value.items())
    if isinstance(value, list):
        return f"{len(value)} items"
    return _text(value)


def _print_row(item: dict[str, Any], indent: int = 0) -> None:
    pad = "  " * indent
    parts: list[str] = []
    for key in ("id", "revision"):
        if item.get(key):
            parts.append(str(item[key]))
            break
    for key in ("state", "status"):
        if item.get(key):
            parts.append(str(item[key]))
    label = (
        item.get("observation")
        or item.get("title")
        or item.get("summary")
        or item.get("instruction")
    )
    if label:
        parts.append(_first_line(label))
    if not parts:
        parts.append(_compact(item))
    print(f"{pad}{'  '.join(parts)}")


def _print_mapping(mapping: dict[str, Any], indent: int = 0) -> None:
    pad = "  " * indent
    for key, value in mapping.items():
        if key in {"ok", "error"}:
            continue
        if value is None or value == "":
            continue
        if isinstance(value, dict):
            if not value:
                print(f"{pad}{key}: none")
                continue
            print(f"{pad}{key}:")
            _print_mapping(value, indent + 1)
        elif isinstance(value, list):
            print(f"{pad}{key}: {len(value)}")
            for item in value:
                if isinstance(item, dict):
                    _print_row(item, indent + 1)
                else:
                    print(f"{pad}  {_text(item)}")
        else:
            print(f"{pad}{key}: {_text(value)}")


def _print_proposals(result: dict[str, Any]) -> None:
    rows = result.get("proposals") or []
    print(f"proposals: {len(rows)}")
    for row in rows:
        parts = [str(row.get("id") or ""), str(row.get("state") or "")]
        print(f"  {'  '.join(p for p in parts if p)}  {_first_line(row.get('observation'))}")


def _print_revisions(result: dict[str, Any]) -> None:
    rows = result.get("revisions") or []
    print(f"revisions: {len(rows)}")
    for row in rows:
        counts = row.get("counts") or {}
        count_text = _compact(counts) if counts else ""
        line = f"  {row.get('revision', '')}  {row.get('recorded_at') or ''}".rstrip()
        print(f"{line}  {count_text}".rstrip())


def _print_revision_record(result: dict[str, Any]) -> None:
    facts = result.get("facts") or {}
    print(f"revision: {facts.get('revision', '')}")
    print(f"recorded_at: {facts.get('recorded_at', '')}")
    print(f"path: {result.get('path', '')}")
    evaluation = facts.get("evaluation")
    if isinstance(evaluation, dict) and evaluation.get("status"):
        print(f"evaluation: {evaluation['status']}")


def _render(arguments: argparse.Namespace, result: Any) -> int:
    if result is None:
        return 0
    failed = isinstance(result, dict) and result.get("ok") is False
    if getattr(arguments, "json", False):
        print(json.dumps(result, indent=2, default=str, sort_keys=True))
        return 1 if failed else 0
    if failed:
        print(f"error: {result.get('error') or 'command failed'}", file=sys.stderr)
        return 1
    if not isinstance(result, dict):
        print(result)
        return 0
    view = getattr(arguments, "view", "")
    if view == "findings" and isinstance(result.get("findings"), list):
        rows = result["findings"]
        print(f"findings: {len(rows)}")
        for row in rows:
            parts = [
                str(row.get("id") or ""),
                str(row.get("layer") or ""),
                str(row.get("state") or ""),
            ]
            label = _first_line(row.get("observation"))
            print(f"  {'  '.join(p for p in parts if p)}  {label}".rstrip())
    elif view == "proposals":
        _print_proposals(result)
    elif view == "revisions" and isinstance(result.get("revisions"), list):
        _print_revisions(result)
    elif view == "revision":
        _print_revision_record(result)
    else:
        _print_mapping(result)
    return 0


def _run(arguments: argparse.Namespace) -> int:
    handler = getattr(arguments, "handler", None)
    if handler is None:
        return 2
    try:
        result = handler(arguments)
    except ValueError as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    return _render(arguments, result)


def _project(root: str) -> Project:
    return load_project(root)


def _findings_path(project: Project) -> Path:
    return project.path(
        str(project.config.get("findings") or "notebook/records/findings")
    )


def _proposals_path(project: Project) -> Path:
    return project.path(
        str(project.config.get("proposals") or "notebook/records/proposals")
    )


def command_finding_list(args: argparse.Namespace) -> dict[str, Any]:
    project = _project(args.root)
    path = _findings_path(project)
    if not path.exists():
        return {"ok": True, "findings": [], "errors": []}
    rows, errors = ledger.read_ledger(path)
    if args.state:
        rows = [row for row in rows if row.get("state") == args.state]
    return {"ok": True, "findings": rows, "errors": errors}


def command_finding_add(args: argparse.Namespace) -> dict[str, Any]:
    project = _project(args.root)
    path = _proposals_path(project) if args.layer == "proposal" else _findings_path(project)
    rows, _errors = ledger.read_ledger(path) if path.exists() else ([], [])
    row = {
        "id": ledger.next_id(rows),
        "opened": datetime.now(UTC).isoformat(timespec="seconds"),
        "layer": args.layer or "unspecified",
        "observation": args.observation,
        "evidence": args.evidence or "",
        "decision": args.decision or "",
        "metric": args.metric or "",
        "state": args.state or "proposed",
    }
    result = ledger.append_finding(path, row)
    if result["status"] != "accepted":
        return {"ok": False, "error": "; ".join(result["errors"]), "finding": row}
    return {"ok": True, "finding": row}


def _set_state(
    args: argparse.Namespace,
    path: Callable[[Project], Path],
    *,
    kind: str,
) -> dict[str, Any]:
    project = _project(args.root)
    target = path(project)
    if not target.exists():
        return {"ok": False, "error": f"{kind} {args.id} not found"}
    result = ledger.update_state(target, args.id, args.decision, note=args.note)
    if result["status"] != "accepted":
        errors = [
            str(error).replace(
                f"finding {args.id} not found",
                f"{kind} {args.id} not found",
            )
            for error in result["errors"]
        ]
        return {"ok": False, "error": "; ".join(errors)}
    return {"ok": True, kind: result["row"]}


def command_proposal_list(args: argparse.Namespace) -> dict[str, Any]:
    project = _project(args.root)
    path = _proposals_path(project)
    if not path.exists():
        return {"ok": True, "proposals": [], "errors": []}
    rows, errors = ledger.read_ledger(path)
    return {"ok": True, "proposals": rows, "errors": errors}


def command_proposal_create(args: argparse.Namespace) -> dict[str, Any]:
    project = _project(args.root)
    path = _proposals_path(project)
    rows, _errors = ledger.read_ledger(path) if path.exists() else ([], [])
    row = {
        "id": ledger.next_id(rows, prefix="P"),
        "opened": datetime.now(UTC).isoformat(timespec="seconds"),
        "layer": "proposal",
        "subject": args.subject or "",
        "observation": args.instruction,
        "evidence": args.evidence or "",
        "decision": "",
        "metric": args.metric or "",
        "state": "proposed",
    }
    result = ledger.append_finding(path, row)
    if result["status"] != "accepted":
        return {"ok": False, "error": "; ".join(result["errors"]), "proposal": row}
    return {"ok": True, "proposal": row}


def command_revision_record(args: argparse.Namespace) -> dict[str, Any]:
    project = _project(args.root)
    return revisions_service.record_revision(project, message=args.message)


def command_revision_list(args: argparse.Namespace) -> dict[str, Any]:
    return revisions_service.list_revisions(_project(args.root))


def command_revision_compare(args: argparse.Namespace) -> dict[str, Any]:
    return revisions_service.compare_revisions(
        _project(args.root), args.before, args.after
    )


def command_evaluation_run(args: argparse.Namespace) -> dict[str, Any]:
    mode = "--full" if args.full else "--quick"
    return project_commands.run(_project(args.root), "eval", mode=mode)


def _project_argument(command: argparse.ArgumentParser) -> None:
    command.add_argument(
        "--project",
        dest="root",
        metavar="PROJECT",
        default=".",
        help="project directory",
    )
    command.add_argument("--json", action="store_true", help="print JSON")


def _leaf(
    parent: Any,
    name: str,
    handler: Any,
    *,
    help: str,
    view: str,
) -> argparse.ArgumentParser:
    command = parent.add_parser(name, help=help)
    _project_argument(command)
    command.set_defaults(handler=handler, command_handler=_run, view=view)
    return command


def _decide_arguments(command: argparse.ArgumentParser, decision: str) -> None:
    command.add_argument("--id", required=True)
    command.add_argument("--note", default=None)
    command.set_defaults(decision=decision)


def add_iteration_commands(sub: Any) -> None:
    """Add the iteration nouns to an existing subparser registry."""

    finding = sub.add_parser("finding", help="record, list or decide a finding")
    finding_sub = finding.add_subparsers(dest="action", required=True)
    finding_add = _leaf(
        finding_sub, "add", command_finding_add,
        help="append a finding", view="finding",
    )
    finding_add.add_argument("--layer")
    finding_add.add_argument("--observation", required=True)
    finding_add.add_argument("--evidence", required=True)
    finding_add.add_argument("--decision", required=True)
    finding_add.add_argument("--metric")
    finding_add.add_argument("--state")
    finding_list = _leaf(
        finding_sub, "list", command_finding_list,
        help="list findings", view="findings",
    )
    finding_list.add_argument("--state")
    for verb in ("accept", "reject", "close"):
        command = _leaf(
            finding_sub, verb,
            lambda args, verb=verb: _set_state(args, _findings_path, kind="finding"),
            help=f"mark a finding {verb}ed" if verb != "close" else "close a finding",
            view="finding",
        )
        _decide_arguments(command, {"accept": "accepted", "reject": "rejected", "close": "closed"}[verb])

    proposal = sub.add_parser("proposal", help="create, list or decide a proposal")
    proposal_sub = proposal.add_subparsers(dest="action", required=True)
    proposal_create = _leaf(
        proposal_sub, "create", command_proposal_create,
        help="record a change proposal", view="proposal",
    )
    proposal_create.add_argument("--subject", required=True)
    proposal_create.add_argument("--instruction", required=True)
    proposal_create.add_argument("--evidence")
    proposal_create.add_argument("--metric")
    _leaf(
        proposal_sub, "list", command_proposal_list,
        help="list proposals", view="proposals",
    )
    for verb in ("accept", "reject", "close"):
        command = _leaf(
            proposal_sub, verb,
            lambda args, verb=verb: _set_state(args, _proposals_path, kind="proposal"),
            help=f"mark a proposal {verb}ed" if verb != "close" else "close a proposal",
            view="proposal",
        )
        _decide_arguments(command, {"accept": "accepted", "reject": "rejected", "close": "closed"}[verb])

    revision = sub.add_parser("revision", help="record, list or compare revisions")
    revision_sub = revision.add_subparsers(dest="action", required=True)
    record = _leaf(
        revision_sub, "record", command_revision_record,
        help="pin the current build with its evaluation", view="revision",
    )
    record.add_argument("--message")
    _leaf(
        revision_sub, "list", command_revision_list,
        help="list recorded revisions", view="revisions",
    )
    compare = _leaf(
        revision_sub, "compare", command_revision_compare,
        help="compare two recorded revisions", view="revision",
    )
    compare.add_argument("--before", required=True)
    compare.add_argument("--after", required=True)

    evaluation = sub.add_parser("evaluation", help="run the evaluation gates")
    evaluation_sub = evaluation.add_subparsers(dest="action", required=True)
    run = _leaf(
        evaluation_sub, "run", command_evaluation_run,
        help="run the project's evaluation command", view="evaluation",
    )
    mode = run.add_mutually_exclusive_group()
    mode.add_argument("--quick", action="store_true")
    mode.add_argument("--full", action="store_true")


__all__ = ["add_iteration_commands"]
