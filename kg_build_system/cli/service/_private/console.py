"""Serve the project console and the design viewer on one origin.

The console reads the iteration ledger through three JSON endpoints:
``/console/api/relations`` (the object catalog and the event timeline derived
from the typed events), ``/console/api/history`` (every event as a node and its
links as edges for the iteration graph) and ``/console/api/config`` (the project
and its ledger). The design viewer is served at ``/`` and its snapshot at
``/snapshot``.
"""

from __future__ import annotations

import json
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from importlib.resources import files
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from kg_build_system.iteration import (
    EvaluationCreated,
    EvaluationRun,
    EvaluationWithdrawal,
    Event,
    FindingCreated,
    FindingWithdrawal,
    ProposalCreated,
    ProposalWithdrawal,
    RevisionCreated,
    load_ledger,
    typed_links,
)

#: The console object kind each recorded event produces.
KIND = {
    "revision.created": "revision",
    "finding.created": "finding",
    "proposal.created": "proposal",
    "evaluation.created": "evaluation_design",
    "evaluation.run": "evaluation_run",
}


def _code(by_id: dict[str, Event], event_id: str) -> str:
    target = by_id.get(event_id)
    return target.code if target is not None else event_id


def _object(event: Event, by_id: dict[str, Event]) -> dict[str, Any] | None:
    kind = KIND.get(event.event_type)
    if kind is None:
        return None
    fields: list[dict[str, str]] = []
    links: list[dict[str, str]] = []
    summary = ""
    if isinstance(event, RevisionCreated):
        description = event.description
        if isinstance(description, dict):
            summary = str(
                description.get("detail")
                or description.get("message")
                or ""
            )
        fields.append(
            {
                "label": "Proposals",
                "value": str(len(event.based_proposals)),
                "kind": "metric",
            }
        )
        links.extend(
            {"id": _code(by_id, item), "kind": "proposal", "role": "implements"}
            for item in event.based_proposals
        )
    elif isinstance(event, ProposalCreated):
        summary = str(event.rationale)
        links.append(
            {
                "id": _code(by_id, event.based_revision),
                "kind": "revision",
                "role": "based_on",
            }
        )
    elif isinstance(event, FindingCreated):
        summary = str(event.observation)
        if event.evidence:
            fields.append({"label": "Evidence", "value": str(event.evidence)})
    elif isinstance(event, EvaluationCreated):
        summary = str(event.method)
    elif isinstance(event, EvaluationRun):
        links.append(
            {
                "id": _code(by_id, event.evaluated_revision),
                "kind": "revision",
                "role": "measures",
            }
        )
        links.append(
            {
                "id": _code(by_id, event.evaluation),
                "kind": "evaluation_design",
                "role": "runs",
            }
        )
        if event.result is not None:
            fields.append(
                {
                    "label": "Result",
                    "value": json.dumps(event.result, sort_keys=True),
                    "kind": "code",
                }
            )
    return {
        "id": event.code,
        "kind": kind,
        "title": str(event.title or event.code),
        "summary": summary[:400],
        "created": event.created_time.isoformat(),
        "fields": fields,
        "links": links,
    }


def relations_payload(root: Path) -> dict[str, Any]:
    """The console catalog and timeline for one project."""

    events = load_ledger(root)
    by_id = {event.id: event for event in events}
    objects = [
        item for event in events if (item := _object(event, by_id)) is not None
    ]
    timeline = [
        {
            "id": event.id,
            "type": event.event_type,
            "timestamp": event.created_time.isoformat(),
            "title": str(event.title or event.code),
        }
        for event in events
    ]
    return {"project": root.resolve().name, "objects": objects, "timeline": timeline}


def _first_line(value: Any, limit: int = 90) -> str:
    text = " ".join(str(value or "").split())
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _tagline(event: Event, item: dict[str, Any] | None, by_id: dict[str, Event]) -> str:
    """One line for the node card, from the event's own content."""
    if isinstance(event, RevisionCreated):
        description = event.description
        if isinstance(description, dict):
            numbers = description.get("numbers")
            if numbers:
                return _first_line(numbers)
            message = description.get("message")
            if message:
                return _first_line(message)
        return _first_line(item["summary"] if item else event.title)
    if isinstance(event, FindingWithdrawal):
        return f"Withdraws {_code(by_id, event.withdrawn_finding)}"
    if isinstance(event, ProposalWithdrawal):
        return f"Withdraws {_code(by_id, event.withdrawn_proposal)}"
    if isinstance(event, EvaluationWithdrawal):
        return f"Withdraws {_code(by_id, event.withdrawn_evaluation)}"
    if item is not None and item["summary"]:
        return _first_line(item["summary"])
    if isinstance(event, FindingCreated):
        return _first_line(event.observation)
    if isinstance(event, ProposalCreated):
        return _first_line(event.rationale)
    return _first_line(event.title or event.code)


def history_payload(root: Path) -> dict[str, Any]:
    """Every event as a graph node and its links as edges.

    A node carries the event's identity and the fields an inspector shows; an
    edge goes from the event to what it rests on (a typed link or a named
    reference), so the newest event is a source.
    """

    events = load_ledger(root)
    by_id = {event.id: event for event in events}
    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []
    for event in events:
        item = _object(event, by_id)
        links: list[dict[str, str]] = []
        for name, target in typed_links(event):
            links.append(
                {
                    "role": name,
                    "kind": "typed",
                    "id": _code(by_id, target),
                    "event": target,
                }
            )
            edges.append(
                {
                    "from": event.id,
                    "to": target,
                    "role": name,
                    "kind": "typed",
                }
            )
        for reference in event.references:
            links.append(
                {
                    "role": reference.linkage_name,
                    "kind": "reference",
                    "id": _code(by_id, reference.linked_event),
                    "event": reference.linked_event,
                }
            )
            edges.append(
                {
                    "from": event.id,
                    "to": reference.linked_event,
                    "role": reference.linkage_name,
                    "kind": "reference",
                }
            )
        nodes.append(
            {
                "id": event.id,
                "code": event.code,
                "type": event.event_type,
                "family": event.event_type.split(".", 1)[0],
                "title": str(event.title or event.code),
                "tagline": _tagline(event, item, by_id),
                "created": event.created_time.isoformat(),
                "summary": item["summary"] if item is not None else "",
                "fields": item["fields"] if item is not None else [],
                "links": links,
            }
        )
    return {
        "project": root.resolve().name,
        "events": nodes,
        "edges": edges,
    }


def config_payload(root: Path) -> dict[str, Any]:
    return {
        "project": root.resolve().name,
        "dataDir": str(root.resolve() / "iteration" / "events"),
        "viewerUrl": "/",
    }


def _assets() -> tuple[Path, Path]:
    package = files("kg_build_system")
    console = Path(str(package.joinpath("console_dist")))
    viewer = Path(str(package.joinpath("viewer_dist")))
    if (console / "index.html").exists() and (viewer / "index.html").exists():
        return console, viewer
    source = Path(__file__).resolve().parents[4] / "viewer"
    console_source = source / "console" / "out"
    viewer_source = source / "design" / "out"
    if (console_source / "index.html").exists() and (viewer_source / "index.html").exists():
        return console_source, viewer_source
    raise ValueError(
        "the console assets are not available. Build viewer/console/out and "
        "viewer/design/out with `npm run build:static --workspace console` and "
        "`--workspace design`, or install a wheel with console_dist and viewer_dist"
    )


class ConsoleServer(ThreadingHTTPServer):
    daemon_threads = True
    console_assets: Path
    viewer_assets: Path
    root: Path
    snapshot_bytes: bytes
    snapshot_type: str


class ConsoleHandler(SimpleHTTPRequestHandler):
    server: ConsoleServer

    def __init__(
        self,
        request: Any,
        client_address: Any,
        server: ConsoleServer,
    ) -> None:
        super().__init__(request, client_address, server, directory=str(server.console_assets))

    def _json(self, payload: dict[str, Any], status: int = 200) -> None:
        body = json.dumps(payload, default=str).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def translate_path(self, path: str) -> str:
        parsed = urlparse(path).path
        if parsed.startswith("/console/"):
            relative = parsed[len("/console/") :] or "index.html"
            base = self.server.console_assets
        else:
            relative = parsed.lstrip("/") or "index.html"
            base = self.server.viewer_assets
        candidate = (base / relative).resolve()
        root = base.resolve()
        if candidate != root and root not in candidate.parents:
            return str(root / "index.html")
        return str(candidate)

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path in {"/console/api/relations", "/api/relations"}:
            self._json(relations_payload(self.server.root))
            return
        if path in {"/console/api/history", "/api/history"}:
            self._json(history_payload(self.server.root))
            return
        if path in {"/console/api/config", "/api/config"}:
            self._json(config_payload(self.server.root))
            return
        if path == "/console/api/revision-view":
            self._json({"error": "the iteration ledger keeps no captured views"}, 404)
            return
        if path in {"/snapshot", "/api/snapshot"}:
            self.send_response(200)
            self.send_header("Content-Type", self.server.snapshot_type)
            self.send_header("Content-Length", str(len(self.server.snapshot_bytes)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(self.server.snapshot_bytes)
            return
        super().do_GET()

    def log_message(self, format: str, *args: Any) -> None:
        return


def _snapshot(root: Path, selected: Path | None = None) -> tuple[bytes, str]:
    """The project's snapshot, resolved under its root rather than the process CWD."""
    from .view import SNAPSHOT_CANDIDATES
    from .view import _snapshot as read_snapshot

    path = selected
    if path is None:
        path = next(
            (root / candidate for candidate in SNAPSHOT_CANDIDATES if (root / candidate).is_file()),
            None,
        )
    if path is None:
        return b'{"format":"kg-viewer-snapshot","version":1}', "application/json"
    try:
        return read_snapshot(path, None)
    except ValueError:
        return b'{"format":"kg-viewer-snapshot","version":1}', "application/json"


def run_console(arguments: Any) -> int:
    root = Path(arguments.project)
    console_assets, viewer_assets = _assets()
    snapshot, snapshot_type = _snapshot(root, arguments.snapshot)
    port = 8000 if arguments.port is None else arguments.port
    server = ConsoleServer((arguments.host, port), ConsoleHandler)
    server.console_assets = console_assets
    server.viewer_assets = viewer_assets
    server.root = root
    server.snapshot_bytes = snapshot
    server.snapshot_type = snapshot_type
    display = "127.0.0.1" if arguments.host in {"0.0.0.0", "::", "[::]"} else arguments.host
    url = f"http://{display}:{server.server_port}/console/"
    print(f"Serving {url}")
    print("Press Ctrl+C to stop.")
    if not arguments.no_open:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


__all__ = [
    "ConsoleHandler",
    "ConsoleServer",
    "config_payload",
    "history_payload",
    "relations_payload",
    "run_console",
]
