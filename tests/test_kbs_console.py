from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path

from kg_build_system.cli.service._private.console import (
    config_payload,
    relations_payload,
)
from kg_build_system.iteration import (
    Beginning,
    EvaluationCreated,
    EvaluationRun,
    FindingCreated,
    ProposalCreated,
    RevisionCreated,
    append_event,
    new_event_id,
)

T = datetime(2026, 11, 19, 12, tzinfo=UTC)


def _seed(root: Path) -> None:
    beginning = Beginning(
        id=new_event_id(), code="BEGIN-1", subject="BEGIN-1",
        created_time=T, title="Beginning",
    )
    append_event(root, beginning)
    append_event(
        root,
        FindingCreated(
            id=new_event_id(), code="F-1", subject="F-1",
            created_time=T + timedelta(seconds=1), title="A site is hot",
            observation="One site is hot.",
        ),
    )
    proposal = ProposalCreated(
        id=new_event_id(), code="P-1", subject="edge:x",
        created_time=T + timedelta(seconds=2), title="Add a frame",
        rationale="It gives the edge a purpose.", based_revision=beginning.id,
    )
    append_event(root, proposal)
    revision = RevisionCreated(
        id=new_event_id(), code="B-1", subject="B-1",
        created_time=T + timedelta(seconds=3), title="First revision",
        based_proposals=[proposal.id], description={"message": "First revision"},
    )
    append_event(root, revision)
    protocol = EvaluationCreated(
        id=new_event_id(), code="E-1", subject="E-1",
        created_time=T + timedelta(seconds=4), title="Protocol",
        method="project evaluation gates",
    )
    append_event(root, protocol)
    append_event(
        root,
        EvaluationRun(
            id=new_event_id(), code="EV-1", subject="B-1",
            created_time=T + timedelta(seconds=5), title="Run B-1",
            evaluation=protocol.id, evaluated_revision=revision.id,
            result={"status": "passed"},
        ),
    )


def test_the_catalog_is_derived_from_events(tmp_path: Path) -> None:
    _seed(tmp_path)
    payload = relations_payload(tmp_path)
    kinds = {item["kind"] for item in payload["objects"]}
    assert kinds == {
        "finding", "proposal", "revision", "evaluation_design", "evaluation_run",
    }
    revision = next(item for item in payload["objects"] if item["kind"] == "revision")
    assert revision["id"] == "B-1"
    assert revision["links"] == [
        {"id": "P-1", "kind": "proposal", "role": "implements"}
    ]
    run = next(item for item in payload["objects"] if item["kind"] == "evaluation_run")
    assert {link["role"] for link in run["links"]} == {"measures", "runs"}
    assert payload["timeline"][-1]["type"] == "evaluation.run"


def test_the_config_names_the_ledger(tmp_path: Path) -> None:
    payload = config_payload(tmp_path)
    assert payload["project"] == tmp_path.name
    assert payload["dataDir"].endswith("iteration/events")
    assert payload["viewerUrl"] == "/"
